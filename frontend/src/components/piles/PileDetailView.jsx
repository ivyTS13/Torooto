import React, { useEffect, useMemo } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { Loader2, ChevronLeft } from "lucide-react";
import useAuthStore from "../../stores/authStore";
import usePileHistoryStore from "../../stores/usePileHistoryStore";
import SplitReadingStudio from "../reading/SplitReadingStudio";

export default function PileDetailView({ backPath = "/piles" }) {
  const { pileId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const user = useAuthStore((state) => state.user);
  const piles = usePileHistoryStore((state) => state.piles);
  const currentPile = usePileHistoryStore((state) => state.currentPile);
  const fetchPileById = usePileHistoryStore((state) => state.fetchPileById);
  const isLoadingPile = usePileHistoryStore((state) => state.isLoadingPile);
  const pileError = usePileHistoryStore((state) => state.pileError);
  const clearCurrentPile = usePileHistoryStore((state) => state.clearCurrentPile);

  const pile = useMemo(() => {
    const safeId = String(pileId);
    const fromState = location.state?.pile;
    if (
      fromState &&
      (String(fromState.pile_id) === safeId || String(fromState.pileId) === safeId)
    ) {
      return fromState;
    }

    if (piles && piles.length > 0) {
      const match = piles.find(
        (p) => String(p.pile_id) === safeId || String(p.pileId) === safeId,
      );
      if (match) return match;
    }

    if (
      currentPile &&
      (String(currentPile.pile_id) === safeId || String(currentPile.pileId) === safeId)
    ) {
      return currentPile;
    }

    return null;
  }, [pileId, location.state, piles, currentPile]);

  useEffect(() => {
    if (!pile && pileId) {
      fetchPileById(pileId);
    }
  }, [pile, pileId, fetchPileById]);

  useEffect(() => {
    return () => {
      clearCurrentPile();
    };
  }, [clearCurrentPile]);

  const sortedCards = useMemo(() => {
    const cardsArray = pile?.cards || pile?.pile_contents;
    if (!cardsArray || !Array.isArray(cardsArray)) return [];
    return [...cardsArray].sort((a, b) => a.position - b.position);
  }, [pile]);

  const ownerId = pile?.user_id ?? pile?.userId;
  const isOwnedByUser = Boolean(
    user?.id && ownerId && String(ownerId) === String(user.id),
  );

  const formatDate = (dateString) => {
    if (!dateString) return "";
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  if (isLoadingPile && !pile) {
    return (
      <div className="p-4 md:p-8 max-w-6xl mx-auto text-[#E8E2D5] w-full">
        <div className="py-24 flex flex-col items-center justify-center gap-4">
          <Loader2 size={28} className="animate-spin text-[#C5A059]" strokeWidth={1.6} />
          <p className="font-sans text-xs text-[#9E9689]">Loading reading…</p>
        </div>
      </div>
    );
  }

  if (!pile || pileError) {
    return (
      <div className="p-4 md:p-8 max-w-6xl mx-auto text-[#E8E2D5] w-full">
        <button
          type="button"
          onClick={() => navigate(backPath)}
          className="mb-6 inline-flex items-center gap-2 font-sans text-xs font-medium text-[#9E9689] hover:text-[#C5A059] transition-colors rounded-md px-2 py-1 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
        >
          <ChevronLeft size={16} />
          <span>Back to Readings</span>
        </button>
        <div
          role="alert"
          className="rounded-sm border border-[#8B3A32] bg-[#5E1914]/25 py-16 px-6 flex flex-col items-center justify-center text-center"
        >
          <p className="font-sans text-base text-[#F2DCD8]">
            {pileError || "Reading not found. Please return to your reading history."}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 max-w-6xl mx-auto text-[#E8E2D5] w-full space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div>
          <button
            type="button"
            onClick={() => navigate(backPath)}
            className="mb-3 inline-flex items-center gap-1.5 font-sans text-xs font-medium text-[#9E9689] hover:text-[#DFC285] transition-colors rounded-md py-0.5 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
          >
            <ChevronLeft size={15} />
            <span>Back to Readings</span>
          </button>

          <h1 className="font-display text-2xl sm:text-3xl tracking-[0.06em] uppercase text-[#F7F3EB] tabular-nums">
            Reading #{(pile.pile_id || pile.pileId)?.split("-")[0]}
          </h1>
        </div>

        <p className="font-mono text-xs text-[#9E9689] tabular-nums">
          {formatDate(pile.drawn_at)}
        </p>
      </div>

      <SplitReadingStudio
        pileId={pile.pile_id || pile.pileId}
        cards={sortedCards}
        isOwnedByUser={isOwnedByUser}
        layoutMode="page"
      />
    </div>
  );
}
