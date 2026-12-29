import React, { useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Plus, X } from "lucide-react";
import { toRomanNumeral } from "../../utils/romanNumerals";
import SpreadSynthesisPanel from "../rag/SpreadSynthesisPanel";
import useAuthStore from "../../stores/authStore";
import useLocaleStore from "../../stores/localeStore";
import useRagConsultationStore from "../../stores/ragConsultationStore";
import { getLocalizedCard, t } from "../../i18n/translations";
import { RagQuotaBadge } from "../rag/RagTraceAndOutput";

function formatKeywords(keywords, fallback = "None recorded") {
  if (!keywords) return fallback;
  if (Array.isArray(keywords)) return keywords.join(", ");
  return String(keywords);
}

export default function DockedReadingPanel({
  drawnCards = [],
  slotMeta = [],
  flippedCards = {},
  clarifierRoundsUsed = 0,
  onRevealCard,
  onRevealAll,
  onAddClarifier,
  onRequestClarifiers = undefined,
  onMessagesPersist = undefined,
  canAddClarifier = false,
  isPickingManual = false,
  onClose = undefined,
}) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [notesExpanded, setNotesExpanded] = useState(false);
  const [secondaryExpanded, setSecondaryExpanded] = useState(false);
  const chatPanelRef = useRef(null);

  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  const locale = useLocaleStore((s) => s.locale);
  const isAuthenticated = Boolean(user && token);
  const quota = useRagConsultationStore((s) => s.quota);
  const cooldownSecondsLeft = useRagConsultationStore(
    (s) => s.cooldownSecondsLeft,
  );

  const validCards = useMemo(
    () =>
      drawnCards
        .map((card, idx) =>
          card
            ? {
                ...card,
                position: idx,
              }
            : null,
        )
        .filter(Boolean),
    [drawnCards],
  );

  const unrevealedCount = useMemo(
    () => validCards.filter((card) => !flippedCards[card.card_id]).length,
    [validCards, flippedCards],
  );

  const safeIndex =
    drawnCards.length > 0 ? Math.min(selectedIndex, drawnCards.length - 1) : 0;
  const activeCard = drawnCards[safeIndex] ?? null;
  const activeMeta = slotMeta?.[safeIndex];
  const isClarifier = Boolean(activeCard?.isClarifier || activeMeta?.isClarifier);
  const clarifierLabel =
    activeCard?.slotLabel || activeMeta?.slotLabel || "Clarifier";
  const romanPosition = toRomanNumeral(safeIndex + 1);

  const isRevealed = Boolean(
    activeCard?.card_id && flippedCards[activeCard.card_id],
  );
  const localizedActive = activeCard ? getLocalizedCard(activeCard, locale) : null;
  const cardName =
    localizedActive?.cardName || activeCard?.card_name || activeCard?.name || "Untitled Card";
  const isReversed = Boolean(
    activeCard?.isReversed ?? activeCard?.reversed_card,
  );

  const primaryLabel = isReversed
    ? t(locale, "panel.reversedMeaning")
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

  const secondaryMeaning = isReversed
    ? localizedActive?.uprightMeaning || t(locale, "panel.noUprightRecorded")
    : localizedActive?.reversedMeaning || t(locale, "panel.noReversedRecorded");

  const handleSelectSlot = (index) => {
    setSelectedIndex(index);
    setSecondaryExpanded(false);
    setNotesExpanded(true);
  };

  const handleAskAboutCard = () => {
    if (!activeCard) return;
    if (!isRevealed) {
      onRevealCard?.(activeCard.card_id);
    }
    const orientationText = isReversed
      ? t(locale, "panel.reversed")
      : t(locale, "panel.upright");
    const prompt =
      locale === "zh-TW"
        ? `請解讀「${cardName}」（${orientationText}）在第 ${romanPosition} 位的意義。`
        : locale === "vi"
          ? `Lá ${cardName} (${orientationText}) ở vị trí ${romanPosition} có ý nghĩa gì trong trải bài này?`
          : `What does ${cardName} (${orientationText}) in Position ${romanPosition} mean within this spread?`;
    chatPanelRef.current?.askCardQuestion(prompt);
  };

  return (
    <aside
      aria-label="Reading and AI companion panel"
      className="flex flex-col h-full min-h-0 bg-panel overflow-hidden"
    >
      {/* Single Unified Companion Header */}
      <header className="flex items-center justify-between gap-2 border-b border-ink/10 px-5 py-2.5 shrink-0">
        <div className="min-w-0 flex items-baseline gap-3">
          <h2 className="font-serif text-lg font-medium text-ink truncate">
            {t(locale, "panel.readingTitle")}
          </h2>
          <RagQuotaBadge
            quota={quota}
            cooldownSecondsLeft={cooldownSecondsLeft}
            isAuthenticated={isAuthenticated}
          />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {unrevealedCount > 0 && validCards.length > 0 && (
            <button
              type="button"
              onClick={onRevealAll}
              className="border border-ink/18 bg-surface hover:bg-stone px-2.5 py-1 text-[11px] font-medium text-ink transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
            >
              {t(locale, "workspace.revealAll")}
            </button>
          )}
          {onClose && (
            <button
              type="button"
              aria-label="Collapse reading panel"
              onClick={onClose}
              className="hidden lg:inline-flex p-1 text-umber hover:text-ink transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
            >
              <X size={16} />
            </button>
          )}
        </div>
      </header>

      {/* Compact Flat Slot Strip & Unboxed Hairline Card Notes */}
      <div className="border-b border-ink/10 px-4 py-2.5 shrink-0 space-y-2">
        <div className="flex items-center gap-2">
          <div
            role="listbox"
            aria-label="Drawn spread slots"
            className="flex flex-1 min-w-0 items-center gap-0.5 overflow-x-auto no-scrollbar pb-0.5"
          >
            {drawnCards.map((card, idx) => {
              const roman = toRomanNumeral(idx + 1);
              const metaItem = slotMeta?.[idx];
              const slotIsClarifier = Boolean(
                card?.isClarifier || metaItem?.isClarifier,
              );
              const cardRevealed = Boolean(
                card?.card_id && flippedCards[card.card_id],
              );
              const isSelected = idx === safeIndex;
              const slotLabel = !card
                ? t(locale, "panel.pick")
                : cardRevealed
                  ? getLocalizedCard(card, locale)?.cardName || card.card_name || card.name
                  : t(locale, "panel.hidden");

              return (
                <button
                  key={card?.card_id ?? `empty-${idx}`}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  title={cardRevealed && card ? `${roman} · ${slotLabel}` : undefined}
                  onClick={() => handleSelectSlot(idx)}
                  className={`inline-flex items-center gap-1 border-b-2 px-1.5 py-1 text-left transition-colors ${
                    drawnCards.length <= 3 ? "min-w-0 flex-1" : "shrink-0"
                  } focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink ${
                    isSelected
                      ? "border-ink text-ink font-medium"
                      : "border-transparent text-umber hover:text-ink"
                  }`}
                >
                  <span className="font-mono text-[10px] tabular-nums shrink-0">
                    {slotIsClarifier ? `+${roman}` : roman}
                  </span>
                  <span
                    className={`font-sans text-[11px] truncate ${
                      drawnCards.length <= 3
                        ? "min-w-0 flex-1"
                        : "max-w-[5.25rem] xl:max-w-[6.25rem]"
                    }`}
                  >
                    {slotLabel}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => onAddClarifier?.()}
            disabled={!canAddClarifier}
            title={
              isPickingManual
                ? t(locale, "workspace.finishManualFirst")
                : canAddClarifier
                  ? t(locale, "workspace.addClarifierTooltip")
                  : t(locale, "workspace.allDrawnTooltip")
            }
            className="hidden lg:inline-flex items-center gap-1 border border-ink/18 bg-surface hover:bg-stone px-2 py-1 font-sans text-[11px] font-medium text-ink shrink-0 transition-colors disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
          >
            <Plus size={12} />
            <span>{t(locale, "workspace.clarifier")}</span>
          </button>
        </div>

        {/* Notes Toggle Row */}
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="font-sans text-umber truncate">
            {!activeCard
              ? t(locale, "panel.awaitingPick", { roman: romanPosition })
              : isRevealed
                ? `${romanPosition} · ${cardName}${isReversed ? ` (${t(locale, "panel.reversed")})` : ""}${isClarifier ? ` · ${clarifierLabel}` : ""}`
                : `${romanPosition} · ${t(locale, "panel.faceDown")}`}
          </span>

          <button
            type="button"
            onClick={() => setNotesExpanded((prev) => !prev)}
            aria-expanded={notesExpanded}
            className="inline-flex items-center gap-1 font-sans text-[11px] font-medium text-ink hover:text-bronze shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
          >
            <span>
              {notesExpanded
                ? t(locale, "panel.hideNotes")
                : t(locale, "panel.cardNotes")}
            </span>
            {notesExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
        </div>

        {/* Unboxed Hairline Card Notes */}
        {notesExpanded && (
          <div className="border-t border-ink/10 pt-2.5 space-y-2 text-xs">
            {!activeCard ? (
              <p className="font-sans text-umber leading-relaxed">
                {t(locale, "panel.pickInstruction", { roman: romanPosition })}
              </p>
            ) : !isRevealed ? (
              <div className="flex items-center justify-between gap-3">
                <p className="font-sans text-umber">
                  {t(locale, "panel.faceDownNote")}
                </p>
                <button
                  type="button"
                  onClick={() => onRevealCard?.(activeCard.card_id)}
                  className="bg-ink hover:bg-ink-hover px-3 py-1 font-sans text-[11px] font-medium text-canvas shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
                >
                  {t(locale, "panel.revealCard")}
                </button>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <p className="font-serif text-lg font-medium text-ink">
                      {cardName}
                    </p>
                    <p
                      className={`font-mono text-[10px] uppercase tracking-wider mt-0.5 ${
                        isReversed ? "text-carmine" : "text-bronze"
                      }`}
                    >
                      {primaryLabel}
                      {isClarifier ? ` · + ${clarifierLabel}` : ""}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleAskAboutCard}
                    className="border border-ink/18 bg-surface hover:bg-stone px-2.5 py-1 font-sans text-[11px] font-medium text-ink transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
                  >
                    {t(locale, "panel.askAi")}
                  </button>
                </div>

                <p className="font-sans text-[11px] text-umber">
                  <span className="font-medium text-ink">
                    {primaryKeywordsLabel}:{" "}
                  </span>
                  {primaryKeywords}
                </p>

                <p className="font-sans text-xs text-prose leading-relaxed">
                  {primaryMeaning}
                </p>

                <div className="border-t border-ink/08 pt-2">
                  <button
                    type="button"
                    onClick={() => setSecondaryExpanded((prev) => !prev)}
                    className="font-sans text-[11px] text-umber hover:text-ink transition-colors"
                  >
                    {secondaryExpanded
                      ? isReversed
                        ? t(locale, "panel.hideUpright")
                        : t(locale, "panel.hideReversed")
                      : isReversed
                        ? t(locale, "panel.showUpright")
                        : t(locale, "panel.showReversed")}
                  </button>
                  {secondaryExpanded && (
                    <p className="mt-1.5 font-sans text-xs text-umber leading-relaxed">
                      {secondaryMeaning}
                    </p>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Persistent Streaming Chat (unified header above, no duplicate bar) */}
      <div className="flex-1 min-h-0 flex flex-col">
        <SpreadSynthesisPanel
          ref={chatPanelRef}
          cards={validCards}
          clarifierRound={clarifierRoundsUsed}
          onRequestClarifiers={onRequestClarifiers}
          onMessagesPersist={onMessagesPersist}
          canAddClarifier={canAddClarifier}
          isPickingManual={isPickingManual}
          fullHeight
          hideHeader
        />
      </div>
    </aside>
  );
}
