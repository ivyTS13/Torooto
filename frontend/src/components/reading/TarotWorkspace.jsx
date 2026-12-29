import React, { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Minus, Plus } from "lucide-react";
import { motion as Motion } from "framer-motion";
import CardSlot from "../CardSlot";
import SemicircleDeck from "../SemicircleDeck";
import DockedReadingPanel from "./DockedReadingPanel";
import useDrawerStore from "../../stores/pileStore";
import useLocaleStore from "../../stores/localeStore";
import { t } from "../../i18n/translations";
import { toRomanNumeral } from "../../utils/romanNumerals";

const RITUAL_EASE = [0.22, 1, 0.36, 1];

export default function TarotWorkspace({ embedded = false }) {
  const locale = useLocaleStore((state) => state.locale);
  const fullDeck = useDrawerStore((state) => state.fullDeck);
  const fetchFullDeck = useDrawerStore((state) => state.fetchFullDeck);
  const numCards = useDrawerStore((state) => state.numCards);
  const drawMode = useDrawerStore((state) => state.drawMode);
  const allowReversed = useDrawerStore((state) => state.allowReversed);
  const setSettings = useDrawerStore((state) => state.setSettings);
  const drawnCards = useDrawerStore((state) => state.drawnCards);
  const slotMeta = useDrawerStore((state) => state.slotMeta);
  const flippedCards = useDrawerStore((state) => state.flippedCards);
  const availableCards = useDrawerStore((state) => state.availableCards);
  const clarifierRoundsUsed = useDrawerStore(
    (state) => state.clarifierRoundsUsed,
  );
  const isShuffling = useDrawerStore((state) => state.isShuffling);
  const isSaved = useDrawerStore((state) => state.isSaved);
  const isLoading = useDrawerStore((state) => state.isLoading);
  const isFetchingDeck = useDrawerStore((state) => state.isFetchingDeck);
  const error = useDrawerStore((state) => state.error);
  const cancelDrawSequence = useDrawerStore((state) => state.cancelDrawSequence);
  const startDrawSequence = useDrawerStore((state) => state.startDrawSequence);
  const savePile = useDrawerStore((state) => state.savePile);
  const resetBoard = useDrawerStore((state) => state.resetBoard);
  const toggleFlip = useDrawerStore((state) => state.toggleFlip);
  const revealAllCards = useDrawerStore((state) => state.revealAllCards);
  const appendClarifierCards = useDrawerStore(
    (state) => state.appendClarifierCards,
  );
  const syncSavedPileConsultation = useDrawerStore(
    (state) => state.syncSavedPileConsultation,
  );

  const [isPanelOpen, setIsPanelOpen] = useState(true);
  const [mobileView, setMobileView] = useState("table");
  const resumeChatAfterClarifierPickRef = useRef(false);

  useEffect(() => {
    if (fullDeck.length === 0) fetchFullDeck();
    return () => cancelDrawSequence();
  }, [fullDeck.length, fetchFullDeck, cancelDrawSequence]);

  const hasDrawnCards = drawnCards.length > 0;
  const drawnCount = drawnCards.filter(Boolean).length;
  const isDonePicking =
    hasDrawnCards &&
    drawnCards.every((card) => card !== null && card !== undefined);
  const isPickingManual =
    hasDrawnCards && !isDonePicking && availableCards.length > 0;
  const totalDeckCapacity =
    fullDeck.length > 0
      ? fullDeck.length
      : drawnCards.filter(Boolean).length + availableCards.length;
  const canAddClarifier = isDonePicking && drawnCards.length < totalDeckCapacity;

  const unrevealedCount = useMemo(
    () =>
      drawnCards.filter((card) => card?.card_id && !flippedCards[card.card_id])
        .length,
    [drawnCards, flippedCards],
  );

  const handleRevealCard = (cardId) => {
    if (!cardId || flippedCards[cardId]) return;
    toggleFlip(cardId);
  };

  const handleSelectMobileView = (nextView) => {
    setMobileView(nextView);
    if (typeof window !== "undefined" && typeof window.scrollTo === "function") {
      window.scrollTo(0, 0);
    }
  };

  const handleAddClarifier = () => {
    const result = appendClarifierCards({ count: 1 });
    if (result?.added > 0 && result.cards.length === 0) {
      handleSelectMobileView("table");
    }
  };

  const handleRequestClarifiers = ({ count = 1, slotLabels = [] } = {}) => {
    const wasInMobileChat = mobileView === "chat";
    revealAllCards();
    const result = appendClarifierCards({
      count,
      slotLabels,
      autoReveal: true,
    });
    if (result?.added > 0 && result.cards.length === 0) {
      if (wasInMobileChat) {
        resumeChatAfterClarifierPickRef.current = true;
      }
      handleSelectMobileView("table");
    }
    return result;
  };

  useEffect(() => {
    return useDrawerStore.subscribe((state) => {
      if (state.drawnCards.length === 0) {
        resumeChatAfterClarifierPickRef.current = false;
        return;
      }
      const donePicking = state.drawnCards.every(
        (card) => card !== null && card !== undefined,
      );
      if (donePicking && resumeChatAfterClarifierPickRef.current) {
        resumeChatAfterClarifierPickRef.current = false;
        setMobileView("chat");
        if (
          typeof window !== "undefined" &&
          typeof window.scrollTo === "function"
        ) {
          window.scrollTo(0, 0);
        }
      }
    });
  }, []);

  const effectiveMobileView = isPickingManual ? "table" : mobileView;

  const cardSize = useMemo(() => {
    if (embedded && isPanelOpen && drawnCards.length >= 3) {
      return drawnCards.length <= 5 ? "balanced" : "compact";
    }
    if (drawnCards.length <= 3) return "spacious";
    if (drawnCards.length <= 6) {
      return !isPanelOpen && drawnCards.length <= 4 ? "spacious" : "balanced";
    }
    return "compact";
  }, [drawnCards.length, isPanelOpen, embedded]);

  const studyCount = Math.min(Math.max(numCards || 1, 1), 5);
  const extraStudyCount = Math.max(0, (numCards || 0) - 5);

  if (isFetchingDeck) {
    return (
      <div
        className={`${
          embedded ? "h-full min-h-[50dvh]" : "min-h-[65dvh]"
        } flex flex-col items-center justify-center gap-3 font-sans text-ink`}
      >
        <Loader2 className="w-5 h-5 animate-spin text-ink" strokeWidth={1.7} />
        <span className="text-xs text-umber">
          {t(locale, "workspace.loadingDeck")}
        </span>
      </div>
    );
  }

  return (
    <div
      className={`flex flex-col w-full bg-canvas font-sans text-ink ${
        hasDrawnCards && effectiveMobileView === "chat"
          ? "max-lg:fixed max-lg:inset-x-0 max-lg:top-14 max-lg:bottom-0 max-lg:z-20 overflow-hidden lg:relative lg:inset-auto lg:z-auto lg:flex-none lg:h-[calc(100dvh-3.5rem)]"
          : "relative flex-1 min-h-[calc(100dvh-3.5rem)] lg:flex-none lg:h-[calc(100dvh-3.5rem)] lg:overflow-hidden"
      }`}
    >
      {/* Unified Command Strip & Mobile Tab Switcher */}
      <div
        className={`${
          hasDrawnCards && effectiveMobileView === "chat"
            ? "relative"
            : "sticky top-14 lg:static"
        } z-30 shrink-0 w-full bg-canvas`}
      >
        {/* Slim Inline Top Command Strip (Zero popup box, zero moon phase) */}
        <div className="w-full border-b border-ink/10 bg-canvas px-4 sm:px-6 lg:px-8 min-h-[48px] py-1.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          {/* Inline Card Count Stepper */}
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              aria-label="Decrease card count"
              onClick={() => setSettings({ numCards: Math.max(1, numCards - 1) })}
              className="inline-flex h-8 w-8 items-center justify-center text-umber hover:text-ink hover:bg-ink/[0.05] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
            >
              <Minus size={14} />
            </button>
            <span className="min-w-[4.75rem] text-center font-mono text-xs text-ink tabular-nums">
              {numCards}{" "}
              {numCards === 1
                ? t(locale, "workspace.cardSingular")
                : t(locale, "workspace.cardPlural")}
            </span>
            <button
              type="button"
              aria-label="Increase card count"
              onClick={() => setSettings({ numCards: Math.min(10, numCards + 1) })}
              className="inline-flex h-8 w-8 items-center justify-center text-umber hover:text-ink hover:bg-ink/[0.05] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
            >
              <Plus size={14} />
            </button>
          </div>

          <span aria-hidden="true" className="hidden sm:block h-4 w-px bg-ink/12" />

          {/* Inline Draw Mode Segmented Toggle */}
          <div role="group" aria-label="Draw mode" className="inline-flex items-center gap-1">
            <button
              type="button"
              aria-pressed={drawMode === "auto"}
              onClick={() => setSettings({ drawMode: "auto" })}
              className={`px-2.5 py-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink ${
                drawMode === "auto"
                  ? "bg-ink text-canvas font-medium"
                  : "text-umber hover:text-ink hover:bg-ink/[0.05]"
              }`}
            >
              {t(locale, "workspace.auto")}
            </button>
            <button
              type="button"
              aria-pressed={drawMode === "manual"}
              onClick={() => setSettings({ drawMode: "manual" })}
              className={`px-2.5 py-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink ${
                drawMode === "manual"
                  ? "bg-ink text-canvas font-medium"
                  : "text-umber hover:text-ink hover:bg-ink/[0.05]"
              }`}
            >
              {t(locale, "workspace.manual")}
            </button>
          </div>

          <span aria-hidden="true" className="hidden sm:block h-4 w-px bg-ink/12" />

          {/* Inline Reversals Switch */}
          <button
            type="button"
            role="switch"
            aria-checked={allowReversed}
            aria-label="Toggle reversed cards"
            onClick={() => setSettings({ allowReversed: !allowReversed })}
            className="inline-flex items-center gap-2 py-1 px-2 text-xs text-ink hover:bg-ink/[0.04] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
          >
            <span className="text-umber">
              {t(locale, "workspace.reversals")}
            </span>
            <span
              className={`font-mono text-[11px] font-medium ${
                allowReversed ? "text-ink" : "text-muted"
              }`}
            >
              {allowReversed
                ? t(locale, "workspace.on")
                : t(locale, "workspace.off")}
            </span>
          </button>
        </div>

        {/* Right Inline Actions */}
        <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
          {hasDrawnCards && (
            <button
              type="button"
              onClick={startDrawSequence}
              disabled={isShuffling}
              className="px-3 py-1.5 bg-ink text-canvas hover:bg-ink-hover text-xs font-medium transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
            >
              {t(locale, "workspace.redeal")}
            </button>
          )}

          {hasDrawnCards && drawnCount > 0 && unrevealedCount > 0 && (
            <button
              type="button"
              onClick={revealAllCards}
              className="border border-ink/18 bg-surface hover:bg-stone px-3 py-1.5 text-xs font-medium text-ink transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
            >
              {t(locale, "workspace.revealAll")}
            </button>
          )}

          {canAddClarifier && (
            <button
              type="button"
              onClick={handleAddClarifier}
              className="inline-flex items-center gap-1 border border-ink/18 bg-surface hover:bg-stone px-3 py-1.5 text-xs font-medium text-ink transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
            >
              <Plus size={13} />
              <span>{t(locale, "workspace.clarifier")}</span>
            </button>
          )}

          {isDonePicking && (
            <>
              <button
                type="button"
                onClick={savePile}
                disabled={isSaved || isLoading}
                className={`border px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-55 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink ${
                  isSaved
                    ? "border-ink/15 bg-stone text-umber"
                    : "border-ink/18 bg-surface text-ink hover:bg-stone"
                }`}
              >
                {isLoading
                  ? t(locale, "workspace.saving")
                  : isSaved
                    ? t(locale, "workspace.saved")
                    : t(locale, "workspace.save")}
              </button>
              <button
                type="button"
                onClick={resetBoard}
                disabled={isLoading}
                className="px-2.5 py-1.5 text-xs text-umber hover:text-carmine transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
              >
                {t(locale, "workspace.clear")}
              </button>
            </>
          )}

          {hasDrawnCards && (
            <button
              type="button"
              onClick={() => setIsPanelOpen((prev) => !prev)}
              aria-expanded={isPanelOpen}
              className="hidden lg:inline-flex items-center border-l border-ink/12 pl-3 py-1 text-xs font-medium text-umber hover:text-ink transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
            >
              {isPanelOpen
                ? t(locale, "workspace.hideReading")
                : t(locale, "workspace.reading")}
            </button>
          )}
        </div>
      </div>

      {/* Mobile Tab Switcher (< 1024px) */}
      {hasDrawnCards && (
        <div
          role="tablist"
          aria-label="Reading room view"
          className="flex lg:hidden shrink-0 border-b border-ink/10 bg-panel px-4 sm:px-6 gap-6"
        >
          <button
            type="button"
            role="tab"
            aria-selected={effectiveMobileView === "table"}
            onClick={() => handleSelectMobileView("table")}
            className={`py-2.5 text-xs transition-colors border-b-2 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink ${
              effectiveMobileView === "table"
                ? "border-ink font-semibold text-ink"
                : "border-transparent text-umber hover:text-ink"
            }`}
          >
            {t(locale, "workspace.table")} ({drawnCount}/{drawnCards.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={effectiveMobileView === "chat"}
            disabled={isPickingManual}
            onClick={() => handleSelectMobileView("chat")}
            className={`py-2.5 text-xs transition-colors border-b-2 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink ${
              effectiveMobileView === "chat"
                ? "border-ink font-semibold text-ink"
                : "border-transparent text-umber hover:text-ink"
            }`}
          >
            {t(locale, "workspace.readingAndChat")}
          </button>
        </div>
      )}
      </div>

      {error && (
        <div
          role="alert"
          aria-live="polite"
          className="relative z-30 w-full border-b border-carmine/25 bg-carmine/[0.08] px-4 sm:px-6 lg:px-8 py-2.5 text-xs text-carmine"
        >
          {error}
        </div>
      )}

      {isShuffling && (
        <div
          className={`${
            embedded ? "absolute" : "fixed"
          } inset-0 z-50 flex items-center justify-center bg-canvas/85 backdrop-blur-xs transition-opacity duration-200`}
        >
          <Motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: RITUAL_EASE }}
            className="flex flex-col items-center gap-3"
          >
            <Loader2
              className="h-6 w-6 animate-spin text-ink"
              strokeWidth={1.5}
            />
            <p className="text-sm font-medium text-ink">
              {t(locale, "workspace.shuffling")}
            </p>
          </Motion.div>
        </div>
      )}

      {!hasDrawnCards ? (
        <div className="relative z-10 flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">
          {/* Left Editorial Column */}
          <div className="lg:col-span-7 flex flex-col justify-between px-6 sm:px-10 lg:px-14 xl:px-20 py-10 lg:py-14">
            <p className="font-mono text-xs text-umber tabular-nums">
              {numCards}{" "}
              {numCards === 1
                ? t(locale, "workspace.cardSingular")
                : t(locale, "workspace.cardPlural")}{" "}
              ·{" "}
              {drawMode === "auto"
                ? t(locale, "workspace.autoDeal")
                : t(locale, "workspace.manualDeal")}{" "}
              ·{" "}
              {allowReversed
                ? t(locale, "workspace.reversalsActive")
                : t(locale, "workspace.uprightOnly")}
            </p>

            <Motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: RITUAL_EASE }}
              className="my-12 lg:my-0 max-w-xl"
            >
              <h1 className="font-serif text-4xl sm:text-5xl xl:text-[3.75rem] font-normal tracking-[-0.02em] leading-[1.06] text-ink max-w-[16ch]">
                {t(locale, "workspace.preDrawTitle")}
              </h1>
              <p className="mt-4 font-sans text-sm sm:text-[15px] text-umber leading-relaxed max-w-[46ch]">
                {t(locale, "workspace.preDrawSubtitle")}
              </p>
              <button
                type="button"
                onClick={startDrawSequence}
                disabled={isShuffling}
                className="mt-8 bg-ink hover:bg-ink-hover active:scale-[0.99] px-7 py-3 text-xs font-semibold tracking-[0.03em] text-canvas transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2"
              >
                {t(locale, "workspace.drawCards")}
              </button>
            </Motion.div>

            <div className="border-t border-ink/10 pt-4 font-mono text-[11px] text-umber tabular-nums">
              {t(locale, "workspace.deckIndexed", { count: fullDeck.length })}
            </div>
          </div>

          {/* Right Unboxed Proportion Study */}
          <div className="lg:col-span-5 border-t lg:border-t-0 lg:border-l border-ink/10 bg-stone/55 flex flex-col items-center justify-center p-8 lg:p-12 gap-5">
            <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
              {Array.from({ length: studyCount }).map((_, idx) => (
                <div
                  key={idx}
                  className="aspect-[3/5] w-14 sm:w-16 bg-card-back border border-card-line/20 flex items-center justify-center font-mono text-xs text-card-line/80 shadow-[0_10px_24px_-12px_rgba(0,0,0,0.35)]"
                >
                  {toRomanNumeral(idx + 1)}
                </div>
              ))}
            </div>
            {extraStudyCount > 0 && (
              <p className="font-mono text-[11px] text-umber tabular-nums">
                {t(locale, "workspace.moreSlots", {
                  count: extraStudyCount,
                  unit:
                    extraStudyCount === 1
                      ? t(locale, "workspace.slotSingular")
                      : t(locale, "workspace.slotPlural"),
                })}
              </p>
            )}
          </div>
        </div>
      ) : (
        <div className="relative z-10 flex-1 w-full flex flex-col lg:flex-row min-h-0">
          {/* Left Pane: Full-Bleed Table + Manual Deck Fan */}
          <div
            className={`relative flex-1 min-w-0 flex flex-col items-center overflow-hidden ${
              isPickingManual
                ? "justify-start pt-8 lg:pt-10 pb-56 sm:pb-64 min-h-[520px] lg:min-h-0 lg:overflow-y-auto"
                : "justify-center py-8 lg:py-10 min-h-[420px] lg:min-h-0 lg:overflow-y-auto"
            } ${effectiveMobileView === "chat" ? "hidden lg:flex" : "flex"}`}
          >
            <div
              className={`relative flex flex-col items-center w-full z-10 ${
                embedded ? "px-4 sm:px-6 xl:px-10" : "px-5 sm:px-8 lg:px-12 xl:px-16"
              }`}
            >
              <div className="relative z-10 flex flex-wrap justify-center gap-5 sm:gap-6 lg:gap-8 xl:gap-10 w-full">
                {drawnCards.map((card, index) => (
                  <CardSlot
                    key={card?.card_id ?? `empty-${index}`}
                    index={index}
                    size={cardSize}
                  />
                ))}
              </div>
            </div>

            {!isDonePicking && <SemicircleDeck embedded={true} />}
          </div>

          {/* Right Pane: Unified Minimalist Companion */}
          <div
            className={`flex-col min-h-0 ${
              effectiveMobileView === "chat"
                ? "flex flex-1 h-full"
                : "hidden"
            } ${
              isPanelOpen
                ? embedded
                  ? "lg:flex lg:w-[370px] xl:w-[430px] 2xl:w-[490px] lg:shrink-0 lg:border-l lg:border-ink/10 lg:h-full lg:min-h-0"
                  : "lg:flex lg:w-[430px] xl:w-[490px] 2xl:w-[540px] lg:shrink-0 lg:border-l lg:border-ink/10 lg:h-full lg:min-h-0"
                : "lg:hidden"
            }`}
          >
            <DockedReadingPanel
              drawnCards={drawnCards}
              slotMeta={slotMeta}
              flippedCards={flippedCards}
              clarifierRoundsUsed={clarifierRoundsUsed}
              onRevealCard={handleRevealCard}
              onRevealAll={revealAllCards}
              onAddClarifier={handleAddClarifier}
              onRequestClarifiers={handleRequestClarifiers}
              onMessagesPersist={syncSavedPileConsultation}
              canAddClarifier={canAddClarifier}
              isPickingManual={isPickingManual}
              onClose={() => setIsPanelOpen(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
