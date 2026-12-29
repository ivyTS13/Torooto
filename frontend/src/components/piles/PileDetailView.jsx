import React, { useEffect, useMemo } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { Loader2, ChevronLeft } from "lucide-react";
import useAuthStore from "../../stores/authStore";
import useLocaleStore from "../../stores/localeStore";
import usePileHistoryStore from "../../stores/usePileHistoryStore";
import { t } from "../../i18n/translations";
import SplitReadingStudio from "../reading/SplitReadingStudio";

export default function PileDetailView({ backPath = "/piles" }) {
  const { pileId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const locale = useLocaleStore((state) => state.locale);

  const user = useAuthStore((state) => state.user);
  const piles = usePileHistoryStore((state) => state.piles);
  const currentPile = usePileHistoryStore((state) => state.currentPile);
  const fetchPileById = usePileHistoryStore((state) => state.fetchPileById);
  const isLoadingPile = usePileHistoryStore((state) => state.isLoadingPile);
  const pileError = usePileHistoryStore((state) => state.pileError);
  const clearCurrentPile = usePileHistoryStore((state) => state.clearCurrentPile);

  const pile = useMemo(() => {
    const safeId = String(pileId);

    if (
      currentPile &&
      (String(currentPile.pile_id) === safeId || String(currentPile.pileId) === safeId)
    ) {
      return currentPile;
    }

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

    return null;
  }, [pileId, location.state, piles, currentPile]);

  useEffect(() => {
    if (pileId) {
      fetchPileById(pileId);
    }
  }, [pileId, fetchPileById]);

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
    const intlLocale =
      locale === "zh-TW" ? "zh-TW" : locale === "vi" ? "vi-VN" : "en-US";
    return date.toLocaleDateString(intlLocale, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const awaitingConsultationHydration = Boolean(
    pile?.has_consultation &&
      !Array.isArray(pile?.consultation_messages) &&
      isLoadingPile,
  );

  if ((isLoadingPile && !pile) || awaitingConsultationHydration) {
    return (
      <div className="w-full py-24 flex flex-col items-center justify-center gap-3 text-ink">
        <Loader2 size={24} className="animate-spin" strokeWidth={1.6} />
        <p className="font-sans text-xs text-umber">
          {t(locale, "piles.loading")}
        </p>
      </div>
    );
  }

  if (!pile || pileError) {
    return (
      <div className="w-full px-4 sm:px-6 lg:px-8 py-10 text-ink">
        <button
          type="button"
          onClick={() => navigate(backPath)}
          className="mb-6 inline-flex items-center gap-1.5 text-xs font-medium text-umber hover:text-ink transition-colors"
        >
          <ChevronLeft size={15} />
          <span>{t(locale, "piles.backToReadings")}</span>
        </button>
        <p role="alert" className="text-sm text-carmine">
          {pileError || t(locale, "piles.notFound")}
        </p>
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col flex-1 text-ink">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-ink/10 px-4 sm:px-6 lg:px-8 py-3.5 shrink-0">
        <div className="flex items-center gap-4 min-w-0">
          <button
            type="button"
            onClick={() => navigate(backPath)}
            className="inline-flex items-center gap-1 text-xs font-medium text-umber hover:text-ink transition-colors shrink-0"
          >
            <ChevronLeft size={15} />
            <span>{t(locale, "piles.readings")}</span>
          </button>
          <span aria-hidden="true" className="h-4 w-px bg-ink/12" />
          <h1 className="font-serif text-xl sm:text-2xl font-normal text-ink tabular-nums truncate">
            {t(locale, "piles.readingTitle", {
              id: (pile.pile_id || pile.pileId)?.split("-")[0],
            })}
          </h1>
        </div>

        <p className="font-mono text-xs text-umber tabular-nums">
          {formatDate(pile.drawn_at)}
        </p>
      </div>

      <SplitReadingStudio
        pileId={pile.pile_id || pile.pileId}
        cards={sortedCards}
        isOwnedByUser={isOwnedByUser}
        initialMessages={pile.consultation_messages}
        layoutMode="page"
      />
    </div>
  );
}
