import React, { useRef, useState } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
} from "lucide-react";
import { toRomanNumeral } from "../../utils/romanNumerals";
import SpreadSynthesisPanel from "../rag/SpreadSynthesisPanel";

function formatKeywords(keywords) {
  if (!keywords) return "None recorded";
  if (Array.isArray(keywords)) return keywords.join(", ");
  return String(keywords);
}

export default function SplitReadingStudio({
  cards = [],
  pileId = null,
  isOwnedByUser = false,
  layoutMode = "modal",
}) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [secondaryExpanded, setSecondaryExpanded] = useState(false);
  const [mobileTab, setMobileTab] = useState("chat");
  const chatPanelRef = useRef(null);

  if (!cards.length) return null;

  const safeIndex = Math.min(selectedIndex, cards.length - 1);
  const activeCard = cards[safeIndex];
  const cardName = activeCard.card_name || activeCard.name || "Untitled Card";
  const meta = activeCard.card_metadata || {};
  const isReversed = Boolean(
    activeCard.isReversed ?? activeCard.reversed_card,
  );
  const romanPosition = toRomanNumeral(safeIndex + 1);

  const primaryLabel = isReversed ? "Reversed / Shadow Meaning" : "Upright Meaning";
  const primaryKeywordsLabel = isReversed
    ? "Reversed Keywords"
    : "Upright Keywords";
  const primaryMeaning = isReversed
    ? meta.reversed_meaning || "No reversed interpretation recorded."
    : meta.upright_meaning || "No upright interpretation recorded.";
  const primaryKeywords = formatKeywords(
    isReversed ? meta.reversed_keywords : meta.upright_keywords,
  );

  const secondaryLabel = isReversed
    ? "Upright Meaning"
    : "Reversed / Shadow Meaning";
  const secondaryKeywordsLabel = isReversed
    ? "Upright Keywords"
    : "Shadow / Reversed Keywords";
  const secondaryMeaning = isReversed
    ? meta.upright_meaning || "No upright interpretation recorded."
    : meta.reversed_meaning || "No reversed interpretation recorded.";
  const secondaryKeywords = formatKeywords(
    isReversed ? meta.upright_keywords : meta.reversed_keywords,
  );

  const selectCardAt = (nextIdx) => {
    setSelectedIndex(nextIdx);
    setSecondaryExpanded(false);
  };

  const handleAskAboutCard = () => {
    const orientationText = isReversed ? "Reversed" : "Upright";
    const text = `What does ${cardName} (${orientationText}) in Position ${romanPosition} mean within this spread?`;
    setMobileTab("chat");
    chatPanelRef.current?.askCardQuestion(text);
  };

  const wrapperClasses =
    layoutMode === "modal"
      ? "flex flex-col flex-1 min-h-0 overflow-hidden bg-[#0E0D12]"
      : "flex flex-col lg:h-[680px] rounded-sm border border-[#C5A059]/20 bg-[#0E0D12] overflow-hidden shadow-2xl";

  return (
    <div className={wrapperClasses}>
      {/* Mobile Tab Switcher (< 1024px) */}
      <div
        role="tablist"
        aria-label="Reading studio view"
        className="flex lg:hidden border-b border-white/[0.08] bg-[#15141B] px-4 gap-6 shrink-0"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === "chat"}
          onClick={() => setMobileTab("chat")}
          className={`relative py-2.5 font-sans text-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059] ${
            mobileTab === "chat"
              ? "border-b-2 border-[#C5A059] font-semibold text-[#F7F3EB]"
              : "font-medium text-[#9E9689] hover:text-[#F5F0E6]"
          }`}
        >
          AI Reading
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === "cards"}
          onClick={() => setMobileTab("cards")}
          className={`relative py-2.5 font-sans text-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059] ${
            mobileTab === "cards"
              ? "border-b-2 border-[#C5A059] font-semibold text-[#F7F3EB]"
              : "font-medium text-[#9E9689] hover:text-[#F5F0E6]"
          }`}
        >
          Cards ({cards.length})
        </button>
      </div>

      {/* Main 2-Pane Split Grid */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* LEFT PANE: Card Selector Strip + Focused Single-Card Meaning */}
        <div
          className={`${
            mobileTab === "cards" ? "flex" : "hidden lg:flex"
          } lg:col-span-5 flex-col min-h-0 border-b lg:border-b-0 lg:border-r border-white/[0.08] bg-[#14131A]`}
        >
          {/* Horizontal Card Strip */}
          <div className="border-b border-white/[0.08] bg-[#17161E] px-3.5 py-2.5 shrink-0">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="font-sans text-[11px] font-medium text-[#9E9689]">
                Select a drawn card ({safeIndex + 1} of {cards.length})
              </span>
              {cards.length > 1 && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Previous card"
                    disabled={safeIndex === 0}
                    onClick={() => selectCardAt(Math.max(0, safeIndex - 1))}
                    className="p-1 rounded text-[#9E9689] hover:text-[#F5F0E6] hover:bg-white/[0.06] disabled:opacity-35 transition-colors"
                  >
                    <ChevronLeft size={14} />
                  </button>
                  <button
                    type="button"
                    aria-label="Next card"
                    disabled={safeIndex === cards.length - 1}
                    onClick={() =>
                      selectCardAt(Math.min(cards.length - 1, safeIndex + 1))
                    }
                    className="p-1 rounded text-[#9E9689] hover:text-[#F5F0E6] hover:bg-white/[0.06] disabled:opacity-35 transition-colors"
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>
              )}
            </div>

            <div
              role="listbox"
              aria-label="Drawn spread cards"
              className="flex gap-2 overflow-x-auto pb-1"
            >
              {cards.map((c, idx) => {
                const name = c.card_name || c.name || `Card ${idx + 1}`;
                const rev = Boolean(c.isReversed ?? c.reversed_card);
                const selected = idx === safeIndex;
                const roman = toRomanNumeral(idx + 1);

                return (
                  <button
                    key={c.pile_content_id || c.card_id || c.id || idx}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => selectCardAt(idx)}
                    className={`flex items-center gap-2 rounded-sm border px-2.5 py-1.5 text-left shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059] ${
                      selected
                        ? "border-[#C5A059] bg-[#211E29] text-[#F7F3EB]"
                        : "border-white/[0.08] bg-[#121116] text-[#B8AFA3] hover:border-white/[0.2] hover:text-[#F5F0E6]"
                    }`}
                  >
                    <span className="relative h-9 w-6 shrink-0 overflow-hidden rounded-[2px] border border-white/[0.12] bg-[#0B0A0E] flex items-center justify-center">
                      {c.image_url ? (
                        <img
                          src={c.image_url}
                          alt=""
                          width={48}
                          height={80}
                          loading="lazy"
                          decoding="async"
                          className={`h-full w-full object-cover ${
                            rev ? "rotate-180" : ""
                          }`}
                        />
                      ) : (
                        <span className="font-mono text-[9px] text-[#C5A059]">
                          {roman}
                        </span>
                      )}
                    </span>

                    <div className="min-w-0 max-w-[8.5rem]">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[10px] text-[#C5A059]">
                          {roman}
                        </span>
                        {rev && (
                          <span className="font-mono text-[9px] uppercase text-[#E4B8B0]">
                            Rev
                          </span>
                        )}
                      </div>
                      <p className="font-sans text-xs font-medium truncate">
                        {name}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Focused Single-Card Details */}
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-5">
            <div className="flex flex-col sm:flex-row gap-4 items-center sm:items-start">
              {/* Card Artwork */}
              <div className="relative w-32 sm:w-36 aspect-[3/5] shrink-0 rounded-sm border border-[#C5A059]/35 bg-[#0B0A0E] p-1.5 shadow-cast">
                <div
                  className={`h-full w-full overflow-hidden rounded-[2px] ${
                    isReversed ? "rotate-180" : ""
                  }`}
                >
                  {activeCard.image_url ? (
                    <img
                      src={activeCard.image_url}
                      alt={cardName}
                      width={240}
                      height={400}
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-[#18161F] p-3 text-center">
                      <span className="font-display text-lg text-[#C5A059]">
                        {romanPosition}
                      </span>
                      <span className="mt-1 font-sans text-xs text-[#9E9689]">
                        {cardName}
                      </span>
                    </div>
                  )}
                </div>

                {isReversed && (
                  <span className="absolute top-2.5 right-2.5 z-10 rounded-[2px] border border-[#8B3A32] bg-[#5E1914] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-[#F5F0E6]">
                    Reversed
                  </span>
                )}
              </div>

              {/* Card Header & Active Keywords */}
              <div className="flex-1 min-w-0 w-full space-y-3 text-center sm:text-left">
                <div>
                  <span className="font-mono text-[11px] text-[#C5A059] tabular-nums">
                    Position {romanPosition} · Slot #{safeIndex + 1}
                  </span>
                  <h3 className="font-display text-xl sm:text-2xl tracking-[0.04em] text-[#F7F3EB] mt-0.5 text-balance">
                    {cardName}
                  </h3>
                  <p className="mt-1 font-sans text-xs text-[#9E9689]">
                    {[activeCard.card_suit, meta.element_zodiac || "Classic Correspondence"]
                      .filter(Boolean)
                      .join(" · ")}{" "}
                    ·{" "}
                    <span
                      className={
                        isReversed
                          ? "font-medium text-[#E4B8B0]"
                          : "font-medium text-[#DFC285]"
                      }
                    >
                      {isReversed ? "Reversed" : "Upright"}
                    </span>
                  </p>
                </div>

                <div
                  className={`rounded-sm border p-3 text-left ${
                    isReversed
                      ? "border-[#8B3A32]/60 bg-[#5E1914]/20"
                      : "border-[#C5A059]/25 bg-[#1B1922]"
                  }`}
                >
                  <span
                    className={`block font-sans text-[11px] font-semibold mb-1 ${
                      isReversed ? "text-[#E4B8B0]" : "text-[#DFC285]"
                    }`}
                  >
                    {primaryKeywordsLabel}
                  </span>
                  <p className="font-sans text-xs text-[#EDE7DC] leading-relaxed">
                    {primaryKeywords}
                  </p>
                </div>
              </div>
            </div>

            {/* Active Meaning (Readable Sans-Serif) */}
            <div className="rounded-sm border border-white/[0.08] bg-[#18161F] p-4 space-y-2">
              <h4
                className={`font-sans text-xs font-semibold ${
                  isReversed ? "text-[#E4B8B0]" : "text-[#DFC285]"
                }`}
              >
                {primaryLabel}
              </h4>
              <p className="font-sans text-[14px] leading-[1.68] text-[#EDE7DC]">
                {primaryMeaning}
              </p>
            </div>

            {/* Secondary Orientation Disclosure */}
            <div className="rounded-sm border border-white/[0.07] bg-[#121116] overflow-hidden">
              <button
                type="button"
                aria-expanded={secondaryExpanded}
                onClick={() => setSecondaryExpanded((prev) => !prev)}
                className="w-full flex items-center justify-between px-4 py-2.5 font-sans text-xs font-medium text-[#ACA498] hover:text-[#F5F0E6] hover:bg-white/[0.03] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
              >
                <span>
                  {secondaryExpanded
                    ? `Hide ${secondaryLabel}`
                    : `Show ${secondaryLabel}`}
                </span>
                {secondaryExpanded ? (
                  <ChevronUp size={14} />
                ) : (
                  <ChevronDown size={14} />
                )}
              </button>

              {secondaryExpanded && (
                <div className="border-t border-white/[0.07] p-4 space-y-2.5 bg-[#15141B]">
                  <div>
                    <span className="block font-sans text-[11px] font-medium text-[#9E9689] mb-0.5">
                      {secondaryKeywordsLabel}
                    </span>
                    <p className="font-sans text-xs text-[#CFC7BA]">
                      {secondaryKeywords}
                    </p>
                  </div>
                  <p className="font-sans text-[13.5px] leading-[1.65] text-[#CFC7BA]">
                    {secondaryMeaning}
                  </p>
                </div>
              )}
            </div>

            {/* One-Click Bridge into Right-Pane Chatbox */}
            <button
              type="button"
              onClick={handleAskAboutCard}
              className="w-full rounded-sm border border-[#C5A059]/40 bg-[#18161F] hover:border-[#C5A059] px-4 py-2.5 font-sans text-xs font-medium text-[#DFC285] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
            >
              Ask AI about {cardName}
            </button>
          </div>
        </div>

        {/* RIGHT PANE: Full-Height Archive Chatbox */}
        <div
          className={`${
            mobileTab === "chat" ? "flex" : "hidden lg:flex"
          } lg:col-span-7 flex-col min-h-[420px] lg:min-h-0 overflow-hidden`}
        >
          <SpreadSynthesisPanel
            ref={chatPanelRef}
            pileId={pileId}
            cards={cards}
            isOwnedByUser={isOwnedByUser}
            fullHeight
          />
        </div>
      </div>
    </div>
  );
}
