import React, { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { motion as Motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";
import SplitReadingStudio from "./reading/SplitReadingStudio";

const RITUAL_EASE = [0.22, 1, 0.36, 1];

export default function PileReadingModal({ drawnCards = [] }) {
  const [isOpen, setIsOpen] = useState(false);

  const validCards = useMemo(() => {
    return Array.isArray(drawnCards)
      ? drawnCards.filter((card) => card && (card.card_name || card.name))
      : [];
  }, [drawnCards]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") setIsOpen(false);
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = "unset";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  if (validCards.length === 0) return null;

  const modal = (
    <AnimatePresence>
      {isOpen && (
        <Motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25, ease: RITUAL_EASE }}
          className="fixed inset-0 z-[99999] flex items-center justify-center p-0 md:p-5 bg-[#0B0A0E]/85 overscroll-contain"
          onClick={() => setIsOpen(false)}
        >
          <Motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="interpretation-folio-title"
            initial={{ opacity: 0, y: 14, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.985 }}
            transition={{ duration: 0.3, ease: RITUAL_EASE }}
            style={{ overscrollBehavior: "contain" }}
            className="relative w-full h-[100dvh] md:h-[88dvh] max-w-6xl flex flex-col cursor-auto rounded-none md:rounded-sm border-0 md:border border-[#C5A059]/25 bg-[#121116] shadow-[0_28px_80px_-16px_rgba(0,0,0,0.92)] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <header className="px-4 py-3.5 md:px-6 flex items-center justify-between border-b border-white/[0.08] bg-[#16151C] shrink-0">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 min-w-0">
                <h2
                  id="interpretation-folio-title"
                  className="font-display text-base md:text-lg tracking-[0.06em] uppercase text-[#F7F3EB] truncate"
                >
                  Spread Interpretations
                </h2>
                <span className="font-mono text-xs text-[#9E9689] tabular-nums">
                  {validCards.length} Card{validCards.length !== 1 ? "s" : ""} Drawn
                </span>
              </div>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-2 rounded-sm text-[#9E9689] hover:text-[#F5F0E6] hover:bg-white/[0.06] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
                aria-label="Close interpretation dialog"
              >
                <X size={18} />
              </button>
            </header>

            <SplitReadingStudio cards={validCards} layoutMode="modal" />
          </Motion.div>
        </Motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <>
      <Motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 12 }}
        transition={{ duration: 0.45, ease: RITUAL_EASE }}
        className="fixed bottom-6 right-5 md:bottom-8 md:right-8 z-30"
      >
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          className="inline-flex items-center rounded-sm border border-[#C5A059]/45 bg-[#141218]/95 px-4 py-2.5 font-sans text-xs font-semibold text-[#F7F3EB] shadow-2xl hover:border-[#C5A059] hover:bg-[#1B1922] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059]"
        >
          <span>Interpretations</span>
          <span className="border-l border-[#C5A059]/35 pl-2.5 ml-2.5 font-mono text-xs text-[#DFC285] tabular-nums">
            {validCards.length}
          </span>
        </button>
      </Motion.div>

      {typeof document !== "undefined" ? createPortal(modal, document.body) : null}
    </>
  );
}
