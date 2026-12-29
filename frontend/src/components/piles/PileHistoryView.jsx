import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, ChevronLeft, ChevronRight } from "lucide-react";
import { motion as Motion, AnimatePresence } from "framer-motion";
import usePileHistoryStore from "../../stores/usePileHistoryStore";
import useLocaleStore from "../../stores/localeStore";
import { t } from "../../i18n/translations";

const ITEMS_PER_PAGE = 8;
const RITUAL_EASE = [0.22, 1, 0.36, 1];

export default function PileHistoryView({
  basePath = "/piles",
  title = undefined,
  subtitle = undefined,
}) {
  const navigate = useNavigate();
  const locale = useLocaleStore((state) => state.locale);
  const { piles, totalPages, isLoading, error, fetchPiles, deletePile } =
    usePileHistoryStore();
  const resolvedTitle = title || t(locale, "piles.title");
  const resolvedSubtitle = subtitle || t(locale, "piles.subtitle");

  const [currentPage, setCurrentPage] = useState(1);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [pileToDelete, setPileToDelete] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    fetchPiles(currentPage, ITEMS_PER_PAGE);
  }, [fetchPiles, currentPage]);

  useEffect(() => {
    if (!isDeleteModalOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && !isSubmitting) {
        setIsDeleteModalOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isDeleteModalOpen, isSubmitting]);

  const goPrevious = () => setCurrentPage((p) => Math.max(1, p - 1));
  const goNext = () => setCurrentPage((p) => Math.min(totalPages || 1, p + 1));

  const triggerDeleteRequest = (pile) => {
    setPileToDelete(pile);
    setIsDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!pileToDelete) return;
    setIsSubmitting(true);
    const result = await deletePile(pileToDelete.pile_id);
    setIsSubmitting(false);

    if (result.success) {
      setIsDeleteModalOpen(false);
      if (piles.length === 1 && currentPage > 1) {
        setCurrentPage((p) => p - 1);
      } else {
        fetchPiles(currentPage, ITEMS_PER_PAGE);
      }
    }
  };

  const handleViewPile = (pile) => {
    navigate(`${basePath}/${pile.pile_id}`, { state: { pile } });
  };

  const formatDate = (dateString) => {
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

  const formatSpreadSummary = (pile) => {
    const totalCards = pile.pile_contents?.length || 0;
    const cardUnit =
      totalCards === 1
        ? t(locale, "piles.cardSingular")
        : t(locale, "piles.cardPlural");
    const clarifierCount = (pile.pile_contents || []).filter(
      (c) => c.is_clarifier || c.isClarifier,
    ).length;
    const clarifierSuffix =
      clarifierCount > 0
        ? ` (${t(
            locale,
            clarifierCount === 1
              ? "piles.clarifierOne"
              : "piles.clarifierMany",
            { count: clarifierCount },
          )})`
        : "";
    return `${totalCards} ${cardUnit}${clarifierSuffix}`;
  };

  return (
    <div className="w-full font-sans text-ink">
      <header className="px-4 sm:px-6 lg:px-8 py-6 border-b border-ink/10">
        <h1 className="font-serif text-3xl sm:text-4xl font-normal tracking-[-0.015em] text-ink">
          {resolvedTitle}
        </h1>
        <p className="text-sm text-umber mt-1">{resolvedSubtitle}</p>
      </header>

      <div className="relative w-full">
        {isLoading && piles && piles.length > 0 && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-canvas/75">
            <Loader2 className="animate-spin text-ink" size={24} strokeWidth={1.7} />
          </div>
        )}

        {isLoading && (!piles || piles.length === 0) ? (
          <div className="py-24 flex flex-col items-center justify-center gap-3">
            <Loader2 className="animate-spin text-ink" size={24} strokeWidth={1.7} />
            <p className="text-xs text-umber">{t(locale, "piles.loadingList")}</p>
          </div>
        ) : error ? (
          <div className="py-20 px-6 flex flex-col items-center justify-center text-center">
            <p className="text-sm text-carmine">{error}</p>
            <button
              type="button"
              onClick={() => fetchPiles(currentPage, ITEMS_PER_PAGE)}
              className="mt-4 px-4 py-2 border border-ink/20 bg-surface text-xs font-medium text-ink hover:bg-ink hover:text-canvas transition-colors"
            >
              {t(locale, "piles.retry")}
            </button>
          </div>
        ) : !piles || piles.length === 0 ? (
          <div className="py-20 px-6 text-center text-sm text-umber">
            {t(locale, "piles.emptyState")}
          </div>
        ) : (
          <>
            {/* Mobile List */}
            <div className="block md:hidden divide-y divide-ink/10 border-b border-ink/10">
              {piles.map((pile) => (
                <div key={pile.pile_id} className="px-4 py-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-mono text-xs font-medium text-ink tabular-nums">
                        #{pile.pile_id.split("-")[0]}
                      </div>
                      <p className="font-mono text-xs text-umber mt-1 tabular-nums">
                        {formatDate(pile.drawn_at)}
                      </p>
                    </div>
                    <span className="font-mono text-xs text-umber tabular-nums text-right">
                      {formatSpreadSummary(pile)}
                      {pile.has_consultation && (
                        <span className="text-bronze">
                          {" "}
                          · {t(locale, "piles.aiReading")}
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="flex justify-end gap-4 pt-1">
                    <button
                      type="button"
                      onClick={() => handleViewPile(pile)}
                      className="text-xs font-medium text-ink hover:text-bronze transition-colors"
                      aria-label={`View reading ${pile.pile_id.split("-")[0]}`}
                    >
                      {t(locale, "piles.open")}
                    </button>
                    <button
                      type="button"
                      onClick={() => triggerDeleteRequest(pile)}
                      className="text-xs font-medium text-carmine hover:opacity-75 transition-opacity"
                      aria-label={`Delete reading ${pile.pile_id.split("-")[0]}`}
                    >
                      {t(locale, "piles.delete")}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Flush Desktop Ledger Table */}
            <table className="hidden md:table w-full text-left border-collapse">
              <thead className="border-b border-ink/10 text-[11px] font-mono uppercase tracking-[0.12em] text-umber">
                <tr>
                  <th className="px-6 lg:px-8 py-3.5 font-medium">
                    {t(locale, "piles.readingId")}
                  </th>
                  <th className="px-6 lg:px-8 py-3.5 font-medium">
                    {t(locale, "piles.recordedAt")}
                  </th>
                  <th className="px-6 lg:px-8 py-3.5 font-medium">
                    {t(locale, "piles.spreadSize")}
                  </th>
                  <th className="px-6 lg:px-8 py-3.5 font-medium text-right">
                    {t(locale, "piles.actions")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/08 text-sm">
                {piles.map((pile) => (
                  <tr
                    key={pile.pile_id}
                    className="hover:bg-stone/60 transition-colors"
                  >
                    <td className="px-6 lg:px-8 py-4 font-mono text-xs font-medium text-ink tabular-nums">
                      #{pile.pile_id.split("-")[0]}
                    </td>
                    <td className="px-6 lg:px-8 py-4 font-mono text-xs text-umber tabular-nums">
                      {formatDate(pile.drawn_at)}
                    </td>
                    <td className="px-6 lg:px-8 py-4 font-mono text-xs text-umber tabular-nums">
                      {formatSpreadSummary(pile)}
                      {pile.has_consultation && (
                        <span className="text-bronze">
                          {" "}
                          · {t(locale, "piles.aiReading")}
                        </span>
                      )}
                    </td>
                    <td className="px-6 lg:px-8 py-4 text-right">
                      <div className="flex justify-end gap-5">
                        <button
                          type="button"
                          onClick={() => handleViewPile(pile)}
                          className="text-xs font-medium text-ink hover:text-bronze transition-colors"
                          aria-label={`View reading ${pile.pile_id.split("-")[0]}`}
                        >
                          {t(locale, "piles.open")}
                        </button>
                        <button
                          type="button"
                          onClick={() => triggerDeleteRequest(pile)}
                          className="text-xs font-medium text-umber hover:text-carmine transition-colors"
                          aria-label={`Delete reading ${pile.pile_id.split("-")[0]}`}
                        >
                          {t(locale, "piles.delete")}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {totalPages > 1 && (
              <div className="flex items-center justify-between px-4 sm:px-6 lg:px-8 py-3.5 border-t border-ink/10">
                <span className="font-mono text-xs text-umber tabular-nums">
                  {t(locale, "piles.pageOf", {
                    current: currentPage,
                    total: totalPages,
                  })}
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    aria-label="Previous page"
                    onClick={goPrevious}
                    disabled={currentPage === 1 || isLoading}
                    className="p-2 border border-ink/15 bg-surface text-ink hover:bg-stone disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronLeft size={15} />
                  </button>
                  <button
                    type="button"
                    aria-label="Next page"
                    onClick={goNext}
                    disabled={currentPage === totalPages || isLoading}
                    className="p-2 border border-ink/15 bg-surface text-ink hover:bg-stone disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronRight size={15} />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <AnimatePresence>
        {isDeleteModalOpen && (
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/45 dark:bg-black/70 backdrop-blur-xs overscroll-contain"
            onClick={() => !isSubmitting && setIsDeleteModalOpen(false)}
          >
            <Motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-reading-title"
              initial={{ opacity: 0, scale: 0.98, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: 6 }}
              transition={{ duration: 0.18, ease: RITUAL_EASE }}
              style={{ overscrollBehavior: "contain" }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm border border-ink/15 bg-canvas p-6 space-y-4 shadow-2xl"
            >
              <div>
                <h2
                  id="delete-reading-title"
                  className="font-serif text-xl font-medium text-ink"
                >
                  {t(locale, "piles.deleteTitle")}
                </h2>
                <p className="text-xs text-umber mt-1 leading-relaxed">
                  {t(locale, "piles.deleteDesc")}
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsDeleteModalOpen(false)}
                  disabled={isSubmitting}
                  className="border border-ink/18 bg-surface px-4 py-2 text-xs font-medium text-ink hover:bg-stone transition-colors"
                >
                  {t(locale, "piles.cancel")}
                </button>
                <button
                  type="button"
                  onClick={confirmDelete}
                  disabled={isSubmitting}
                  className="bg-danger-bg hover:bg-danger-hover px-4 py-2 text-xs font-medium text-white transition-colors disabled:opacity-50"
                >
                  {isSubmitting
                    ? t(locale, "piles.removing")
                    : t(locale, "piles.deleteConfirm")}
                </button>
              </div>
            </Motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
