import React, {
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { ArrowUp, Square } from "lucide-react";
import useAuthStore from "../../stores/authStore";
import useRagConsultationStore from "../../stores/ragConsultationStore";
import useRagChat from "../../hooks/useRagChat";
import RagChatThread, { RagQuotaBadge } from "./RagTraceAndOutput";

const STARTER_QUESTIONS = [
  "Synthesize this full spread for me.",
  "What central tension connects these cards?",
  "What practical step honors this reading today?",
];

export default function SpreadSynthesisPanel({
  pileId = null,
  cards = [],
  isOwnedByUser = false,
  fullHeight = false,
  ref = undefined,
}) {
  const inputId = useId();
  const inputRef = useRef(null);
  const feedRef = useRef(null);

  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  const isAuthenticated = Boolean(user && token);

  const quota = useRagConsultationStore((s) => s.quota);
  const cooldownSecondsLeft = useRagConsultationStore(
    (s) => s.cooldownSecondsLeft,
  );
  const fetchQuota = useRagConsultationStore((s) => s.fetchQuota);

  const { messages, isStreaming, sendMessage, stop, clearChat } =
    useRagChat("/rag/interpret");

  const [question, setQuestion] = useState("");

  const spreadSignature = useMemo(() => {
    const cardParts = cards
      .filter(Boolean)
      .map((c, idx) => {
        const id = c.card_id || c.id || idx;
        const rev = c.isReversed ?? c.reversed_card ? 1 : 0;
        const pos = typeof c.position === "number" ? c.position : idx;
        return `${pos}:${id}:${rev}`;
      })
      .join("|");
    return `${pileId || "ephemeral"}::${cardParts}`;
  }, [pileId, cards]);

  useEffect(() => {
    clearChat();
  }, [spreadSignature, clearChat]);

  useEffect(() => {
    const controller = new AbortController();
    fetchQuota(controller.signal);
    return () => controller.abort();
  }, [fetchQuota]);

  useEffect(() => {
    if (messages.length > 0 && feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [messages]);

  const maxQuestionLength = quota?.max_question_length ?? 300;
  const isDisabledByPolicy = quota ? !quota.is_enabled : false;
  const isGuestBlocked =
    quota && !isAuthenticated ? !quota.allow_guest_access : false;
  const isOverLimit = question.length > maxQuestionLength;

  const canSubmit =
    !isStreaming &&
    cards.length > 0 &&
    !isDisabledByPolicy &&
    !isGuestBlocked &&
    !isOverLimit &&
    cooldownSecondsLeft === 0;

  const buildPayload = useCallback(
    (trimmedQuestion) =>
      pileId && isOwnedByUser
        ? {
            pile_id: pileId,
            question: trimmedQuestion || null,
          }
        : {
            cards: cards.map((c, idx) => ({
              card_id: c.card_id || c.id,
              reversed_card: Boolean(c.isReversed ?? c.reversed_card),
              position: typeof c.position === "number" ? c.position : idx,
            })),
            question: trimmedQuestion || null,
          },
    [pileId, isOwnedByUser, cards],
  );

  const runConsultation = useCallback(
    async (rawQuestion) => {
      if (!canSubmit) return;

      const trimmed = (rawQuestion ?? "").trim();
      const displayText =
        trimmed || "Provide an integrated reading for this spread.";

      setQuestion("");
      await sendMessage(displayText, buildPayload(trimmed));
    },
    [canSubmit, sendMessage, buildPayload],
  );

  useImperativeHandle(
    ref,
    () => ({
      askCardQuestion: (promptText) => {
        const clean = (promptText ?? "").trim();
        if (!clean) return;
        if (canSubmit && clean.length <= maxQuestionLength) {
          sendMessage(clean, buildPayload(clean));
        } else {
          setQuestion(clean);
          inputRef.current?.focus();
        }
      },
    }),
    [canSubmit, maxQuestionLength, sendMessage, buildPayload],
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    await runConsultation(question);
  };

  const handleStarterClick = (starter) => {
    const isGeneral = starter === STARTER_QUESTIONS[0];
    if (canSubmit) {
      runConsultation(isGeneral ? "" : starter);
    } else if (!isGeneral) {
      setQuestion(starter);
    }
  };

  const containerClasses = fullHeight
    ? "flex flex-col h-full min-h-0 bg-[#121116]"
    : "rounded-sm border border-[#C5A059]/20 bg-[#121116] overflow-hidden flex flex-col";

  const feedClasses = fullHeight
    ? "flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 sm:px-5 pt-4 pb-6 space-y-4"
    : "max-h-[420px] min-h-[150px] overflow-y-auto overscroll-contain px-4 sm:px-5 pt-4 pb-6 space-y-4";

  return (
    <section
      aria-labelledby="spread-synthesis-heading"
      className={containerClasses}
    >
      {/* Compact Chatbox Header */}
      <header className="flex flex-wrap items-center justify-between gap-2.5 border-b border-white/[0.08] bg-[#16151C] px-4 sm:px-5 py-3 shrink-0">
        <div className="min-w-0">
          <h3
            id="spread-synthesis-heading"
            className="font-display text-sm tracking-[0.06em] uppercase text-[#F5F0E6] truncate"
          >
            Consult the Archive
          </h3>
          <p className="font-sans text-[11px] text-[#9E9689] truncate">
            Reading grounded in your {cards.length}-card spread
          </p>
        </div>

        <div className="flex items-center gap-3">
          <RagQuotaBadge
            quota={quota}
            cooldownSecondsLeft={cooldownSecondsLeft}
            isAuthenticated={isAuthenticated}
          />
          {messages.length > 0 && (
            <button
              type="button"
              onClick={clearChat}
              aria-label="Reset spread chat"
              className="px-2 py-1 text-xs text-[#9E9689] hover:text-[#DFC285] transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
            >
              Reset
            </button>
          )}
        </div>
      </header>

      {/* Scrollable Chat Conversation Area */}
      <div ref={feedRef} className={feedClasses}>
        {messages.length === 0 ? (
          <div className="space-y-4">
            <div className="border-l-2 border-[#C5A059]/35 pl-3.5 py-1 font-sans text-[14px] leading-[1.65] text-[#EDE7DC] max-w-[60ch]">
              Ask how these cards connect to your situation, use{" "}
              <strong className="font-semibold text-[#FAF6EE]">
                Ask AI about this card
              </strong>{" "}
              on the left, or pick a prompt below.
            </div>

            {!isGuestBlocked && !isDisabledByPolicy && (
              <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2">
                {STARTER_QUESTIONS.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => handleStarterClick(sample)}
                    className="text-left rounded-sm border border-white/[0.08] bg-[#17161E] px-3 py-2 font-sans text-xs text-[#DFD8CC] hover:border-[#C5A059]/50 hover:text-[#F7F3EB] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <RagChatThread
            messages={messages}
            isAuthenticated={isAuthenticated}
            assistantKind="archive"
          />
        )}
      </div>

      {/* Pinned Bottom Chat Composer */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-white/[0.08] bg-[#16151C] p-3 sm:px-4 shrink-0"
      >
        <label htmlFor={inputId} className="sr-only">
          Focus Question
        </label>
        <div className="flex items-center gap-2 rounded-sm border border-white/[0.1] bg-[#0E0D12] pl-3.5 pr-2 py-2 focus-within:border-[#C5A059]/60 transition-colors">
          <input
            ref={inputRef}
            id={inputId}
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            maxLength={maxQuestionLength + 20}
            disabled={isStreaming || isDisabledByPolicy || isGuestBlocked}
            placeholder="Ask about your spread, or press Consult Archive…"
            className="flex-1 min-w-0 bg-transparent font-sans text-sm text-[#F5F0E6] placeholder:text-[#8E867B] focus:outline-none disabled:opacity-50"
          />

          <span
            className={`hidden sm:inline font-mono text-[11px] tabular-nums pr-1 shrink-0 ${
              isOverLimit ? "text-[#E4B8B0]" : "text-[#8E867B]"
            }`}
          >
            {question.length}/{maxQuestionLength}
          </span>

          {isStreaming ? (
            <button
              type="button"
              onClick={stop}
              className="inline-flex items-center gap-1.5 rounded-sm bg-[#5E1914] px-3 py-1.5 font-sans text-xs font-medium text-[#F5F0E6] hover:bg-[#74211B] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
            >
              <Square size={12} fill="currentColor" />
              <span>Stop</span>
            </button>
          ) : (
            <button
              type="submit"
              disabled={!canSubmit}
              className="inline-flex items-center gap-1.5 rounded-sm bg-[#C5A059] px-3.5 py-1.5 font-sans text-xs font-semibold text-[#0B0A0E] hover:bg-[#D2B06B] transition-colors disabled:opacity-40 disabled:pointer-events-none shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8E2D5]"
            >
              {question.trim() ? (
                <>
                  <span>Send</span>
                  <ArrowUp size={14} strokeWidth={2.2} />
                </>
              ) : (
                <span>Consult Archive</span>
              )}
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
