import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import RagMarkdownMessage from "./RagMarkdownMessage";

export function RagQuotaBadge({ quota, cooldownSecondsLeft, isAuthenticated }) {
  if (!quota) return null;

  if (!quota.is_enabled) {
    return (
      <span className="font-mono text-[11px] text-[#E4B8B0]">
        Paused
      </span>
    );
  }

  if (!isAuthenticated && !quota.allow_guest_access) {
    return (
      <Link
        to="/login"
        className="font-sans text-xs font-medium text-[#DFC285] underline underline-offset-4 hover:text-[#F7F3EB] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
      >
        Sign In Required
      </Link>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {cooldownSecondsLeft > 0 && (
        <span className="font-mono text-[11px] text-[#DFC285] tabular-nums">
          Cooldown {cooldownSecondsLeft}s ·
        </span>
      )}
      <span
        data-testid="rag-quota-remaining"
        className="font-mono text-[11px] text-[#9E9689] tabular-nums"
      >
        {quota.remaining_today} / {quota.daily_limit} Left Today
      </span>
    </div>
  );
}

function ProviderLabel({ provider, fromCache, degraded }) {
  if (!provider) return null;

  if (degraded || provider === "RetrievalOnly") {
    return (
      <span className="font-sans text-[11px] font-medium text-[#E4B8B0]">
        Retrieval Only
      </span>
    );
  }

  if (fromCache || provider === "Cache") {
    return (
      <span className="font-sans text-[11px] font-medium text-[#DFC285]">
        Cached · 0 Credits
      </span>
    );
  }

  return (
    <span className="font-mono text-[11px] text-[#9E9689]">{provider}</span>
  );
}

function AssistantMessageBubble({
  message,
  isAuthenticated,
  emptyTraceNote,
}) {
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
  const hasFooter =
    !message.isStreaming &&
    (message.meta || message.doneInfo || citations.length > 0);

  return (
    <div className="min-w-0 w-full border-l-2 border-[#C5A059]/35 pl-4 py-1 space-y-3">
      {isDegraded && (
        <div className="rounded-sm border border-[#8B3A32]/70 bg-[#5E1914]/25 px-3 py-2 font-sans text-xs text-[#E4B8B0] leading-relaxed">
          Live model synthesis paused at capacity — returning grounded archive
          passages with 0 daily quota spent.
        </div>
      )}

      {message.error && (
        <div
          role="alert"
          className="rounded-sm border border-[#8B3A32]/75 bg-[#5E1914]/25 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs text-[#F2DCD8]"
        >
          <span className="font-sans leading-relaxed">
            {message.error.message}
          </span>
          {!isAuthenticated &&
            (message.error.status === 401 || message.error.status === 403) && (
              <Link
                to="/login"
                className="font-sans text-xs font-medium text-[#DFC285] underline underline-offset-4 hover:text-[#F7F3EB] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
              >
                Sign In
              </Link>
            )}
        </div>
      )}

      <div aria-live="polite" aria-busy={message.isStreaming}>
        {message.isStreaming && !message.text ? (
          <div
            aria-label="Consulting the Tarot archive"
            className="space-y-2 py-1 max-w-[46ch] animate-pulse"
          >
            <div className="h-3 w-11/12 rounded bg-white/[0.08]" />
            <div className="h-3 w-9/12 rounded bg-white/[0.07]" />
            <div className="h-3 w-7/12 rounded bg-white/[0.06]" />
          </div>
        ) : (
          <RagMarkdownMessage
            content={message.text}
            isStreaming={message.isStreaming}
            onCitationClick={() => setTraceExpanded(true)}
          />
        )}
      </div>

      {hasFooter && (
        <div className="border-t border-white/[0.07] pt-2.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <ProviderLabel
                provider={activeProvider}
                fromCache={isFromCache}
                degraded={isDegraded}
              />
              {typeof message.doneInfo?.latency_ms === "number" && (
                <span className="font-mono text-[11px] text-[#8E867B] tabular-nums">
                  · {message.doneInfo.latency_ms} ms
                </span>
              )}
            </div>

            <div className="flex items-center gap-4">
              {message.text && (
                <button
                  type="button"
                  onClick={handleCopy}
                  className="font-sans text-[11px] text-[#9E9689] hover:text-[#F5F0E6] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
                >
                  {copied ? "Copied" : "Copy"}
                </button>
              )}

              <button
                type="button"
                onClick={() => setTraceExpanded((prev) => !prev)}
                aria-expanded={traceExpanded}
                className="font-sans text-[11px] font-medium text-[#DFC285] hover:text-[#F7F3EB] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
              >
                {traceExpanded
                  ? "Hide Retrieval Trace"
                  : `Inspect Retrieval Trace (${citations.length})`}
              </button>
            </div>
          </div>

          {citations.length > 0 && !traceExpanded && (
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[11px] text-[#9E9689]">
              <span className="text-[#8E867B]">Sources:</span>
              {citations.map((c, idx) => (
                <button
                  key={`${c.document_id}-${c.page_number}-${idx}`}
                  type="button"
                  onClick={() => setTraceExpanded(true)}
                  className="inline-flex items-baseline gap-1 font-sans text-[11px] text-[#CFC7BA] hover:text-[#DFC285] underline decoration-white/15 underline-offset-2 transition-colors"
                >
                  <span className="truncate max-w-[14rem]">
                    {(c.title || "").replace(/_/g, " ")}
                  </span>
                  <span className="font-mono text-[10px] text-[#8E867B] tabular-nums">
                    p. {c.page_number}
                  </span>
                </button>
              ))}
            </div>
          )}

          {traceExpanded && (
            <div
              data-testid="retrieval-trace-panel"
              className="rounded-sm border border-white/[0.08] bg-[#121017] divide-y divide-white/[0.07]"
            >
              {citations.length === 0 ? (
                <p className="p-3 font-sans text-xs text-[#9E9689] leading-relaxed">
                  {emptyTraceNote}
                </p>
              ) : (
                citations.map((c, idx) => (
                  <div
                    key={`${c.document_id}-${c.page_number}-${idx}`}
                    className="p-3 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-sans text-xs font-medium text-[#F5F0E6]">
                          {(c.title || "").replace(/_/g, " ")}
                        </span>
                        <span className="font-mono text-[11px] text-[#DFC285] tabular-nums">
                          Page {c.page_number}
                        </span>
                        {c.section_heading && (
                          <span className="font-sans text-[11px] text-[#9E9689]">
                            / {c.section_heading}
                          </span>
                        )}
                      </div>
                      {typeof c.score === "number" && (
                        <span className="font-mono text-[10px] text-[#9E9689] tabular-nums">
                          RRF {c.score.toFixed(4)}
                        </span>
                      )}
                    </div>
                    <p className="font-sans text-xs text-[#C2BAB0] leading-relaxed">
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
}) {
  return (
    <div className="space-y-4">
      {messages.map((msg) =>
        msg.role === "user" ? (
          <div key={msg.id} className="flex justify-end">
            <div className="max-w-[85%] rounded-sm border border-[#C5A059]/30 bg-[#1B1822] px-3.5 py-2.5 font-sans text-sm text-[#FAF6EE] leading-relaxed whitespace-pre-wrap">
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
          />
        ),
      )}
    </div>
  );
}

export default RagChatThread;
