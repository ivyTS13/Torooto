import React, { useRef, useState } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
} from "lucide-react";
import { toRomanNumeral } from "../../utils/romanNumerals";
import useLocaleStore from "../../stores/localeStore";
import { getLocalizedCard, t } from "../../i18n/translations";
import SpreadSynthesisPanel from "../rag/SpreadSynthesisPanel";
import api from "../../services/api";

function formatKeywords(keywords, fallback = "None recorded") {
  if (!keywords) return fallback;
  if (Array.isArray(keywords)) return keywords.join(", ");
  return String(keywords);
}

export default function SplitReadingStudio({
  cards = [],
  pileId = null,
  isOwnedByUser = false,
  initialMessages = undefined,
  layoutMode = "modal",
}) {
  const locale = useLocaleStore((state) => state.locale);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [secondaryExpanded, setSecondaryExpanded] = useState(false);
  const [mobileTab, setMobileTab] = useState("chat");
  const chatPanelRef = useRef(null);

  if (!cards.length) return null;

  const safeIndex = Math.min(selectedIndex, cards.length - 1);
  const activeCard = cards[safeIndex];
  const localizedActive = getLocalizedCard(activeCard, locale);
  const cardName =
    localizedActive?.cardName || activeCard.card_name || activeCard.name || "Untitled Card";
  const isReversed = Boolean(
    activeCard.isReversed ?? activeCard.reversed_card,
  );
  const activeIsClarifier = Boolean(
    activeCard.is_clarifier ?? activeCard.isClarifier,
  );
  const activeSlotLabel =
    activeCard.slot_label || activeCard.slotLabel || null;
  const clarifierCount = cards.filter((c) =>
    Boolean(c.is_clarifier ?? c.isClarifier),
  ).length;
  const romanPosition = toRomanNumeral(safeIndex + 1);

  const handlePersistConsultation =
    pileId && isOwnedByUser
      ? (nextMessages) => {
          api
            .put(`/piles/${pileId}/consultation`, {
              consultation_messages: nextMessages,
            })
            .catch(() => {
              // Keep reading usable if background sync fails
            });
        }
      : undefined;

  const primaryLabel = isReversed
    ? t(locale, "decks.reversedShadowMeaning")
    : t(locale, "panel.uprightMeaning");
  const primaryKeywordsLabel = isReversed
    ? t(locale, "panel.reversedKeywords")
    : t(locale, "panel.uprightKeywords");
  const primaryMeaning = isReversed
    ? localizedActive?.reversedMeaning || t(locale, "panel.noReversedRecorded")
    : localizedActive?.uprightMeaning || t(locale, "panel.noUprightRecorded");
  const primaryKeywords = formatKeywords(
    isReversed
      ? localizedActive?.reversedKeywords
      : localizedActive?.uprightKeywords,
    t(locale, "panel.noneRecorded"),
  );

  const secondaryKeywordsLabel = isReversed
    ? t(locale, "panel.uprightKeywords")
    : t(locale, "decks.shadowReversedKeywords");
  const secondaryMeaning = isReversed
    ? localizedActive?.uprightMeaning || t(locale, "panel.noUprightRecorded")
    : localizedActive?.reversedMeaning || t(locale, "panel.noReversedRecorded");
  const secondaryKeywords = formatKeywords(
    isReversed
      ? localizedActive?.uprightKeywords
      : localizedActive?.reversedKeywords,
    t(locale, "panel.noneRecorded"),
  );

  const selectCardAt = (nextIdx) => {
    setSelectedIndex(nextIdx);
    setSecondaryExpanded(false);
  };

  const handleAskAboutCard = () => {
    const orientationText = isReversed
      ? t(locale, "panel.reversed")
      : t(locale, "panel.upright");
    const text =
      locale === "zh-TW"
        ? `請解讀「${cardName}」（${orientationText}）在第 ${romanPosition} 位的意義。`
        : locale === "vi"
          ? `Lá ${cardName} (${orientationText}) ở vị trí ${romanPosition} có ý nghĩa gì trong trải bài này?`
          : `What does ${cardName} (${orientationText}) in Position ${romanPosition} mean within this spread?`;
    setMobileTab("chat");
    chatPanelRef.current?.askCardQuestion(text);
  };

  const wrapperClasses =
    layoutMode === "modal"
      ? "flex flex-col flex-1 min-h-0 overflow-hidden bg-canvas"
      : "flex flex-col lg:h-[calc(100dvh-7.5rem)] w-full bg-canvas overflow-hidden";

  return (
    <div className={wrapperClasses}>
      {/* Mobile Tab Switcher (< 1024px) */}
      <div
        role="tablist"
        aria-label="Reading studio view"
        className="flex lg:hidden border-b border-ink/10 bg-panel px-4 gap-6 shrink-0"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === "chat"}
          onClick={() => setMobileTab("chat")}
          className={`py-2.5 text-xs border-b-2 transition-colors ${
            mobileTab === "chat"
              ? "border-ink font-semibold text-ink"
              : "border-transparent text-umber hover:text-ink"
          }`}
        >
          {t(locale, "piles.aiReadingTab")}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === "cards"}
          onClick={() => setMobileTab("cards")}
          className={`py-2.5 text-xs border-b-2 transition-colors ${
            mobileTab === "cards"
              ? "border-ink font-semibold text-ink"
              : "border-transparent text-umber hover:text-ink"
          }`}
        >
          {t(locale, "piles.cardsTab", { count: cards.length })}
        </button>
      </div>

      {/* Main Flush 2-Pane Split Grid */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* LEFT PANE: Card Selector Strip + Unboxed Hairline Card Inspector */}
        <div
          className={`${
            mobileTab === "cards" ? "flex" : "hidden lg:flex"
          } lg:col-span-5 flex-col min-h-0 border-b lg:border-b-0 lg:border-r border-ink/10 bg-canvas`}
        >
          <div className="border-b border-ink/10 px-4 sm:px-6 py-3 shrink-0">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <span className="font-mono text-[11px] text-umber tabular-nums">
                {t(locale, "piles.cardOf", {
                  current: safeIndex + 1,
                  total: cards.length,
                })}
              </span>
              {cards.length > 1 && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Previous card"
                    disabled={safeIndex === 0}
                    onClick={() => selectCardAt(Math.max(0, safeIndex - 1))}
                    className="p-1 text-umber hover:text-ink disabled:opacity-30 transition-colors"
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
                    className="p-1 text-umber hover:text-ink disabled:opacity-30 transition-colors"
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>
              )}
            </div>

            <div
              role="listbox"
              aria-label="Drawn spread cards"
              className="flex gap-3 overflow-x-auto no-scrollbar pb-1"
            >
              {cards.map((c, idx) => {
                const name =
                  getLocalizedCard(c, locale)?.cardName ||
                  c.card_name ||
                  c.name ||
                  `Card ${idx + 1}`;
                const rev = Boolean(c.isReversed ?? c.reversed_card);
                const slotIsClarifier = Boolean(
                  c.is_clarifier ?? c.isClarifier,
                );
                const slotLabel = c.slot_label || c.slotLabel || null;
                const selected = idx === safeIndex;
                const roman = toRomanNumeral(idx + 1);

                return (
                  <button
                    key={c.pile_content_id || c.card_id || c.id || idx}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => selectCardAt(idx)}
                    className={`flex items-center gap-2 border-b-2 pb-2 pr-2 text-left shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink ${
                      selected
                        ? "border-ink text-ink"
                        : "border-transparent text-umber hover:text-ink"
                    }`}
                  >
                    <span className="relative h-9 w-6 shrink-0 overflow-hidden border border-ink/15 bg-stone flex items-center justify-center">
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
                        <span className="font-mono text-[9px] text-umber">
                          {slotIsClarifier ? `+${roman}` : roman}
                        </span>
                      )}
                    </span>

                    <div className="min-w-0 max-w-[9.5rem]">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[10px]">
                          {slotIsClarifier ? `+${roman}` : roman}
                        </span>
                        {rev && (
                          <span className="font-mono text-[9px] uppercase text-carmine">
                            {t(locale, "panel.revShort")}
                          </span>
                        )}
                      </div>
                      <p className="font-sans text-xs font-medium truncate">
                        {name}
                      </p>
                      {slotIsClarifier && (
                        <p className="font-mono text-[10px] text-bronze truncate">
                          {slotLabel
                            ? `· ${slotLabel}`
                            : `· ${t(locale, "panel.clarifierDefault")}`}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 sm:px-6 py-6 divide-y divide-ink/10">
            <div className="flex flex-col sm:flex-row gap-5 items-center sm:items-start pb-6">
              <div className="relative w-32 sm:w-36 aspect-[3/5] shrink-0 border border-ink/15 bg-surface p-1.5 shadow-cast">
                <div
                  className={`h-full w-full overflow-hidden ${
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
                    <div className="flex h-full w-full flex-col items-center justify-center bg-stone p-3 text-center">
                      <span className="font-serif text-xl text-ink">
                        {romanPosition}
                      </span>
                      <span className="mt-1 font-sans text-xs text-umber">
                        {cardName}
                      </span>
                    </div>
                  )}
                </div>

                {isReversed && (
                  <span className="absolute top-2.5 right-2.5 z-10 bg-danger-bg px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-white">
                    {t(locale, "panel.reversed")}
                  </span>
                )}
              </div>

              <div className="flex-1 min-w-0 w-full space-y-2 text-center sm:text-left">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <span className="font-mono text-[11px] text-umber tabular-nums">
                    {t(locale, "piles.positionLabel", {
                      pos: activeIsClarifier ? `+${romanPosition}` : romanPosition,
                      slot: safeIndex + 1,
                    })}
                  </span>
                  {activeIsClarifier && (
                    <span className="font-mono text-[11px] text-bronze">
                      {t(locale, "panel.clarifierDefault")}
                      {activeSlotLabel ? ` · ${activeSlotLabel}` : ""}
                    </span>
                  )}
                </div>
                <h3 className="font-serif text-2xl sm:text-3xl font-normal text-ink">
                  {cardName}
                </h3>
                <p className="font-sans text-xs text-umber">
                  {[
                    activeCard.card_suit,
                    localizedActive?.elementZodiac ||
                      t(locale, "decks.classicCorrespondence"),
                  ]
                    .filter(Boolean)
                    .join(" · ")}{" "}
                  ·{" "}
                  <span
                    className={
                      isReversed
                        ? "font-medium text-carmine"
                        : "font-medium text-bronze"
                    }
                  >
                    {isReversed
                      ? t(locale, "panel.reversed")
                      : t(locale, "panel.upright")}
                  </span>
                </p>
                <p className="pt-2 font-sans text-xs text-umber leading-relaxed">
                  <span className="font-medium text-ink">
                    {primaryKeywordsLabel}:{" "}
                  </span>
                  {primaryKeywords}
                </p>
              </div>
            </div>

            <div className="py-5 space-y-2">
              <h4
                className={`font-mono text-[11px] uppercase tracking-[0.12em] ${
                  isReversed ? "text-carmine" : "text-bronze"
                }`}
              >
                {primaryLabel}
              </h4>
              <p className="font-sans text-[14px] leading-[1.7] text-prose">
                {primaryMeaning}
              </p>
            </div>

            <div className="py-4 space-y-3">
              <button
                type="button"
                aria-expanded={secondaryExpanded}
                onClick={() => setSecondaryExpanded((prev) => !prev)}
                className="w-full flex items-center justify-between text-xs font-medium text-umber hover:text-ink transition-colors"
              >
                <span>
                  {secondaryExpanded
                    ? isReversed
                      ? t(locale, "panel.hideUpright")
                      : t(locale, "panel.hideReversed")
                    : isReversed
                      ? t(locale, "panel.showUpright")
                      : t(locale, "panel.showReversed")}
                </span>
                {secondaryExpanded ? (
                  <ChevronUp size={14} />
                ) : (
                  <ChevronDown size={14} />
                )}
              </button>

              {secondaryExpanded && (
                <div className="space-y-2 pt-1">
                  <p className="font-sans text-xs text-umber">
                    <span className="font-medium text-ink">
                      {secondaryKeywordsLabel}:{" "}
                    </span>
                    {secondaryKeywords}
                  </p>
                  <p className="font-sans text-[13.5px] leading-[1.68] text-umber">
                    {secondaryMeaning}
                  </p>
                </div>
              )}
            </div>

            <div className="pt-5">
              <button
                type="button"
                onClick={handleAskAboutCard}
                className="w-full border border-ink/20 bg-surface hover:bg-ink hover:text-canvas px-4 py-2.5 font-sans text-xs font-medium text-ink transition-colors"
              >
                {t(locale, "panel.askAiAbout", { name: cardName })}
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT PANE: Full-Height Archive Chatbox */}
        <div
          className={`${
            mobileTab === "chat" ? "flex" : "hidden lg:flex"
          } lg:col-span-7 flex-col min-h-[420px] lg:min-h-0 overflow-hidden bg-panel`}
        >
          <SpreadSynthesisPanel
            key={`${pileId || "modal"}-${Array.isArray(initialMessages) ? "hydrated" : "live"}`}
            ref={chatPanelRef}
            pileId={pileId}
            cards={cards}
            isOwnedByUser={isOwnedByUser}
            clarifierRound={clarifierCount > 0 ? 1 : 0}
            initialMessages={initialMessages}
            onMessagesPersist={handlePersistConsultation}
            fullHeight
          />
        </div>
      </div>
    </div>
  );
}
