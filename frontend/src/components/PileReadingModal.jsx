import React, { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { motion as Motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";
import useLocaleStore from "../stores/localeStore";
import { t } from "../i18n/translations";
import SplitReadingStudio from "./reading/SplitReadingStudio";

const RITUAL_EASE = [0.22, 1, 0.36, 1];

export default function PileReadingModal({ drawnCards = [] }) {
  const locale = useLocaleStore((s) => s.locale);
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
          transition={{ duration: 0.2, ease: RITUAL_EASE }}
          className="fixed inset-0 z-[99999] flex items-center justify-center p-0 md:p-5 bg-black/45 dark:bg-black/70 backdrop-blur-xs overscroll-contain"
          onClick={() => setIsOpen(false)}
        >
          <Motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="interpretation-folio-title"
            initial={{ opacity: 0, y: 10, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.99 }}
            transition={{ duration: 0.22, ease: RITUAL_EASE }}
            style={{ overscrollBehavior: "contain" }}
            className="relative w-full h-[100dvh] md:h-[88dvh] max-w-6xl flex flex-col cursor-auto border-0 md:border border-ink/15 bg-canvas shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <header className="px-4 py-3 md:px-6 flex items-center justify-between border-b border-ink/10 bg-panel shrink-0">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 min-w-0">
                <h2
                  id="interpretation-folio-title"
                  className="font-serif text-lg md:text-xl font-medium text-ink truncate"
                >
                  {t(locale, "errors.spreadInterpretations")}
                </h2>
                <span className="font-mono text-xs text-umber tabular-nums">
                  {t(
                    locale,
                    validCards.length === 1
                      ? "errors.cardDrawnOne"
                      : "errors.cardDrawnMany",
                    { count: validCards.length },
                  )}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 text-umber hover:text-ink transition-colors shrink-0"
                aria-label={t(locale, "errors.closeInterpretationAria")}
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
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 8 }}
        transition={{ duration: 0.3, ease: RITUAL_EASE }}
        className="fixed bottom-6 right-5 md:bottom-8 md:right-8 z-30"
      >
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          className="inline-flex items-center bg-ink px-4 py-2.5 font-sans text-xs font-medium text-canvas shadow-lg hover:bg-ink-hover transition-colors"
        >
          <span>{t(locale, "errors.interpretationsBtn")}</span>
          <span className="border-l border-canvas/25 pl-2.5 ml-2.5 font-mono text-xs tabular-nums">
            {validCards.length}
          </span>
        </button>
      </Motion.div>

      {typeof document !== "undefined" ? createPortal(modal, document.body) : null}
    </>
  );
}
