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
import useLocaleStore from "../../stores/localeStore";
import useRagConsultationStore from "../../stores/ragConsultationStore";
import { t } from "../../i18n/translations";
import useRagChat from "../../hooks/useRagChat";
import RagChatThread, { RagQuotaBadge } from "./RagTraceAndOutput";
import { serializeMessagesForPileSave } from "../../utils/pileConsultationMapper";

const VIETNAMESE_CHAR_RE = /[ăĂđĐơƠưƯ\u1EA0-\u1EF9]/;
const CJK_CHAR_RE = /[\u4E00-\u9FFF]/;

export default function SpreadSynthesisPanel({
  pileId = null,
  cards = [],
  isOwnedByUser = false,
  clarifierRound = 0,
  initialMessages = undefined,
  onMessagesPersist = undefined,
  onRequestClarifiers = undefined,
  canAddClarifier = false,
  isPickingManual = false,
  fullHeight = false,
  hideHeader = false,
  ref = undefined,
}) {
  const inputId = useId();
  const inputRef = useRef(null);
  const feedRef = useRef(null);

  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  const locale = useLocaleStore((s) => s.locale);
  const isAuthenticated = Boolean(user && token);
  const starterQuestions = useMemo(() => t(locale, "chat.starters"), [locale]);

  const quota = useRagConsultationStore((s) => s.quota);
  const cooldownSecondsLeft = useRagConsultationStore(
    (s) => s.cooldownSecondsLeft,
  );
  const fetchQuota = useRagConsultationStore((s) => s.fetchQuota);

  const {
    messages,
    isStreaming,
    sendMessage,
    stop,
    clearChat,
    markAdvisorClarifiersConsumed,
  } = useRagChat("/rag/interpret", { initialMessages });

  const [question, setQuestion] = useState("");
  const [pendingClarifierPrompt, setPendingClarifierPrompt] = useState(null);

  const serializedMessages = useMemo(
    () => serializeMessagesForPileSave(messages),
    [messages],
  );
  const lastPersistedJsonRef = useRef(
    JSON.stringify(serializeMessagesForPileSave(initialMessages || [])),
  );

  useEffect(() => {
    if (!onMessagesPersist || isStreaming) return;
    const nextJson = JSON.stringify(serializedMessages);
    if (nextJson === lastPersistedJsonRef.current) return;
    lastPersistedJsonRef.current = nextJson;
    onMessagesPersist(serializedMessages);
  }, [onMessagesPersist, isStreaming, serializedMessages]);

  const handleResetChat = useCallback(() => {
    setPendingClarifierPrompt(null);
    clearChat();
  }, [clearChat]);

  const currentCardKeys = useMemo(
    () =>
      cards
        .filter(Boolean)
        .map((c, idx) => {
          const id = c.card_id || c.id || idx;
          const rev = c.isReversed ?? c.reversed_card ? 1 : 0;
          const pos = typeof c.position === "number" ? c.position : idx;
          return `${pos}:${id}:${rev}`;
        }),
    [cards],
  );

  const spreadSignature = `${pileId || "ephemeral"}::${currentCardKeys.join("|")}`;
  const prevSpreadRef = useRef({
    pileId: pileId || "ephemeral",
    cardKeys: currentCardKeys,
  });

  useEffect(() => {
    const prev = prevSpreadRef.current;
    const activePileKey = pileId || "ephemeral";
    const isSamePile = prev.pileId === activePileKey;
    const isPrefixMatch =
      isSamePile &&
      prev.cardKeys.length > 0 &&
      currentCardKeys.length >= prev.cardKeys.length &&
      prev.cardKeys.every((key, i) => currentCardKeys[i] === key);

    if (!isPrefixMatch) {
      clearChat();
      queueMicrotask(() => setPendingClarifierPrompt(null));
    }

    prevSpreadRef.current = {
      pileId: activePileKey,
      cardKeys: currentCardKeys,
    };
  }, [spreadSignature, pileId, currentCardKeys, clearChat]);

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
    (trimmedQuestion) => {
      const completedUserTurns = messages.filter((m) => m.role === "user").length;
      const turnNumber = completedUserTurns + 1;
      const history = messages
        .filter(
          (m) =>
            (m.role === "user" || m.role === "assistant") &&
            !m.isStreaming &&
            !m.error &&
            typeof m.text === "string" &&
            m.text.trim().length > 0,
        )
        .slice(-6)
        .map((m) => ({
          role: m.role,
          content: m.text.trim().slice(0, 1200),
        }));
      const metaFields = {
        ...(clarifierRound > 0 ? { clarifier_round: clarifierRound } : {}),
        ...(turnNumber > 1 ? { turn_number: turnNumber } : {}),
        ...(history.length > 0 ? { history } : {}),
        ...(locale !== "en" ? { locale } : {}),
      };

      if (pileId && isOwnedByUser) {
        return {
          pile_id: pileId,
          question: trimmedQuestion || null,
          ...metaFields,
        };
      }

      return {
        cards: cards.map((c, idx) => ({
          card_id: c.card_id || c.id,
          reversed_card: Boolean(c.isReversed ?? c.reversed_card),
          position: typeof c.position === "number" ? c.position : idx,
          ...(c.isClarifier
            ? {
                is_clarifier: true,
                ...(c.slotLabel ? { slot_label: c.slotLabel } : {}),
              }
            : {}),
        })),
        question: trimmedQuestion || null,
        ...metaFields,
      };
    },
    [pileId, isOwnedByUser, cards, messages, clarifierRound, locale],
  );

  const canSelectFollowUp =
    !isStreaming && cards.length > 0 && !isDisabledByPolicy && !isGuestBlocked;
  const canDrawClarifiers =
    Boolean(onRequestClarifiers) &&
    canAddClarifier &&
    !isStreaming &&
    !isPickingManual;

  const handleSelectFollowUp = useCallback(
    (followUpQuestion) => {
      const clean = (followUpQuestion ?? "").trim();
      if (!clean) return;
      if (canSubmit && clean.length <= maxQuestionLength) {
        setQuestion("");
        sendMessage(clean, buildPayload(clean));
      } else {
        setQuestion(clean.slice(0, maxQuestionLength));
        inputRef.current?.focus();
      }
    },
    [canSubmit, maxQuestionLength, sendMessage, buildPayload],
  );

  const handleDrawAdvisorClarifiers = useCallback(
    (advisorAction, message) => {
      if (!onRequestClarifiers || !advisorAction) return;
      const result = onRequestClarifiers({
        count: advisorAction.recommended_card_count,
        slotLabels: advisorAction.slot_labels || [],
      });
      if (!result || !(result.added > 0)) return;

      markAdvisorClarifiersConsumed(message.id);

      const lastUserMessage = [...messages]
        .reverse()
        .find((m) => m.role === "user");
      const isTraditionalChinese =
        locale === "zh-TW" ||
        CJK_CHAR_RE.test(advisorAction.reason || "") ||
        CJK_CHAR_RE.test(lastUserMessage?.text || "");
      const isVietnamese =
        !isTraditionalChinese &&
        (locale === "vi" ||
          VIETNAMESE_CHAR_RE.test(advisorAction.reason || "") ||
          VIETNAMESE_CHAR_RE.test(lastUserMessage?.text || ""));
      const effectiveLabels = (advisorAction.slot_labels || []).slice(
        0,
        result.added,
      );
      const labelSummary = effectiveLabels.join(", ").slice(0, 100);
      const nextPrompt = isTraditionalChinese
        ? labelSummary
          ? `請解讀剛補抽的補充牌（${labelSummary}）與此牌陣的關聯。`
          : "請解讀剛補抽的補充牌與此牌陣的關聯。"
        : isVietnamese
          ? labelSummary
            ? `Giải nghĩa ${result.added > 1 ? "các lá bài" : "lá bài"} làm rõ vừa rút (${labelSummary}) trong trải bài này.`
            : "Giải nghĩa lá bài làm rõ vừa rút trong trải bài này."
          : labelSummary
            ? `Interpret the newly drawn clarifier ${result.added > 1 ? "cards" : "card"} (${labelSummary}) within this spread.`
            : `Interpret the newly drawn clarifier ${result.added > 1 ? "cards" : "card"} within this spread.`;

      setPendingClarifierPrompt({
        targetCardCount: cards.length + result.added,
        prompt: nextPrompt.slice(0, maxQuestionLength),
      });
    },
    [
      onRequestClarifiers,
      markAdvisorClarifiersConsumed,
      locale,
      messages,
      cards.length,
      maxQuestionLength,
    ],
  );

  useEffect(() => {
    if (
      !pendingClarifierPrompt ||
      isPickingManual ||
      cards.length < pendingClarifierPrompt.targetCardCount
    ) {
      return undefined;
    }

    const nextPrompt = pendingClarifierPrompt.prompt;
    const timerId = setTimeout(() => {
      setPendingClarifierPrompt(null);

      if (canSubmit && nextPrompt.length <= maxQuestionLength) {
        setQuestion("");
        sendMessage(nextPrompt, buildPayload(nextPrompt));
      } else if (!isDisabledByPolicy && !isGuestBlocked) {
        setQuestion(nextPrompt.slice(0, maxQuestionLength));
        inputRef.current?.focus();
      }
    }, 0);

    return () => clearTimeout(timerId);
  }, [
    pendingClarifierPrompt,
    isPickingManual,
    cards.length,
    canSubmit,
    maxQuestionLength,
    isDisabledByPolicy,
    isGuestBlocked,
    sendMessage,
    buildPayload,
  ]);

  const runConsultation = useCallback(
    async (rawQuestion) => {
      if (!canSubmit) return;

      const trimmed = (rawQuestion ?? "").trim();
      const displayText = trimmed || t(locale, "chat.generalPrompt");

      setQuestion("");
      await sendMessage(displayText, buildPayload(trimmed));
    },
    [canSubmit, sendMessage, buildPayload, locale],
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
    const isGeneral = starter === starterQuestions[0];
    if (canSubmit) {
      runConsultation(isGeneral ? "" : starter);
    } else if (!isGeneral) {
      setQuestion(starter);
    }
  };

  const containerClasses = fullHeight
    ? "flex flex-col h-full min-h-0 bg-transparent"
    : "border-t border-ink/10 bg-panel flex flex-col";

  const feedClasses = fullHeight
    ? "flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 pt-4 pb-6 space-y-5"
    : "max-h-[420px] min-h-[150px] overflow-y-auto overscroll-contain px-5 pt-4 pb-6 space-y-5";

  return (
    <section
      aria-label={hideHeader ? "AI reading conversation" : undefined}
      aria-labelledby={hideHeader ? undefined : "spread-synthesis-heading"}
      className={containerClasses}
    >
      {!hideHeader && (
        <header className="flex flex-wrap items-center justify-between gap-2.5 border-b border-ink/10 px-5 py-2.5 shrink-0">
          <div className="min-w-0">
            <h3
              id="spread-synthesis-heading"
              className="font-serif text-base font-medium text-ink truncate"
            >
              {t(locale, "chat.consultTitle")}
            </h3>
            <p className="font-sans text-[11px] text-umber truncate">
              {t(locale, "chat.groundedIn", { count: cards.length })}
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
                onClick={handleResetChat}
                aria-label="Reset spread chat"
                className="text-xs text-umber hover:text-ink transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
              >
                {t(locale, "chat.reset")}
              </button>
            )}
          </div>
        </header>
      )}

      {/* Scrollable Chat Feed */}
      <div ref={feedRef} className={feedClasses}>
        {messages.length === 0 ? (
          <div className="space-y-4">
            <p className="font-sans text-sm leading-relaxed text-umber max-w-[54ch]">
              {fullHeight
                ? t(locale, "chat.emptyPromptFull")
                : t(locale, "chat.emptyPromptCompact")}
            </p>

            {!isGuestBlocked && !isDisabledByPolicy && (
              <div className="flex flex-col divide-y divide-ink/10 border-y border-ink/10">
                {starterQuestions.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => handleStarterClick(sample)}
                    className="py-2.5 text-left font-sans text-xs text-ink hover:text-bronze transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {hideHeader && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleResetChat}
                  aria-label="Reset spread chat"
                  className="text-[11px] text-umber hover:text-ink transition-colors"
                >
                  {t(locale, "chat.resetChat")}
                </button>
              </div>
            )}
            <RagChatThread
              messages={messages}
              isAuthenticated={isAuthenticated}
              assistantKind="archive"
              emptyTraceNote={t(locale, "chat.noCitationsNote")}
              onSelectFollowUp={handleSelectFollowUp}
              onDrawClarifiers={
                onRequestClarifiers ? handleDrawAdvisorClarifiers : undefined
              }
              canSelectFollowUp={canSelectFollowUp}
              canDrawClarifiers={canDrawClarifiers}
            />
          </div>
        )}
      </div>

      {pendingClarifierPrompt && isPickingManual && (
        <div
          role="status"
          aria-live="polite"
          className="border-t border-ink/10 bg-stone px-4 sm:px-5 py-2 font-sans text-xs text-umber shrink-0"
        >
          {t(locale, "chat.manualWaitNotice")}
        </div>
      )}

      {/* Flush Bottom Composer (Zero nested inner box) */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-ink/10 bg-surface px-4 sm:px-5 py-2.5 sm:py-3 flex items-center gap-2 sm:gap-3 shrink-0"
      >
        <label htmlFor={inputId} className="sr-only">
          {t(locale, "chat.focusQuestion")}
        </label>
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={maxQuestionLength + 20}
          disabled={isStreaming || isDisabledByPolicy || isGuestBlocked}
          placeholder={t(locale, "chat.placeholder")}
          className="flex-1 min-w-0 bg-transparent font-sans text-base md:text-sm text-ink placeholder:text-muted focus:outline-none disabled:opacity-50"
        />

        <span
          className={`hidden sm:inline font-mono text-[11px] tabular-nums shrink-0 ${
            isOverLimit ? "text-carmine" : "text-muted"
          }`}
        >
          {question.length}/{maxQuestionLength}
        </span>

        {isStreaming ? (
          <button
            type="button"
            onClick={stop}
            className="inline-flex items-center gap-1.5 bg-danger-bg px-3 py-1.5 font-sans text-xs font-medium text-white hover:bg-danger-hover transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
          >
            <Square size={12} fill="currentColor" />
            <span>{t(locale, "chat.stop")}</span>
          </button>
        ) : (
          <button
            type="submit"
            disabled={!canSubmit}
            className="inline-flex items-center gap-1.5 bg-ink px-3.5 py-1.5 font-sans text-xs font-medium text-canvas hover:bg-ink-hover transition-colors disabled:opacity-35 disabled:pointer-events-none shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
          >
            {question.trim() ? (
              <>
                <span>{t(locale, "chat.send")}</span>
                <ArrowUp size={13} strokeWidth={2.2} />
              </>
            ) : (
              <span>{t(locale, "chat.consultBtn")}</span>
            )}
          </button>
        )}
      </form>
    </section>
  );
}
