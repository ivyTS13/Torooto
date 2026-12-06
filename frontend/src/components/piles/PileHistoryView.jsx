import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, ChevronLeft, ChevronRight } from "lucide-react";
import { motion as Motion, AnimatePresence } from "framer-motion";
import usePileHistoryStore from "../../stores/usePileHistoryStore";

const ITEMS_PER_PAGE = 5;
const RITUAL_EASE = [0.22, 1, 0.36, 1];

export default function PileHistoryView({
  basePath = "/piles",
  title = "Reading History",
  subtitle = "Chronological record of your saved draws",
}) {
  const navigate = useNavigate();
  const { piles, totalPages, isLoading, error, fetchPiles, deletePile } =
    usePileHistoryStore();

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
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="p-4 md:p-8 max-w-6xl mx-auto font-sans text-[#EDE7DC] w-full space-y-6">
      <header className="pb-5 border-b border-white/[0.08]">
        <h1 className="font-display text-2xl sm:text-3xl tracking-[0.06em] uppercase text-[#F7F3EB]">
          {title}
        </h1>
        <p className="text-sm text-[#9E9689] mt-1">{subtitle}</p>
      </header>

      <div className="relative rounded-sm border border-white/[0.08] bg-[#131217] overflow-hidden">
        {isLoading && piles && piles.length > 0 && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/60">
            <Loader2
              className="animate-spin text-[#C5A059]"
              size={26}
              strokeWidth={1.7}
            />
          </div>
        )}

        {isLoading && (!piles || piles.length === 0) ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3">
            <Loader2
              className="animate-spin text-[#C5A059]"
              size={26}
              strokeWidth={1.7}
            />
            <p className="text-xs text-[#9E9689]">Loading readings…</p>
          </div>
        ) : error ? (
          <div className="py-16 px-6 flex flex-col items-center justify-center text-center">
            <p className="text-sm text-[#F2DCD8]">{error}</p>
            <button
              type="button"
              onClick={() => fetchPiles(currentPage, ITEMS_PER_PAGE)}
              className="mt-4 px-4 py-2 rounded-sm border border-white/[0.12] bg-[#1A1821] text-xs font-medium text-[#F5F0E6] hover:border-[#C5A059] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
            >
              Retry
            </button>
          </div>
        ) : !piles || piles.length === 0 ? (
          <div className="py-16 px-6 text-center text-sm text-[#9E9689]">
            No readings recorded yet. Draw and save a spread in the Reading Room to build your history.
          </div>
        ) : (
          <>
            {/* Mobile Compact List */}
            <div className="block md:hidden divide-y divide-white/[0.07]">
              {piles.map((pile) => (
                <div key={pile.pile_id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-mono text-xs text-[#DFC285] tabular-nums">
                        #{pile.pile_id.split("-")[0]}
                      </div>
                      <p className="font-mono text-xs text-[#9E9689] mt-1 tabular-nums">
                        {formatDate(pile.drawn_at)}
                      </p>
                    </div>
                    <span className="font-mono text-xs text-[#CFC7BA] tabular-nums">
                      {pile.pile_contents?.length || 0} card
                      {pile.pile_contents?.length !== 1 ? "s" : ""}
                    </span>
                  </div>
                  <div className="flex justify-end gap-3 pt-2 border-t border-white/[0.06]">
                    <button
                      type="button"
                      onClick={() => handleViewPile(pile)}
                      className="text-xs font-medium text-[#DFC285] hover:text-[#F7F3EB] transition-colors rounded-sm px-2 py-1 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
                      aria-label={`View reading ${pile.pile_id.split("-")[0]}`}
                    >
                      Open
                    </button>
                    <button
                      type="button"
                      onClick={() => triggerDeleteRequest(pile)}
                      className="text-xs font-medium text-[#E4B8B0] hover:text-[#F7F3EB] transition-colors rounded-sm px-2 py-1 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
                      aria-label={`Delete reading ${pile.pile_id.split("-")[0]}`}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <table className="hidden md:table w-full text-left border-collapse">
              <thead className="border-b border-white/[0.08] bg-[#17161D] text-xs font-medium text-[#9E9689]">
                <tr>
                  <th className="px-6 py-3.5">Reading ID</th>
                  <th className="px-6 py-3.5">Recorded At</th>
                  <th className="px-6 py-3.5">Spread Size</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-sm">
                {piles.map((pile) => (
                  <tr
                    key={pile.pile_id}
                    className="hover:bg-white/[0.025] transition-colors"
                  >
                    <td className="px-6 py-3.5 font-mono text-xs text-[#DFC285] tabular-nums">
                      #{pile.pile_id.split("-")[0]}
                    </td>
                    <td className="px-6 py-3.5 font-mono text-xs text-[#CFC7BA] tabular-nums">
                      {formatDate(pile.drawn_at)}
                    </td>
                    <td className="px-6 py-3.5 font-mono text-xs text-[#CFC7BA] tabular-nums">
                      {pile.pile_contents?.length || 0} card
                      {pile.pile_contents?.length !== 1 ? "s" : ""}
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <div className="flex justify-end gap-4">
                        <button
                          type="button"
                          onClick={() => handleViewPile(pile)}
                          className="text-xs font-medium text-[#DFC285] hover:text-[#F7F3EB] transition-colors rounded-sm px-1.5 py-1 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
                          aria-label={`View reading ${pile.pile_id.split("-")[0]}`}
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          onClick={() => triggerDeleteRequest(pile)}
                          className="text-xs font-medium text-[#9E9689] hover:text-[#E4B8B0] transition-colors rounded-sm px-1.5 py-1 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
                          aria-label={`Delete reading ${pile.pile_id.split("-")[0]}`}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {totalPages > 1 && (
              <div className="flex items-center justify-between px-4 md:px-6 py-3.5 border-t border-white/[0.08] bg-[#17161D]">
                <span className="font-mono text-xs text-[#9E9689] tabular-nums">
                  Page {currentPage} of {totalPages}
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    aria-label="Previous page"
                    onClick={goPrevious}
                    disabled={currentPage === 1 || isLoading}
                    className="p-2 rounded-sm border border-white/[0.1] bg-[#131217] text-[#9E9689] hover:text-[#F5F0E6] hover:border-[#C5A059]/60 disabled:opacity-35 disabled:cursor-not-allowed transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
                  >
                    <ChevronLeft size={15} />
                  </button>
                  <button
                    type="button"
                    aria-label="Next page"
                    onClick={goNext}
                    disabled={currentPage === totalPages || isLoading}
                    className="p-2 rounded-sm border border-white/[0.1] bg-[#131217] text-[#9E9689] hover:text-[#F5F0E6] hover:border-[#C5A059]/60 disabled:opacity-35 disabled:cursor-not-allowed transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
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
            className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/75 overscroll-contain"
            onClick={() => !isSubmitting && setIsDeleteModalOpen(false)}
          >
            <Motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-reading-title"
              initial={{ opacity: 0, scale: 0.97, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 6 }}
              transition={{ duration: 0.2, ease: RITUAL_EASE }}
              style={{ overscrollBehavior: "contain" }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-sm border border-[#C5A059]/25 bg-[#131218] p-6 space-y-4 shadow-2xl"
            >
              <div>
                <h2
                  id="delete-reading-title"
                  className="text-base font-semibold text-[#F7F3EB]"
                >
                  Delete reading?
                </h2>
                <p className="text-xs text-[#9E9689] mt-0.5">
                  This reading record will be permanently removed from your saved history.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsDeleteModalOpen(false)}
                  disabled={isSubmitting}
                  className="rounded-sm border border-white/[0.12] bg-[#1A1821] px-4 py-2 text-xs font-medium text-[#CFC7BA] hover:text-[#F5F0E6] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={confirmDelete}
                  disabled={isSubmitting}
                  className="rounded-sm border border-[#8B3A32] bg-[#5E1914] hover:bg-[#74211B] px-4 py-2 text-xs font-medium text-[#F5F0E6] transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
                >
                  {isSubmitting ? "Removing…" : "Delete Reading"}
                </button>
              </div>
            </Motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
