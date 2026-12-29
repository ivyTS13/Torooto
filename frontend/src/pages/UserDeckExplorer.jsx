import React, { useState, useMemo, useEffect, useCallback } from "react";
import { motion as Motion, AnimatePresence } from "framer-motion";
import { X, Loader2 } from "lucide-react";
import useDrawerStore from "../stores/pileStore";
import useLocaleStore from "../stores/localeStore";
import { getLocalizedCard, t } from "../i18n/translations";
import PageLayout from "../components/User/UserLayout";
import { toRomanNumeral } from "../utils/romanNumerals";

const RITUAL_EASE = [0.22, 1, 0.36, 1];

const SUIT_LABEL_KEYS = {
  "Major Arcana": "decks.majorArcana",
  Cup: "decks.cups",
  Cups: "decks.cups",
  Wand: "decks.wands",
  Wands: "decks.wands",
  Sword: "decks.swords",
  Swords: "decks.swords",
  Pentacle: "decks.pentacles",
  Pentacles: "decks.pentacles",
  Unknown: "decks.unclassified",
};

const SUIT_CANONICAL = {
  "Major Arcana": "Major Arcana",
  Cup: "Cups",
  Cups: "Cups",
  Wand: "Wands",
  Wands: "Wands",
  Sword: "Swords",
  Swords: "Swords",
  Pentacle: "Pentacles",
  Pentacles: "Pentacles",
  Unknown: "Unclassified",
};

const formatSuitHeading = (suit) => SUIT_CANONICAL[suit] || suit;

