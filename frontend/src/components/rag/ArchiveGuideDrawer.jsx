import React, { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion as Motion } from "framer-motion";
import { ArrowUp, Square, X } from "lucide-react";
import useAuthStore from "../../stores/authStore";
import useLocaleStore from "../../stores/localeStore";
import useRagConsultationStore from "../../stores/ragConsultationStore";
import { t } from "../../i18n/translations";
import useRagChat from "../../hooks/useRagChat";
import RagChatThread, { RagQuotaBadge } from "./RagTraceAndOutput";

const RITUAL_EASE = [0.22, 1, 0.36, 1];

export default function ArchiveGuideDrawer() {
  const inputId = useId();
  const feedRef = useRef(null);
  const locale = useLocaleStore((s) => s.locale);
  const guideStarters = t(locale, "guide.starters");

  const isOpen = useRagConsultationStore((s) => s.isGuideOpen);
  const closeGuideDrawer = useRagConsultationStore((s) => s.closeGuideDrawer);
  const quota = useRagConsultationStore((s) => s.quota);
  const cooldownSecondsLeft = useRagConsultationStore(
    (s) => s.cooldownSecondsLeft,
  );
  const fetchQuota = useRagConsultationStore((s) => s.fetchQuota);

  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  const isAuthenticated = Boolean(user && token);

  const { messages, isStreaming, sendMessage, stop, clearChat } =
    useRagChat("/rag/guide");

  const [question, setQuestion] = useState("");

  useEffect(() => {
    if (!isOpen) return undefined;

    const controller = new AbortController();
    fetchQuota(controller.signal);

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        closeGuideDrawer();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      controller.abort();
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, fetchQuota, closeGuideDrawer]);

  useEffect(() => {
    if (messages.length > 0 && feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [messages]);

  const maxQuestionLength = quota?.max_question_length ?? 300;
  const trimmed = question.trim();
  const isDisabledByPolicy = quota ? !quota.is_enabled : false;
  const isGuestBlocked =
    quota && !isAuthenticated ? !quota.allow_guest_access : false;
  const isLengthInvalid =
    trimmed.length < 3 || question.length > maxQuestionLength;

  const canSendEnvironment =
    !isStreaming &&
    !isDisabledByPolicy &&
    !isGuestBlocked &&
    cooldownSecondsLeft === 0;

  const canSubmit = canSendEnvironment && !isLengthInvalid;

  const submitPrompt = async (promptText) => {
    const clean = promptText.trim();
    if (clean.length < 3 || clean.length > maxQuestionLength) return;
    if (!canSendEnvironment) return;

    setQuestion("");
    await sendMessage(clean, {
      question: clean,
      ...(locale !== "en" ? { locale } : {}),
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    await submitPrompt(question);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (canSubmit) {
        submitPrompt(question);
      }
    }
  };

  const handleStarterClick = (starter) => {
    if (canSendEnvironment) {
      submitPrompt(starter);
    } else {
      setQuestion(starter);
    }
  };

  const widget = (
    <AnimatePresence>
      {isOpen && (
        <Motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: RITUAL_EASE }}
          className="fixed inset-0 z-[99999] bg-black/35 dark:bg-black/65 pointer-events-auto"
          onClick={closeGuideDrawer}
        >
          <Motion.section
            role="dialog"
            aria-modal="true"
            aria-labelledby="archive-guide-title"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.24, ease: RITUAL_EASE }}
            style={{ overscrollBehavior: "contain" }}
            onClick={(e) => e.stopPropagation()}
            className="fixed inset-y-0 right-0 flex w-full sm:w-[420px] flex-col overflow-hidden border-l border-ink/12 bg-canvas shadow-2xl"
          >
            {/* Flush Drawer Header */}
            <header className="flex items-center justify-between gap-2 border-b border-ink/10 px-5 py-3.5 shrink-0">
              <div className="min-w-0">
                <h2
                  id="archive-guide-title"
                  className="font-serif text-xl font-medium text-ink truncate"
                >
                  {t(locale, "guide.title")}
                </h2>
                <RagQuotaBadge
                  quota={quota}
                  cooldownSecondsLeft={cooldownSecondsLeft}
                  isAuthenticated={isAuthenticated}
                />
              </div>

              <div className="flex items-center gap-3 shrink-0">
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={clearChat}
                    aria-label="New guide chat"
                    className="text-xs text-umber hover:text-ink transition-colors"
                  >
                    {t(locale, "chat.reset")}
                  </button>
                )}
                <button
                  type="button"
                  onClick={closeGuideDrawer}
                  aria-label="Close guide drawer"
                  className="p-1 text-umber hover:text-ink transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
                >
                  <X size={18} />
                </button>
              </div>
            </header>

            {/* Scrollable Chat Feed */}
            <div
              ref={feedRef}
              className="flex-1 overflow-y-auto overscroll-contain px-5 py-5 space-y-5"
            >
              {messages.length === 0 ? (
                <div className="space-y-4">
                  <p className="font-sans text-sm leading-relaxed text-umber">
                    {t(locale, "guide.intro")}
                  </p>

                  {!isDisabledByPolicy && !isGuestBlocked && (
                    <div className="divide-y divide-ink/10 border-y border-ink/10">
                      {guideStarters.map((starter) => (
                        <button
                          key={starter}
                          type="button"
                          onClick={() => handleStarterClick(starter)}
                          className="w-full py-2.5 text-left font-sans text-xs text-ink hover:text-bronze transition-colors"
                        >
                          {starter}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <RagChatThread
                  messages={messages}
                  isAuthenticated={isAuthenticated}
                  assistantKind="guide"
                  emptyTraceNote={t(locale, "chat.noGuideCitationsNote")}
                />
              )}
            </div>

            {/* Flush Bottom White Composer */}
            <form
              onSubmit={handleSubmit}
              className="border-t border-ink/10 bg-surface px-5 py-3 shrink-0"
            >
              <label htmlFor={inputId} className="sr-only">
                Your Question
              </label>
              <div className="flex items-end gap-2.5">
                <textarea
                  id={inputId}
                  rows={1}
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  onKeyDown={handleKeyDown}
                  maxLength={maxQuestionLength + 20}
                  disabled={isStreaming || isDisabledByPolicy || isGuestBlocked}
                  placeholder={t(locale, "guide.placeholder")}
                  className="max-h-28 flex-1 resize-none bg-transparent font-sans text-base md:text-sm text-ink placeholder:text-muted focus:outline-none disabled:opacity-50 leading-relaxed py-1"
                />

                {isStreaming ? (
                  <button
                    type="button"
                    onClick={stop}
                    aria-label={t(locale, "chat.stop")}
                    className="flex h-8 w-8 shrink-0 items-center justify-center bg-danger-bg text-white hover:bg-danger-hover transition-colors"
                  >
                    <Square size={12} fill="currentColor" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!canSubmit}
                    aria-label="Ask Guide"
                    className="flex h-8 w-8 shrink-0 items-center justify-center bg-ink text-canvas hover:bg-ink-hover transition-colors disabled:opacity-30 disabled:pointer-events-none"
                  >
                    <ArrowUp size={15} strokeWidth={2.2} />
                  </button>
                )}
              </div>
              <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-muted tabular-nums">
                <span>{t(locale, "guide.enterToSend")}</span>
                <span>
                  {question.length} / {maxQuestionLength}
                </span>
              </div>
            </form>
          </Motion.section>
        </Motion.div>
      )}
    </AnimatePresence>
  );

  return typeof document !== "undefined" ? createPortal(widget, document.body) : null;
}
