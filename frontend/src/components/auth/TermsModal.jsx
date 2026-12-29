import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion as Motion } from "framer-motion";
import { X } from "lucide-react";
import useLocaleStore from "../../stores/localeStore";
import { t } from "../../i18n/translations";

const RITUAL_EASE = [0.22, 1, 0.36, 1];

export default function TermsModal({ isOpen, onClose, onAccept }) {
  const locale = useLocaleStore((s) => s.locale);
  const termsSections = t(locale, "auth.termsSections");
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const modal = (
    <AnimatePresence>
      {isOpen && (
        <Motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: RITUAL_EASE }}
          className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 bg-black/45 dark:bg-black/70 backdrop-blur-xs overscroll-contain"
          onClick={onClose}
        >
          <Motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="terms-modal-title"
            initial={{ opacity: 0, scale: 0.98, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 6 }}
            transition={{ duration: 0.2, ease: RITUAL_EASE }}
            style={{ overscrollBehavior: "contain" }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[88dvh] border border-ink/15 bg-canvas shadow-2xl flex flex-col overflow-hidden font-sans text-ink"
          >
            <header className="shrink-0 border-b border-ink/10 px-5 sm:px-7 py-4 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-umber">
                  {t(locale, "auth.termsEyebrow")}
                </p>
                <h2
                  id="terms-modal-title"
                  className="font-serif text-2xl font-normal text-ink mt-0.5"
                >
                  {t(locale, "auth.termsLink")}
                </h2>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label={t(locale, "auth.termsCloseAria")}
                className="p-1 shrink-0 text-umber hover:text-ink transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
              >
                <X size={18} />
              </button>
            </header>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-ink/10 px-5 sm:px-7">
              {termsSections.map((section) => (
                <section
                  key={section.numeral}
                  className="py-4 sm:py-5 flex items-start gap-3 sm:gap-4"
                >
                  <span
                    aria-hidden="true"
                    className="font-mono text-xs text-bronze tabular-nums w-6 shrink-0 pt-0.5"
                  >
                    {section.numeral}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <h3 className="text-sm font-medium text-ink">
                      {section.title}
                    </h3>
                    <p className="text-[13px] sm:text-sm text-prose leading-relaxed">
                      {section.body}
                    </p>
                  </div>
                </section>
              ))}
            </div>

            <footer className="shrink-0 border-t border-ink/10 bg-panel px-5 sm:px-7 py-3.5 flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="border border-ink/18 bg-surface hover:bg-stone px-4 py-2 text-xs font-medium text-ink transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
              >
                {t(locale, "auth.close")}
              </button>
              <button
                type="button"
                onClick={onAccept}
                className="bg-ink hover:bg-ink-hover px-4 py-2 text-xs font-medium text-canvas transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
              >
                {t(locale, "auth.acceptContinue")}
              </button>
            </footer>
          </Motion.div>
        </Motion.div>
      )}
    </AnimatePresence>
  );

  return typeof document !== "undefined" ? createPortal(modal, document.body) : null;
}
