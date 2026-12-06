import React, { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion as Motion } from "framer-motion";
import { ArrowUp, Square, X } from "lucide-react";
import useAuthStore from "../../stores/authStore";
import useRagConsultationStore from "../../stores/ragConsultationStore";
import useRagChat from "../../hooks/useRagChat";
import RagChatThread, { RagQuotaBadge } from "./RagTraceAndOutput";

const RITUAL_EASE = [0.22, 1, 0.36, 1];

const GUIDE_STARTERS = [
  "How does spread saving work?",
  "How do reversed cards work in readings?",
  "What is the difference between Auto and Manual draw?",
];

export default function ArchiveGuideDrawer() {
  const inputId = useId();
  const feedRef = useRef(null);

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
    await sendMessage(clean, { question: clean });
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
          transition={{ duration: 0.2, ease: RITUAL_EASE }}
          className="fixed inset-0 z-[99999] bg-[#0B0A0E]/45 sm:bg-transparent pointer-events-auto"
          onClick={closeGuideDrawer}
        >
          <Motion.section
            role="dialog"
            aria-modal="true"
            aria-labelledby="archive-guide-title"
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.24, ease: RITUAL_EASE }}
            style={{ overscrollBehavior: "contain" }}
            onClick={(e) => e.stopPropagation()}
            className="fixed bottom-3 right-3 sm:bottom-6 sm:right-6 flex h-[min(640px,calc(100dvh-4.5rem))] w-[calc(100vw-1.5rem)] sm:w-[430px] flex-col overflow-hidden rounded-sm border border-[#C5A059]/25 bg-[#121116] shadow-[0_24px_64px_-12px_rgba(0,0,0,0.88)]"
          >
            {/* Chatbox Header */}
            <header className="flex items-center justify-between gap-2 border-b border-white/[0.08] bg-[#16151C] px-4 py-3">
              <div className="min-w-0">
                <h2
                  id="archive-guide-title"
                  className="font-display text-sm tracking-[0.06em] uppercase text-[#F5F0E6] truncate"
                >
                  Sanctuary Guide
                </h2>
                <p className="font-sans text-[11px] text-[#9E9689] truncate">
                  Ask anything about Torooto
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={clearChat}
                    aria-label="New guide chat"
                    className="px-2 py-1 text-xs text-[#9E9689] hover:text-[#DFC285] transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
                  >
                    Reset
                  </button>
                )}
                <button
                  type="button"
                  onClick={closeGuideDrawer}
                  aria-label="Close guide drawer"
                  className="p-1.5 rounded-sm text-[#9E9689] hover:text-[#F5F0E6] hover:bg-white/[0.06] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
                >
                  <X size={16} />
                </button>
              </div>
            </header>

            {/* Compact Quota Strip */}
            <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] bg-[#141319] px-4 py-2">
              <span className="font-sans text-[11px] text-[#9E9689]">
                Grounded in user guides
              </span>
              <RagQuotaBadge
                quota={quota}
                cooldownSecondsLeft={cooldownSecondsLeft}
                isAuthenticated={isAuthenticated}
              />
            </div>

            {/* Scrollable Chat Feed */}
            <div
              ref={feedRef}
              className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 pb-6 space-y-4"
            >
              {messages.length === 0 ? (
                <div className="space-y-4">
                  <div className="border-l-2 border-[#C5A059]/35 pl-3.5 py-1 font-sans text-[14px] leading-[1.65] text-[#EDE7DC]">
                    Ask how to draw spreads, read reversed cards, save readings,
                    or manage your profile.
                  </div>

                  {!isDisabledByPolicy && !isGuestBlocked && (
                    <div className="space-y-1.5">
                      <p className="font-sans text-[11px] font-medium text-[#9E9689]">
                        Suggested questions
                      </p>
                      <div className="flex flex-col gap-1.5">
                        {GUIDE_STARTERS.map((starter) => (
                          <button
                            key={starter}
                            type="button"
                            onClick={() => handleStarterClick(starter)}
                            className="text-left rounded-sm border border-white/[0.08] bg-[#17161E] px-3 py-2 font-sans text-xs text-[#DFD8CC] hover:border-[#C5A059]/50 hover:text-[#F7F3EB] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
                          >
                            {starter}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <RagChatThread
                  messages={messages}
                  isAuthenticated={isAuthenticated}
                  assistantKind="guide"
                  emptyTraceNote="No uploaded user-guide passages matched this topic yet."
                />
              )}
            </div>

            {/* Sticky Bottom Chat Composer */}
            <form
              onSubmit={handleSubmit}
              className="border-t border-white/[0.08] bg-[#16151C] p-3"
            >
              <label htmlFor={inputId} className="sr-only">
                Your Question
              </label>
              <div className="flex items-end gap-2 rounded-sm border border-white/[0.1] bg-[#0E0D12] px-3 py-2 focus-within:border-[#C5A059]/60 transition-colors">
                <textarea
                  id={inputId}
                  rows={1}
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  onKeyDown={handleKeyDown}
                  maxLength={maxQuestionLength + 20}
                  disabled={isStreaming || isDisabledByPolicy || isGuestBlocked}
                  placeholder="Ask a question (min 3 characters)…"
                  className="max-h-28 flex-1 resize-none bg-transparent font-sans text-sm text-[#F5F0E6] placeholder:text-[#8E867B] focus:outline-none disabled:opacity-50 leading-relaxed"
                />

                {isStreaming ? (
                  <button
                    type="button"
                    onClick={stop}
                    aria-label="Stop"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm bg-[#5E1914] text-[#F5F0E6] hover:bg-[#74211B] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
                  >
                    <Square size={13} fill="currentColor" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!canSubmit}
                    aria-label="Ask Guide"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm bg-[#C5A059] text-[#0B0A0E] hover:bg-[#D2B06B] transition-colors disabled:opacity-35 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8E2D5]"
                  >
                    <ArrowUp size={16} strokeWidth={2.2} />
                  </button>
                )}
              </div>
              <div className="mt-1.5 flex items-center justify-between px-1 font-mono text-[10px] text-[#8E867B] tabular-nums">
                <span>Enter to send · Shift+Enter for new line</span>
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
