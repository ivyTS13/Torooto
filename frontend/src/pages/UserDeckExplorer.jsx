import React, { useState, useMemo, useEffect } from "react";
import { motion as Motion, AnimatePresence } from "framer-motion";
import { X, Loader2 } from "lucide-react";
import useDrawerStore from "../stores/pileStore";
import PageLayout from "../components/User/UserLayout";
import { toRomanNumeral } from "../utils/romanNumerals";

const RITUAL_EASE = [0.22, 1, 0.36, 1];

const SUIT_LABELS = {
  "Major Arcana": "Major Arcana",
  Cup: "Suit of Cups",
  Cups: "Suit of Cups",
  Wand: "Suit of Wands",
  Wands: "Suit of Wands",
  Sword: "Suit of Swords",
  Swords: "Suit of Swords",
  Pentacle: "Suit of Pentacles",
  Pentacles: "Suit of Pentacles",
  Unknown: "Unclassified",
};

const formatSuitHeading = (suit) => SUIT_LABELS[suit] || suit;

const UserDeckExplorer = () => {
  const fullDeck = useDrawerStore((state) => state.fullDeck);
  const fetchFullDeck = useDrawerStore((state) => state.fetchFullDeck);
  const isFetchingDeck = useDrawerStore((state) => state.isFetchingDeck);
  const error = useDrawerStore((state) => state.error);
  const [selectedCard, setSelectedCard] = useState(null);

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

  const cardsBySuit = useMemo(() => {
    const groups = {};
    fullDeck.forEach((card) => {
      const suit = card.card_suit || "Unknown";
      if (!groups[suit]) groups[suit] = [];
      groups[suit].push(card);
    });

    Object.keys(groups).forEach((suit) => {
      groups[suit].sort(
        (a, b) => (a.card_position ?? 0) - (b.card_position ?? 0),
      );
    });

    const suitOrder = [
      "Major Arcana",
      "Cup",
      "Wand",
      "Sword",
      "Pentacle",
      "Unknown",
    ];
    const sortedGroups = {};
    suitOrder.forEach((suit) => {
      if (groups[suit]) sortedGroups[suit] = groups[suit];
    });
    Object.keys(groups).forEach((suit) => {
      if (!sortedGroups[suit]) sortedGroups[suit] = groups[suit];
    });
    return sortedGroups;
  }, [fullDeck]);

  if (isFetchingDeck) {
    return (
      <PageLayout currentPath="/tarot">
        <div className="flex items-center justify-center min-h-[60dvh] flex-col gap-3 font-sans">
          <Loader2 className="animate-spin text-[#C5A059]" size={26} strokeWidth={1.7} />
          <span className="text-xs text-[#9E9689]">Loading deck catalog…</span>
        </div>
      </PageLayout>
    );
  }

  if (error) {
    return (
      <PageLayout currentPath="/tarot">
        <div
          role="alert"
          className="max-w-md mx-auto rounded-xl border border-[#8B3A32] bg-[#5E1914]/25 p-7 text-center font-sans"
        >
          <p className="text-sm text-[#F5F0E6] mb-5">{error}</p>
          <button
            type="button"
            onClick={fetchFullDeck}
            className="px-5 py-2 rounded-lg border border-white/[0.12] bg-[#14131A] hover:border-[#C5A059] text-xs font-medium text-[#F5F0E6] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
          >
            Retry
          </button>
        </div>
      </PageLayout>
    );
  }

  return (
    <PageLayout currentPath="/tarot">
      <div className="relative px-2 sm:px-4 md:px-6 pb-20 max-w-7xl mx-auto w-full z-10 font-sans">
        <header className="mb-10 pt-2 pb-5 border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl tracking-[0.06em] uppercase text-[#F7F3EB]">
              The Tarot Archive
            </h1>
            <p className="text-sm text-[#9E9689] mt-1">
              Explore every card across the Major Arcana and four Minor Arcana suits.
            </p>
          </div>
          <span className="font-mono text-xs text-[#9E9689] tabular-nums self-start sm:self-auto">
            {fullDeck.length} cards
          </span>
        </header>

        <div className="space-y-12">
          {Object.entries(cardsBySuit).map(([suit, suitCards]) => (
            <section key={suit}>
              <div className="flex items-center justify-between gap-4 mb-4 pb-2.5 border-b border-white/[0.08]">
                <h2 className="text-base font-semibold text-[#F5F0E6]">
                  {formatSuitHeading(suit)}
                </h2>
                <span className="font-mono text-xs text-[#9E9689] tabular-nums">
                  {suitCards.length} Cards
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-3 sm:gap-4">
                {suitCards.map((card) => (
                  <CardThumbnail
                    key={card.card_id}
                    card={card}
                    onClick={() => setSelectedCard(card)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>

      <AnimatePresence>
        {selectedCard && (
          <Motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: RITUAL_EASE }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 bg-black/80 overscroll-contain font-sans"
            onClick={() => setSelectedCard(null)}
          >
            <Motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="explorer-card-title"
              initial={{ scale: 0.97, opacity: 0, y: 10 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.97, opacity: 0, y: 8 }}
              transition={{ duration: 0.28, ease: RITUAL_EASE }}
              style={{ overscrollBehavior: "contain" }}
              className="relative max-w-4xl w-full max-h-[90dvh] rounded-sm border border-[#C5A059]/25 bg-[#131218] shadow-2xl overflow-hidden flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/[0.08] bg-[#17161E] shrink-0">
                <span className="font-mono text-xs text-[#DFC285] tabular-nums">
                  {toRomanNumeral(selectedCard.card_position ?? 0)} ·{" "}
                  {selectedCard.card_suit}
                </span>
                <button
                  type="button"
                  aria-label="Close card details"
                  onClick={() => setSelectedCard(null)}
                  className="p-1.5 rounded-sm text-[#9E9689] hover:text-[#F5F0E6] hover:bg-white/[0.06] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto overscroll-contain p-5 sm:p-7">
                <div className="flex flex-col md:flex-row gap-6 md:gap-8 items-center md:items-start">
                  <div className="w-40 sm:w-52 md:w-60 aspect-[3/5] shrink-0 rounded-sm border border-[#C5A059]/35 bg-[#0B0A0E] p-1.5 shadow-cast">
                    {selectedCard.image_url ? (
                      <img
                        src={selectedCard.image_url}
                        alt={selectedCard.card_name}
                        width={360}
                        height={600}
                        decoding="async"
                        className="w-full h-full object-cover rounded-[2px]"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center bg-[#18161F] p-4 text-center">
                        <span className="font-display text-2xl text-[#C5A059]">
                          {toRomanNumeral(selectedCard.card_position ?? 0)}
                        </span>
                        <span className="mt-2 text-xs text-[#9E9689]">
                          {selectedCard.card_suit}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-5 w-full">
                    <div>
                      <h2
                        id="explorer-card-title"
                        className="font-display text-2xl sm:text-3xl tracking-[0.04em] text-[#F7F3EB]"
                      >
                        {selectedCard.card_name}
                      </h2>
                      <p className="mt-1.5 text-xs text-[#9E9689]">
                        {[
                          selectedCard.card_suit,
                          selectedCard.card_metadata?.element_zodiac ||
                            "Classic Correspondence",
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div className="rounded-sm border border-[#C5A059]/25 bg-[#1B1922] p-3.5">
                        <span className="text-xs font-semibold text-[#DFC285] block mb-1">
                          Upright Keywords
                        </span>
                        <p className="text-xs text-[#EDE7DC] leading-relaxed">
                          {selectedCard.card_metadata?.upright_keywords || "None recorded"}
                        </p>
                      </div>
                      <div className="rounded-sm border border-[#8B3A32]/65 bg-[#5E1914]/20 p-3.5">
                        <span className="text-xs font-semibold text-[#E4B8B0] block mb-1">
                          Reversed Keywords
                        </span>
                        <p className="text-xs text-[#EDE7DC] leading-relaxed">
                          {selectedCard.card_metadata?.reversed_keywords || "None recorded"}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div className="rounded-sm border border-white/[0.08] bg-[#18161F] p-4 space-y-1.5">
                        <h3 className="text-xs font-semibold text-[#DFC285]">
                          Upright Meaning
                        </h3>
                        <p className="text-[14px] text-[#EDE7DC] leading-[1.68]">
                          {selectedCard.card_metadata?.upright_meaning ||
                            "No upright description recorded."}
                        </p>
                      </div>

                      <div className="rounded-sm border border-white/[0.08] bg-[#18161F] p-4 space-y-1.5">
                        <h3 className="text-xs font-semibold text-[#E4B8B0]">
                          Reversed / Shadow Meaning
                        </h3>
                        <p className="text-[14px] text-[#C8C0B4] leading-[1.68]">
                          {selectedCard.card_metadata?.reversed_meaning ||
                            "No reversed description recorded."}
                        </p>
                      </div>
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

const CardThumbnail = ({ card, onClick }) => {
  return (
    <Motion.button
      type="button"
      onClick={onClick}
      whileHover={{ y: -3 }}
      transition={{ duration: 0.25, ease: RITUAL_EASE }}
      className="group flex flex-col rounded-sm border border-white/[0.09] bg-[#131217] p-1.5 text-left transition-colors hover:border-[#C5A059]/60 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
    >
      <span className="block relative w-full aspect-[3/5] overflow-hidden rounded-[2px] border border-white/[0.08] bg-[#0B0A0E]">
        {card.image_url ? (
          <img
            src={card.image_url}
            alt={card.card_name}
            width={300}
            height={500}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover opacity-90 group-hover:opacity-100 transition-opacity duration-300"
          />
        ) : (
          <span className="flex h-full w-full items-center justify-center font-mono text-xs text-[#C5A059]/80">
            {toRomanNumeral(card.card_position ?? 0)}
          </span>
        )}
      </span>
      <span className="mt-1.5 flex items-center justify-between gap-1.5 px-1 py-0.5 w-full">
        <span className="font-mono text-[10px] text-[#DFC285] shrink-0 tabular-nums">
          {toRomanNumeral(card.card_position ?? 0)}
        </span>
        <span className="font-sans text-xs font-medium text-[#EDE7DC] truncate">
          {card.card_name}
        </span>
      </span>
    </Motion.button>
  );
};

export default UserDeckExplorer;
