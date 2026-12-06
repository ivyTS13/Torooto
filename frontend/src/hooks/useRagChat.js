import { useCallback, useEffect, useRef, useState } from "react";
import useAuthStore from "../stores/authStore";
import useRagConsultationStore from "../stores/ragConsultationStore";
import { streamRagConsultation } from "../services/ragStreamService";

let nextMessageSeq = 1;

function createId(prefix) {
  return `${prefix}-${Date.now()}-${nextMessageSeq++}`;
}

export default function useRagChat(endpointPath) {
  const token = useAuthStore((s) => s.token);
  const applyDoneQuotaUpdate = useRagConsultationStore(
    (s) => s.applyDoneQuotaUpdate,
  );
  const applyErrorCooldownHint = useRagConsultationStore(
    (s) => s.applyErrorCooldownHint,
  );

  const [messages, setMessages] = useState([]);
  const [isStreaming, setIsStreaming] = useState(false);

  const abortControllerRef = useRef(null);

  const stop = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsStreaming(false);
    setMessages((prev) =>
      prev.map((m) => (m.isStreaming ? { ...m, isStreaming: false } : m)),
    );
  }, []);

  const clearChat = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsStreaming(false);
    setMessages([]);
  }, []);

  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
    };
  }, []);

  const sendMessage = useCallback(
    async (userDisplayText, requestBody) => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }

      const controller = new AbortController();
      abortControllerRef.current = controller;

      const userId = createId("u");
      const assistantId = createId("a");

      setMessages((prev) => [
        ...prev,
        { id: userId, role: "user", text: userDisplayText },
        {
          id: assistantId,
          role: "assistant",
          text: "",
          citations: [],
          meta: null,
          doneInfo: null,
          error: null,
          isStreaming: true,
        },
      ]);
      setIsStreaming(true);

      const updateAssistant = (updater) => {
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? updater(m) : m)),
        );
      };

      try {
        await streamRagConsultation(endpointPath, requestBody, {
          token,
          signal: controller.signal,
          onEvent: (eventName, payload) => {
            if (controller.signal.aborted) return;

            if (eventName === "meta" && payload && typeof payload === "object") {
              updateAssistant((m) => ({ ...m, meta: payload }));
            } else if (eventName === "citations" && Array.isArray(payload)) {
              updateAssistant((m) => ({ ...m, citations: payload }));
            } else if (
              eventName === "delta" &&
              payload &&
              typeof payload.text === "string"
            ) {
              updateAssistant((m) => ({
                ...m,
                text: `${m.text}${payload.text}`,
              }));
            } else if (
              eventName === "done" &&
              payload &&
              typeof payload === "object"
            ) {
              updateAssistant((m) => ({
                ...m,
                doneInfo: payload,
                isStreaming: false,
              }));
              applyDoneQuotaUpdate(payload);
            } else if (
              eventName === "error" &&
              payload &&
              typeof payload === "object"
            ) {
              updateAssistant((m) => ({
                ...m,
                isStreaming: false,
                error: {
                  status: 500,
                  code: payload.code || "Stream.Error",
                  message:
                    payload.message || "The consultation stream was interrupted.",
                },
              }));
            }
          },
        });

        if (!controller.signal.aborted) {
          updateAssistant((m) =>
            m.isStreaming ? { ...m, isStreaming: false } : m,
          );
          setIsStreaming(false);
        }
      } catch (err) {
        if (err?.name === "AbortError") {
          return;
        }
        const message =
          err?.message || "Unable to complete archive consultation.";
        applyErrorCooldownHint(message);
        updateAssistant((m) => ({
          ...m,
          isStreaming: false,
          error: {
            status: err?.status || 0,
            code: err?.code || null,
            message,
          },
        }));
        setIsStreaming(false);
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
      }
    },
    [endpointPath, token, applyDoneQuotaUpdate, applyErrorCooldownHint],
  );

  return {
    messages,
    isStreaming,
    sendMessage,
    stop,
    clearChat,
  };
}
