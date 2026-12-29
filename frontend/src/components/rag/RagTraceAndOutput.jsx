import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Check, Loader2, Plus } from "lucide-react";
import RagMarkdownMessage from "./RagMarkdownMessage";
import useLocaleStore from "../../stores/localeStore";
import { t } from "../../i18n/translations";

export function RagQuotaBadge({ quota, cooldownSecondsLeft, isAuthenticated }) {
  const locale = useLocaleStore((s) => s.locale);
  if (!quota) return null;

  if (!quota.is_enabled) {
    return (
      <span className="font-mono text-[11px] text-carmine">
        {t(locale, "chat.paused")}
      </span>
    );
  }

  if (!isAuthenticated && !quota.allow_guest_access) {
    return (
      <Link
        to="/login"
        className="font-sans text-xs font-medium text-bronze underline underline-offset-4 hover:text-ink transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
      >
        {t(locale, "chat.signInRequired")}
      </Link>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {cooldownSecondsLeft > 0 && (
        <span className="font-mono text-[11px] text-bronze tabular-nums">
          {t(locale, "chat.cooldown", { seconds: cooldownSecondsLeft })}
        </span>
      )}
      <span
        data-testid="rag-quota-remaining"
        className="font-mono text-[11px] text-umber tabular-nums"
      >
        {t(locale, "chat.leftToday", {
          remaining: quota.remaining_today,
          limit: quota.daily_limit,
        })}
      </span>
    </div>
  );
}

function ProviderLabel({ provider, fromCache, degraded }) {
  const locale = useLocaleStore((s) => s.locale);
  if (!provider) return null;

  if (degraded || provider === "RetrievalOnly") {
    return (
      <span className="font-sans text-[11px] font-medium text-carmine">
        {t(locale, "chat.retrievalOnly")}
      </span>
    );
  }

  if (fromCache || provider === "Cache") {
    return (
      <span className="font-sans text-[11px] font-medium text-bronze">
        {t(locale, "chat.cachedZeroCredits")}
      </span>
    );
  }

  return (
    <span className="font-mono text-[11px] text-umber">{provider}</span>
  );
}

function AssistantMessageBubble({
  message,
  isAuthenticated,
  emptyTraceNote,
  onSelectFollowUp = undefined,
  onDrawClarifiers = undefined,
  canSelectFollowUp = true,
  canDrawClarifiers = false,
}) {
  const locale = useLocaleStore((s) => s.locale);
  const [traceExpanded, setTraceExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopy = async () => {
    if (!message.text) return;
    try {
      await navigator.clipboard?.writeText(message.text);
      setCopied(true);
      if (copyTimerRef.current !== null) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  const activeProvider =
    message.doneInfo?.provider || message.meta?.provider || null;
  const isFromCache = Boolean(
    message.doneInfo?.from_cache || message.meta?.cache_hit,
  );
  const isDegraded = Boolean(message.meta?.degraded_retrieval_only);
  const citations = message.citations || [];
  const steps = message.steps || [];
  const advisorAction = message.advisorAction || null;
  const showAdvisorFollowUps =
    Boolean(onSelectFollowUp) &&
    Boolean(advisorAction?.follow_up_questions?.length);
  const showAdvisorClarifiers =
    Boolean(onDrawClarifiers) &&
    Number(advisorAction?.recommended_card_count) > 0;
  const showAdvisorBlock =
    !message.isStreaming &&
    !message.error &&
    Boolean(advisorAction) &&
    (Boolean(advisorAction.reason) ||
      showAdvisorFollowUps ||
      showAdvisorClarifiers);
  const hasFooter =
    !message.isStreaming &&
    (message.meta ||
      message.doneInfo ||
      citations.length > 0 ||
      steps.length > 0);

  return (
    <div className="min-w-0 w-full border-l border-ink/20 pl-4 py-0.5 space-y-3">
      {isDegraded && (
        <div className="border-l-2 border-carmine bg-carmine/[0.07] px-3 py-2 font-sans text-xs text-carmine leading-relaxed">
          {t(locale, "chat.degradedBanner")}
        </div>
      )}

      {message.error && (
        <div
          role="alert"
          className="border-l-2 border-carmine bg-carmine/[0.08] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-carmine"
        >
          <span className="font-sans leading-relaxed">
            {message.error.message}
          </span>
          {!isAuthenticated &&
            (message.error.status === 401 || message.error.status === 403) && (
              <Link
                to="/login"
                className="font-sans text-xs font-medium text-ink underline underline-offset-4 hover:text-bronze"
              >
                {t(locale, "chat.signIn")}
              </Link>
            )}
        </div>
      )}

      {message.isStreaming && steps.length > 0 && (
        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          data-testid="agent-steps-live"
          className="space-y-1.5 border-b border-ink/08 pb-2"
        >
          {steps.map((step) => (
            <div
              key={step.tool}
              className="flex items-center gap-2 font-mono text-[11px] leading-snug"
            >
              {step.status === "running" ? (
                <Loader2
                  size={11}
                  strokeWidth={1.8}
                  aria-hidden="true"
                  className="animate-spin text-bronze shrink-0"
                />
              ) : (
                <Check
                  size={11}
                  strokeWidth={1.8}
                  aria-hidden="true"
                  className="text-umber shrink-0"
                />
              )}
              <span
                className={
                  step.status === "running" ? "text-ink" : "text-umber"
                }
              >
                {step.label}
              </span>
            </div>
          ))}
        </div>
      )}

      <div aria-live="polite" aria-busy={message.isStreaming}>
        {message.isStreaming && !message.text ? (
          <div
            aria-label="Consulting the Tarot archive"
            className="space-y-2 py-1 max-w-[46ch] animate-pulse"
          >
            <div className="h-3 w-11/12 bg-ink/10" />
            <div className="h-3 w-9/12 bg-ink/08" />
            <div className="h-3 w-7/12 bg-ink/06" />
          </div>
        ) : (
          <RagMarkdownMessage
            content={message.text}
            isStreaming={message.isStreaming}
            onCitationClick={() => setTraceExpanded(true)}
          />
        )}
      </div>

      {showAdvisorBlock && (() => {
        const count = Number(advisorAction.recommended_card_count) || 0;
        const labels = advisorAction.slot_labels || [];
        const labelSuffix =
          labels.length > 0 ? ` · ${labels.join(" / ")}` : "";

        return (
          <div
            data-testid="reading-advisor-block"
            className="border-t border-ink/12 pt-3.5 space-y-3"
          >
            <div className="space-y-1.5">
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-bronze">
                {t(locale, "chat.readingAdvisor")}
              </p>
              {advisorAction.reason && (
                <p className="font-sans text-xs text-prose leading-relaxed">
                  {advisorAction.reason}
                </p>
              )}
            </div>

            {showAdvisorFollowUps && (
              <div
                role="group"
                aria-label="Suggested follow-up questions"
                className="flex flex-col gap-2"
              >
                {advisorAction.follow_up_questions.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={!canSelectFollowUp}
                    onClick={() => onSelectFollowUp(q, message)}
                    className="w-full min-h-[40px] border border-ink/15 bg-surface hover:bg-stone hover:border-ink/30 px-3 py-2 text-left font-sans text-xs text-ink leading-snug transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink flex items-start justify-between gap-2.5"
                  >
                    <span className="whitespace-normal break-words">{q}</span>
                    <ArrowUpRight
                      size={13}
                      strokeWidth={1.7}
                      aria-hidden="true"
                      className="mt-0.5 shrink-0 text-umber"
                    />
                  </button>
                ))}
              </div>
            )}

            {showAdvisorClarifiers && (
              <div>
                {advisorAction.clarifiersConsumed ? (
                  <button
                    type="button"
                    disabled
                    className="min-h-[38px] border border-ink/15 bg-stone text-umber px-3.5 py-2 font-sans text-xs font-medium inline-flex items-center gap-1.5 cursor-default"
                  >
                    <Check
                      size={13}
                      strokeWidth={1.9}
                      aria-hidden="true"
                    />
                    <span>
                      {count === 1
                        ? t(locale, "chat.clarifierAddedOne")
                        : t(locale, "chat.clarifierAddedMany")}
                      {labelSuffix}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!canDrawClarifiers}
                    onClick={() => onDrawClarifiers(advisorAction, message)}
                    className="min-h-[40px] bg-ink hover:bg-ink-hover text-canvas px-3.5 py-2 font-sans text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
                  >
                    <Plus size={13} strokeWidth={2} aria-hidden="true" />
                    <span>
                      {count === 1
                        ? t(locale, "chat.drawClarifierOne", { count })
                        : t(locale, "chat.drawClarifierMany", { count })}
                      {labelSuffix}
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })()}

      {hasFooter && (
        <div className="border-t border-ink/08 pt-2.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <ProviderLabel
                provider={activeProvider}
                fromCache={isFromCache}
                degraded={isDegraded}
              />
              {typeof message.doneInfo?.latency_ms === "number" && (
                <span className="font-mono text-[11px] text-muted tabular-nums">
                  · {message.doneInfo.latency_ms} ms
                </span>
              )}
              {steps.length > 0 && (
                <span className="font-mono text-[11px] text-muted tabular-nums">
                  · {steps.length}{" "}
                  {steps.length === 1
                    ? t(locale, "chat.stepSingular")
                    : t(locale, "chat.stepPlural")}
                </span>
              )}
            </div>

            <div className="flex items-center gap-4">
              {message.text && (
                <button
                  type="button"
                  onClick={handleCopy}
                  className="font-sans text-[11px] text-umber hover:text-ink transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
                >
                  {copied ? t(locale, "chat.copied") : t(locale, "chat.copy")}
                </button>
              )}

              <button
                type="button"
                onClick={() => setTraceExpanded((prev) => !prev)}
                aria-expanded={traceExpanded}
                className="font-sans text-[11px] font-medium text-bronze hover:text-ink transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
              >
                {traceExpanded
                  ? t(locale, "chat.hideTrace")
                  : t(locale, "chat.inspectTrace", { count: citations.length })}
              </button>
            </div>
          </div>

          {citations.length > 0 && !traceExpanded && (
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[11px] text-umber">
              <span>{t(locale, "chat.sources")}</span>
              {citations.map((c, idx) => (
                <button
                  key={`${c.document_id}-${c.page_number}-${idx}`}
                  type="button"
                  onClick={() => setTraceExpanded(true)}
                  className="inline-flex items-baseline gap-1 font-sans text-[11px] text-ink hover:text-bronze underline decoration-ink/20 underline-offset-2 transition-colors"
                >
                  <span className="truncate max-w-[14rem]">
                    {(c.title || "").replace(/_/g, " ")}
                  </span>
                  <span className="font-mono text-[10px] text-umber tabular-nums">
                    p. {c.page_number}
                  </span>
                </button>
              ))}
            </div>
          )}

          {traceExpanded && (
            <div
              data-testid="retrieval-trace-panel"
              className="border-t border-ink/10 divide-y divide-ink/10 pt-1"
            >
              {steps.length > 0 && (
                <div className="py-2.5 space-y-1.5">
                  <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-umber">
                    {t(locale, "chat.agentSteps")}
                  </p>
                  {steps.map((step) => (
                    <div
                      key={step.tool}
                      className="flex items-center gap-2 font-mono text-[11px] text-umber leading-snug"
                    >
                      <Check
                        size={11}
                        strokeWidth={1.8}
                        aria-hidden="true"
                        className="text-umber shrink-0"
                      />
                      <span>{step.label}</span>
                    </div>
                  ))}
                </div>
              )}
              {citations.length === 0 ? (
                <p className="py-2.5 font-sans text-xs text-umber leading-relaxed">
                  {emptyTraceNote}
                </p>
              ) : (
                citations.map((c, idx) => (
                  <div
                    key={`${c.document_id}-${c.page_number}-${idx}`}
                    className="py-2.5 space-y-1"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-sans text-xs font-medium text-ink">
                          {(c.title || "").replace(/_/g, " ")}
                        </span>
                        <span className="font-mono text-[11px] text-bronze tabular-nums">
                          Page {c.page_number}
                        </span>
                        {c.section_heading && (
                          <span className="font-sans text-[11px] text-umber">
                            / {c.section_heading}
                          </span>
                        )}
                      </div>
                      {typeof c.score === "number" && (
                        <span className="font-mono text-[10px] text-umber tabular-nums">
                          RRF {c.score.toFixed(4)}
                        </span>
                      )}
                    </div>
                    <p className="font-sans text-xs text-umber leading-relaxed">
                      {c.excerpt}
                    </p>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function RagChatThread({
  messages = [],
  isAuthenticated = false,
  assistantKind = "archive",
  emptyTraceNote = "No uploaded PDF excerpts exceeded similarity threshold; grounded on curated spread records.",
  onSelectFollowUp = undefined,
  onDrawClarifiers = undefined,
  canSelectFollowUp = true,
  canDrawClarifiers = false,
}) {
  return (
    <div className="space-y-4">
      {messages.map((msg) =>
        msg.role === "user" ? (
          <div key={msg.id} className="flex justify-end">
            <div className="max-w-[85%] bg-stone px-3.5 py-2 font-sans text-sm text-ink leading-relaxed whitespace-pre-wrap">
              {msg.text}
            </div>
          </div>
        ) : (
          <AssistantMessageBubble
            key={msg.id}
            message={msg}
            isAuthenticated={isAuthenticated}
            assistantKind={assistantKind}
            emptyTraceNote={emptyTraceNote}
            onSelectFollowUp={onSelectFollowUp}
            onDrawClarifiers={onDrawClarifiers}
            canSelectFollowUp={canSelectFollowUp}
            canDrawClarifiers={canDrawClarifiers}
          />
        ),
      )}
    </div>
  );
}

export default RagChatThread;
