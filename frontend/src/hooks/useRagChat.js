import { useCallback, useEffect, useRef, useState } from "react";
import useAuthStore from "../stores/authStore";
import useRagConsultationStore from "../stores/ragConsultationStore";
import { streamRagConsultation } from "../services/ragStreamService";
import { hydrateMessagesFromPile } from "../utils/pileConsultationMapper";

let nextMessageSeq = 1;

function createId(prefix) {
  return `${prefix}-${Date.now()}-${nextMessageSeq++}`;
}

function finalizeSteps(steps = []) {
  if (!Array.isArray(steps) || steps.length === 0) return [];
  return steps.map((step) =>
    step.status === "running" ? { ...step, status: "completed" } : step,
  );
}

function upsertStep(steps = [], payload) {
  const nextStep = {
    tool: payload.tool,
    status: payload.status || "running",
    label: payload.label || payload.tool,
  };
  const existingIdx = steps.findIndex((s) => s.tool === nextStep.tool);
  if (existingIdx === -1) {
    return [...steps, nextStep];
  }
  return steps.map((s, idx) => (idx === existingIdx ? nextStep : s));
}

function normalizeAdvisorAction(payload) {
  if (!payload || typeof payload !== "object") return null;

  const reason =
    typeof payload.reason === "string" ? payload.reason.trim() : "";
  const followUpQuestions = Array.isArray(payload.follow_up_questions)
    ? payload.follow_up_questions
        .filter((q) => typeof q === "string" && q.trim().length > 0)
        .map((q) => q.trim())
    : [];
  const recommendedCardCount = Math.max(
    0,
    Number(payload.recommended_card_count) || 0,
  );
  const slotLabels = Array.isArray(payload.slot_labels)
    ? payload.slot_labels
        .filter((l) => typeof l === "string" && l.trim().length > 0)
        .map((l) => l.trim())
    : [];

  if (!reason && followUpQuestions.length === 0 && recommendedCardCount === 0) {
    return null;
  }

  return {
    reason,
    follow_up_questions: followUpQuestions,
    recommended_card_count: recommendedCardCount,
    slot_labels: slotLabels,
    clarifiersConsumed: false,
  };
}

export default function useRagChat(
  endpointPath,
  { initialMessages = undefined } = {},
) {
  const token = useAuthStore((s) => s.token);
  const applyDoneQuotaUpdate = useRagConsultationStore(
    (s) => s.applyDoneQuotaUpdate,
  );
  const applyErrorCooldownHint = useRagConsultationStore(
    (s) => s.applyErrorCooldownHint,
  );

  const [messages, setMessages] = useState(() =>
    hydrateMessagesFromPile(initialMessages),
  );
  const [isStreaming, setIsStreaming] = useState(false);

  const abortControllerRef = useRef(null);

  const stop = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsStreaming(false);
    setMessages((prev) =>
      prev.map((m) =>
        m.isStreaming
          ? { ...m, isStreaming: false, steps: finalizeSteps(m.steps) }
          : m,
      ),
    );
  }, []);

  const markAdvisorClarifiersConsumed = useCallback((messageId) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId && m.advisorAction
          ? {
              ...m,
              advisorAction: {
                ...m.advisorAction,
                clarifiersConsumed: true,
              },
            }
          : m,
      ),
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
      const timestampUtc = new Date().toISOString();

      setMessages((prev) => [
        ...prev,
        {
          id: userId,
          role: "user",
          text: userDisplayText,
          createdAtUtc: timestampUtc,
        },
        {
          id: assistantId,
          role: "assistant",
          text: "",
          createdAtUtc: timestampUtc,
          citations: [],
          steps: [],
          advisorAction: null,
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
            } else if (
              eventName === "step" &&
              payload &&
              typeof payload === "object" &&
              typeof payload.tool === "string"
            ) {
              updateAssistant((m) => ({
                ...m,
                steps: upsertStep(m.steps, payload),
              }));
            } else if (eventName === "citations" && Array.isArray(payload)) {
              updateAssistant((m) => ({ ...m, citations: payload }));
            } else if (
              eventName === "advisor_action" &&
              payload &&
              typeof payload === "object"
            ) {
              const advisorAction = normalizeAdvisorAction(payload);
              if (advisorAction) {
                updateAssistant((m) => ({ ...m, advisorAction }));
              }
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
                steps: finalizeSteps(m.steps),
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
                steps: finalizeSteps(m.steps),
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
            m.isStreaming
              ? { ...m, isStreaming: false, steps: finalizeSteps(m.steps) }
              : m,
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
          steps: finalizeSteps(m.steps),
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
    markAdvisorClarifiersConsumed,
  };
}
