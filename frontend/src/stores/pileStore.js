import { create } from "zustand";
import api from "../services/api";
import { preloadCardBack, preloadCardImages, preloadImage } from "../utils/imagePreload";

const shuffleArray = (array) => {
  const newArray = [...array];
  for (let i = newArray.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
  }
  return newArray;
};

const REVERSAL_PROBABILITY = 0.25;
let shuffleTimerId = null;

const createEmptySlotMeta = (count) =>
  Array.from({ length: Math.max(0, count) }, () => ({
    isClarifier: false,
    slotLabel: null,
  }));

const clearPendingShuffleTimer = () => {
  if (shuffleTimerId !== null) {
    clearTimeout(shuffleTimerId);
    shuffleTimerId = null;
  }
};

const toErrorString = (err, fallback) =>
  typeof err === "string" ? err : err?.message || fallback;

const useDrawerStore = create((set, get) => ({
  fullDeck: [],
  availableCards: [],

  numCards: 3,
  drawMode: "auto",
  allowReversed: true,
  drawnCards: [],
  slotMeta: [],
  flippedCards: {},
  clarifierRoundsUsed: 0,
  savedPileId: null,
  activeConsultationMessages: [],

  isFetchingDeck: true,
  isShuffling: false,
  isLoading: false,
  error: null,
  isSaved: false,

  fetchFullDeck: async () => {
    set({ isFetchingDeck: true, error: null });
    try {
      const cards = await api.get("/decks/tarot-cards");
      const finalCards = Array.isArray(cards)
        ? cards
        : cards?.data || cards?.cards || [];

      set({ fullDeck: finalCards, isFetchingDeck: false });
      preloadCardBack();
    } catch (err) {
      set({
        error: toErrorString(err, "Failed to load the Tarot deck."),
        isFetchingDeck: false,
      });
    }
  },

  setSettings: (settings) => {
    clearPendingShuffleTimer();
    const state = get();
    const newNumCards = settings.numCards ?? state.numCards;
    const hasActiveBoard = state.drawnCards.length > 0;
    const onlyTogglingPreference =
      settings.numCards === undefined &&
      settings.drawMode === undefined &&
      settings.allowReversed !== undefined;

    if (!hasActiveBoard) {
      set({
        ...settings,
        numCards: newNumCards,
        isShuffling: false,
      });
      return;
    }

    if (onlyTogglingPreference) {
      set({
        ...settings,
        isShuffling: false,
      });
      return;
    }

    set({
      ...settings,
      numCards: newNumCards,
      drawnCards: Array(Math.max(1, newNumCards)).fill(null),
      slotMeta: createEmptySlotMeta(Math.max(1, newNumCards)),
      flippedCards: {},
      availableCards: [],
      isShuffling: false,
      isSaved: false,
      clarifierRoundsUsed: 0,
      savedPileId: null,
      activeConsultationMessages: [],
    });
  },

  startDrawSequence: () => {
    const { fullDeck, numCards, drawMode, allowReversed } = get();
    if (!fullDeck.length) return;

    clearPendingShuffleTimer();
    set({
      isShuffling: true,
      flippedCards: {},
      isSaved: false,
      error: null,
      clarifierRoundsUsed: 0,
      savedPileId: null,
      activeConsultationMessages: [],
    });

    shuffleTimerId = setTimeout(() => {
      shuffleTimerId = null;
      let deckCopy = [...fullDeck];
      for (let i = 0; i < 7; i++) {
        deckCopy = shuffleArray(deckCopy);
      }

      const validCount = Math.min(numCards, deckCopy.length);

      if (drawMode === "auto") {
        const selected = deckCopy.slice(0, validCount).map((card) => ({
          ...card,
          isReversed: allowReversed
            ? Math.random() < REVERSAL_PROBABILITY
            : false,
        }));
        preloadCardImages(selected);
        set({
          drawnCards: selected,
          slotMeta: createEmptySlotMeta(validCount),
          availableCards: [],
          isShuffling: false,
        });
      } else {
        set({
          drawnCards: Array(validCount).fill(null),
          slotMeta: createEmptySlotMeta(validCount),
          availableCards: deckCopy,
          isShuffling: false,
        });
      }
    }, 1500);
  },

  cancelDrawSequence: () => {
    clearPendingShuffleTimer();
    set({ isShuffling: false });
  },

  pickManualCard: (card) => {
    const { drawnCards, availableCards, allowReversed, slotMeta, flippedCards } = get();

    const emptySlotIndex = drawnCards.findIndex((c) => c === null);
    if (emptySlotIndex === -1) return;

    preloadImage(card.image_url);

    const meta = slotMeta?.[emptySlotIndex];
    const isClarifier = Boolean(meta?.isClarifier);

    const nextCard = {
      ...card,
      isReversed: allowReversed ? Math.random() < REVERSAL_PROBABILITY : false,
      ...(isClarifier
        ? {
            isClarifier: true,
            slotLabel: meta?.slotLabel || "Clarifier",
          }
        : {}),
    };

    const updatedDrawn = [...drawnCards];
    updatedDrawn[emptySlotIndex] = nextCard;

    set({
      drawnCards: updatedDrawn,
      availableCards: availableCards.filter((c) => c.card_id !== card.card_id),
      ...(isClarifier
        ? {
            flippedCards: {
              ...flippedCards,
              [card.card_id]: true,
            },
          }
        : {}),
    });
  },

  appendClarifierCards: ({
    count = 1,
    slotLabels = [],
    mode = undefined,
    autoReveal = true,
  } = {}) => {
    const {
      drawnCards,
      fullDeck,
      availableCards,
      drawMode,
      allowReversed,
      flippedCards,
      slotMeta,
      clarifierRoundsUsed,
    } = get();

    if (drawnCards.length === 0 || drawnCards.includes(null)) {
      return { added: 0, cards: [] };
    }

    const drawnIds = new Set(drawnCards.filter(Boolean).map((c) => c.card_id));
    const sourcePool = (availableCards.length > 0 ? availableCards : fullDeck).filter(
      (c) => c && !drawnIds.has(c.card_id),
    );
    const pool = shuffleArray(sourcePool);
    const requested = Math.max(1, Number(count) || 1);
    const actualCount = Math.min(requested, pool.length);

    if (actualCount === 0) {
      return { added: 0, cards: [] };
    }

    const baseMeta = Array.from(
      { length: drawnCards.length },
      (_, i) => slotMeta?.[i] || { isClarifier: false, slotLabel: null },
    );
    const addedMeta = Array.from({ length: actualCount }, (_, i) => ({
      isClarifier: true,
      slotLabel: slotLabels[i]?.trim() || "Clarifier",
    }));

    const effectiveMode = mode || drawMode;

    if (effectiveMode === "auto") {
      const newCards = pool.slice(0, actualCount).map((card, idx) => ({
        ...card,
        isReversed: allowReversed ? Math.random() < REVERSAL_PROBABILITY : false,
        isClarifier: true,
        slotLabel: addedMeta[idx].slotLabel,
      }));
      preloadCardImages(newCards);

      const nextFlipped = { ...flippedCards };
      if (autoReveal) {
        newCards.forEach((c) => {
          nextFlipped[c.card_id] = true;
        });
      }

      const newIds = new Set(newCards.map((c) => c.card_id));
      set({
        drawnCards: [...drawnCards, ...newCards],
        slotMeta: [...baseMeta, ...addedMeta],
        flippedCards: nextFlipped,
        availableCards: availableCards.filter((c) => !newIds.has(c.card_id)),
        isSaved: false,
        clarifierRoundsUsed: clarifierRoundsUsed + 1,
      });
      return { added: actualCount, cards: newCards };
    }

    set({
      drawnCards: [...drawnCards, ...Array(actualCount).fill(null)],
      slotMeta: [...baseMeta, ...addedMeta],
      availableCards: pool,
      isSaved: false,
      clarifierRoundsUsed: clarifierRoundsUsed + 1,
    });
    return { added: actualCount, cards: [] };
  },

  revealAllCards: () => {
    set((state) => {
      const nextFlipped = { ...state.flippedCards };
      state.drawnCards.forEach((card) => {
        if (card?.card_id) {
          nextFlipped[card.card_id] = true;
        }
      });
      return { flippedCards: nextFlipped };
    });
  },

  toggleFlip: (cardId) => {
    set((state) => ({
      flippedCards: {
        ...state.flippedCards,
        [cardId]: !state.flippedCards[cardId],
      },
    }));
  },

  setActiveConsultationMessages: (messages) =>
    set({
      activeConsultationMessages: Array.isArray(messages) ? messages : [],
    }),

  syncSavedPileConsultation: async (messages) => {
    const safeMessages = Array.isArray(messages) ? messages : [];
    set({ activeConsultationMessages: safeMessages });

    const { savedPileId, isSaved } = get();
    if (!savedPileId || !isSaved) return;

    try {
      await api.put(`/piles/${savedPileId}/consultation`, {
        consultation_messages: safeMessages,
      });
    } catch {
      // Silent background sync failure must not interrupt reading chat
    }
  },

  savePile: async () => {
    const { drawnCards, slotMeta, savedPileId, activeConsultationMessages } = get();
    if (drawnCards.length === 0 || drawnCards.includes(null)) return;

    set({ isLoading: true, error: null });
    try {
      const payload = {
        ...(savedPileId ? { pile_id: savedPileId } : {}),
        cards: drawnCards.map((c, i) => {
          const isClarifier = Boolean(c.isClarifier || slotMeta?.[i]?.isClarifier);
          const slotLabel = c.slotLabel || slotMeta?.[i]?.slotLabel || null;
          return {
            card_id: c.card_id,
            reversed_card: Boolean(c.isReversed),
            position: i,
            ...(isClarifier
              ? {
                  is_clarifier: true,
                  ...(slotLabel ? { slot_label: slotLabel } : {}),
                }
              : {}),
          };
        }),
        ...(Array.isArray(activeConsultationMessages) &&
        activeConsultationMessages.length > 0
          ? { consultation_messages: activeConsultationMessages }
          : {}),
      };
      const res = await api.post("/piles/save-fe-pile", payload);
      set({
        isSaved: true,
        isLoading: false,
        savedPileId: res?.pile_id ?? res?.data?.pile_id ?? savedPileId ?? null,
      });
    } catch (err) {
      set({
        error: toErrorString(err, "Failed to save pile."),
        isLoading: false,
      });
    }
  },

  resetBoard: () => {
    clearPendingShuffleTimer();
    set((state) => ({
      drawnCards: Array(state.numCards).fill(null),
      slotMeta: createEmptySlotMeta(state.numCards),
      availableCards: [],
      flippedCards: {},
      isShuffling: false,
      isSaved: false,
      clarifierRoundsUsed: 0,
      savedPileId: null,
      activeConsultationMessages: [],
    }));
  },
}));

export default useDrawerStore;