const UserDeckExplorer = () => {
  const locale = useLocaleStore((state) => state.locale);
  const fullDeck = useDrawerStore((state) => state.fullDeck);
  const fetchFullDeck = useDrawerStore((state) => state.fetchFullDeck);
  const isFetchingDeck = useDrawerStore((state) => state.isFetchingDeck);
  const error = useDrawerStore((state) => state.error);
  const [selectedCard, setSelectedCard] = useState(null);
  const [activeSuit, setActiveSuit] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");

  const translateSuit = useCallback(
    (canonicalSuit) => {
      if (canonicalSuit === "All") return t(locale, "decks.all");
      const key = SUIT_LABEL_KEYS[canonicalSuit];
      return key ? t(locale, key) : canonicalSuit;
    },
    [locale],
  );

  useEffect(() => {
    if (fullDeck.length === 0) {
      fetchFullDeck();
    }
  }, [fullDeck.length, fetchFullDeck]);

  useEffect(() => {
    if (!selectedCard) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") setSelectedCard(null);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = "unset";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [selectedCard]);

  const suitTabs = useMemo(() => {
    const present = new Set();
    fullDeck.forEach((card) => {
      present.add(formatSuitHeading(card.card_suit || "Unknown"));
    });
    const order = ["Major Arcana", "Cups", "Wands", "Swords", "Pentacles"];
    const ordered = order.filter((label) => present.has(label));
    present.forEach((label) => {
      if (!ordered.includes(label)) ordered.push(label);
    });
    return ["All", ...ordered];
  }, [fullDeck]);

  const cardsBySuit = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const groups = {};
    fullDeck.forEach((card) => {
      const suitLabel = formatSuitHeading(card.card_suit || "Unknown");
      const localized = getLocalizedCard(card, locale);
      if (activeSuit !== "All" && suitLabel !== activeSuit) return;
      if (
        q &&
        !(card.card_name || "").toLowerCase().includes(q) &&
        !(localized?.cardName || "").toLowerCase().includes(q) &&
        !suitLabel.toLowerCase().includes(q) &&
        !translateSuit(suitLabel).toLowerCase().includes(q)
      ) {
        return;
      }
      if (!groups[suitLabel]) groups[suitLabel] = [];
      groups[suitLabel].push(card);
    });

    Object.keys(groups).forEach((suit) => {
      groups[suit].sort(
        (a, b) => (a.card_position ?? 0) - (b.card_position ?? 0),
      );
    });

    const suitOrder = ["Major Arcana", "Cups", "Wands", "Swords", "Pentacles", "Unclassified"];
    const sortedGroups = {};
    suitOrder.forEach((suit) => {
      if (groups[suit]) sortedGroups[suit] = groups[suit];
    });
    Object.keys(groups).forEach((suit) => {
      if (!sortedGroups[suit]) sortedGroups[suit] = groups[suit];
    });
    return sortedGroups;
  }, [fullDeck, activeSuit, searchQuery, locale, translateSuit]);

  if (isFetchingDeck) {
    return (
      <PageLayout currentPath="/tarot">
        <div className="flex items-center justify-center min-h-[60dvh] flex-col gap-3 font-sans">
          <Loader2 className="animate-spin text-ink" size={22} strokeWidth={1.7} />
          <span className="text-xs text-umber">
            {t(locale, "decks.loadingCatalog")}
          </span>
        </div>
      </PageLayout>
    );
  }

  if (error) {
    return (
      <PageLayout currentPath="/tarot">
        <div className="w-full font-sans text-ink">
          <header className="border-b border-ink/10 px-4 sm:px-6 lg:px-8 pt-6 pb-4">
            <h1 className="font-serif text-3xl sm:text-4xl font-normal tracking-[-0.015em] text-ink">
              {t(locale, "decks.title")}
            </h1>
            <p className="text-sm text-umber mt-1">
              {t(locale, "decks.subtitle")}
            </p>
          </header>
          <div className="flex flex-col items-center justify-center px-6 py-20 text-center">
            <p role="alert" className="text-sm text-carmine mb-4">
              {error}
            </p>
            <button
              type="button"
              onClick={fetchFullDeck}
              className="border border-ink/20 bg-surface hover:bg-ink hover:text-canvas px-5 py-2 text-xs font-medium text-ink transition-colors"
            >
              {t(locale, "decks.retry")}
            </button>
          </div>
        </div>
      </PageLayout>
    );
  }

  const totalShown = Object.values(cardsBySuit).reduce(
    (sum, list) => sum + list.length,
    0,
  );
  const localizedSelected = selectedCard
    ? getLocalizedCard(selectedCard, locale)
    : null;

  return (
    <PageLayout currentPath="/tarot">
      <div className="w-full font-sans text-ink">
        {/* Flush Header & Inline Filter Strip */}
        <header className="border-b border-ink/10 px-4 sm:px-6 lg:px-8 pt-6 pb-4 flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h1 className="font-serif text-3xl sm:text-4xl font-normal tracking-[-0.015em] text-ink">
                {t(locale, "decks.title")}
              </h1>
              <p className="text-sm text-umber mt-1">
                {t(locale, "decks.subtitle")}
              </p>
            </div>
            <span className="font-mono text-xs text-umber tabular-nums">
              {t(locale, "decks.shownOf", {
                shown: totalShown,
                total: fullDeck.length,
              })}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div
              role="group"
              aria-label="Filter cards by suit"
              className="flex flex-nowrap overflow-x-auto no-scrollbar items-center gap-x-3.5 sm:gap-x-5 pb-1 -mb-1"
            >
              {suitTabs.map((suit) => {
                const active = activeSuit === suit;
                return (
                  <button
                    key={suit}
                    type="button"
                    onClick={() => setActiveSuit(suit)}
                    className={`relative shrink-0 whitespace-nowrap pb-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink ${
                      active
                        ? "font-semibold text-ink"
                        : "text-umber hover:text-ink"
                    }`}
                  >
                    {translateSuit(suit)}
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-0 h-[1.5px] bg-ink"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t(locale, "decks.searchPlaceholder")}
              aria-label={t(locale, "decks.searchPlaceholder")}
              className="w-full sm:w-56 border-b border-ink/20 bg-transparent py-1.5 text-base md:text-sm text-ink placeholder:text-muted focus:border-ink focus:outline-none"
            />
          </div>
        </header>

        {/* Full-Bleed Gallery Grid */}
        <div className="px-4 sm:px-6 lg:px-8 py-8 space-y-12">
          {Object.keys(cardsBySuit).length === 0 ? (
            <p className="py-12 text-sm text-umber">
              {t(locale, "decks.noMatch")}
            </p>
          ) : (
            Object.entries(cardsBySuit).map(([suit, suitCards]) => (
              <section key={suit}>
                <div className="flex items-baseline justify-between gap-4 mb-5 pb-2 border-b border-ink/10">
                  <h2 className="font-serif text-2xl font-normal text-ink">
                    {translateSuit(suit)}
                  </h2>
                  <span className="font-mono text-xs text-umber tabular-nums">
                    {suitCards.length}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7 xl:grid-cols-8 2xl:grid-cols-9 gap-x-4 gap-y-6">
                  {suitCards.map((card) => (
                    <CardThumbnail
                      key={card.card_id}
                      card={card}
                      locale={locale}
                      onClick={() => setSelectedCard(card)}
                    />
                  ))}
                </div>
              </section>
            ))
          )}
        </div>
      </div>

      {/* Unboxed Gallery Detail Modal */}
      <AnimatePresence>
        {selectedCard && (
          <Motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: RITUAL_EASE }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 bg-black/45 dark:bg-black/70 backdrop-blur-xs overscroll-contain font-sans"
            onClick={() => setSelectedCard(null)}
          >
            <Motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="explorer-card-title"
              initial={{ scale: 0.98, opacity: 0, y: 8 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.98, opacity: 0, y: 6 }}
              transition={{ duration: 0.22, ease: RITUAL_EASE }}
              style={{ overscrollBehavior: "contain" }}
              className="relative max-w-4xl w-full max-h-[90dvh] border border-ink/15 bg-canvas shadow-2xl overflow-hidden flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-6 py-3.5 border-b border-ink/10 shrink-0">
                <span className="font-mono text-xs text-umber tabular-nums">
                  {toRomanNumeral(selectedCard.card_position ?? 0)} ·{" "}
                  {translateSuit(formatSuitHeading(selectedCard.card_suit || "Unknown"))}
                </span>
                <button
                  type="button"
                  aria-label={t(locale, "decks.closeCardDetails")}
                  onClick={() => setSelectedCard(null)}
                  className="p-1 text-umber hover:text-ink transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto overscroll-contain p-6 sm:p-8">
                <div className="flex flex-col md:flex-row gap-8 items-center md:items-start">
                  <div className="w-44 sm:w-56 md:w-64 aspect-[3/5] shrink-0 border border-ink/15 bg-surface p-1.5 shadow-cast">
                    {selectedCard.image_url ? (
                      <img
                        src={selectedCard.image_url}
                        alt={localizedSelected?.cardName || selectedCard.card_name}
                        width={360}
                        height={600}
                        decoding="async"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center bg-stone p-4 text-center">
                        <span className="font-serif text-3xl text-ink">
                          {toRomanNumeral(selectedCard.card_position ?? 0)}
                        </span>
                        <span className="mt-2 text-xs text-umber">
                          {translateSuit(formatSuitHeading(selectedCard.card_suit || "Unknown"))}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 w-full divide-y divide-ink/10">
                    <div className="pb-5">
                      <h2
                        id="explorer-card-title"
                        className="font-serif text-3xl sm:text-4xl font-normal text-ink"
                      >
                        {localizedSelected?.cardName || selectedCard.card_name}
                      </h2>
                      <p className="mt-1.5 text-xs text-umber">
                        {[
                          translateSuit(formatSuitHeading(selectedCard.card_suit || "Unknown")),
                          localizedSelected?.elementZodiac ||
                            t(locale, "decks.classicCorrespondence"),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>

                    <div className="py-5 space-y-2">
                      <h3 className="font-mono text-[11px] uppercase tracking-[0.12em] text-bronze">
                        {t(locale, "panel.uprightMeaning")}
                      </h3>
                      <p className="text-xs font-medium text-umber">
                        {localizedSelected?.uprightKeywords ||
                          t(locale, "decks.noneRecorded")}
                      </p>
                      <p className="text-[14px] text-prose leading-[1.7] max-w-[60ch]">
                        {localizedSelected?.uprightMeaning ||
                          t(locale, "decks.noUprightRecorded")}
                      </p>
                    </div>

                    <div className="pt-5 space-y-2">
                      <h3 className="font-mono text-[11px] uppercase tracking-[0.12em] text-carmine">
                        {t(locale, "decks.reversedShadowMeaning")}
                      </h3>
                      <p className="text-xs font-medium text-umber">
                        {localizedSelected?.reversedKeywords ||
                          t(locale, "decks.noneRecorded")}
                      </p>
                      <p className="text-[14px] text-prose leading-[1.7] max-w-[60ch]">
                        {localizedSelected?.reversedMeaning ||
                          t(locale, "decks.noReversedRecorded")}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </Motion.div>
          </Motion.div>
        )}
      </AnimatePresence>
    </PageLayout>
  );
};

const CardThumbnail = ({ card, locale, onClick }) => {
  const displayName = getLocalizedCard(card, locale)?.cardName || card.card_name;
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex flex-col text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
    >
      <span className="block relative w-full aspect-[3/5] overflow-hidden border border-ink/12 bg-stone transition-transform duration-200 group-hover:-translate-y-1 group-hover:border-ink/45">
        {card.image_url ? (
          <img
            src={card.image_url}
            alt={displayName}
            width={300}
            height={500}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover"
          />
        ) : (
          <span className="flex h-full w-full items-center justify-center font-serif text-lg text-umber">
            {toRomanNumeral(card.card_position ?? 0)}
          </span>
        )}
      </span>
      <span className="mt-2 flex items-baseline justify-between gap-2 w-full">
        <span className="font-mono text-[10px] text-umber shrink-0 tabular-nums">
          {toRomanNumeral(card.card_position ?? 0)}
        </span>
        <span className="font-sans text-xs font-medium text-ink truncate group-hover:text-bronze transition-colors">
          {displayName}
        </span>
      </span>
    </button>
  );
};

export default UserDeckExplorer;
