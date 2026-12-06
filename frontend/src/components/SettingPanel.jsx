import React, { useState, useEffect } from "react";
import { motion as Motion, AnimatePresence } from "framer-motion";
import { X, Plus, Minus } from "lucide-react";
import useDrawerStore from "../stores/pileStore";

const RITUAL_EASE = [0.22, 1, 0.36, 1];

export default function SettingsPanel() {
  const [isOpen, setIsOpen] = useState(false);
  const numCards = useDrawerStore((state) => state.numCards);
  const drawMode = useDrawerStore((state) => state.drawMode);
  const allowReversed = useDrawerStore((state) => state.allowReversed);
  const setSettings = useDrawerStore((state) => state.setSettings);
  const startDrawSequence = useDrawerStore((state) => state.startDrawSequence);
  const savePile = useDrawerStore((state) => state.savePile);
  const resetBoard = useDrawerStore((state) => state.resetBoard);
  const drawnCards = useDrawerStore((state) => state.drawnCards);
  const isSaved = useDrawerStore((state) => state.isSaved);
  const isShuffling = useDrawerStore((state) => state.isShuffling);
  const isLoading = useDrawerStore((state) => state.isLoading);
  const error = useDrawerStore((state) => state.error);

  const isBoardFull = drawnCards.length > 0 && !drawnCards.includes(null);

  const handleDecrement = () =>
    setSettings({ numCards: Math.max(1, numCards - 1) });
  const handleIncrement = () =>
    setSettings({ numCards: Math.min(10, numCards + 1) });

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  return (
    <>
      <AnimatePresence>
        {isOpen && (
          <Motion.div
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-30 bg-black/55"
            onClick={() => setIsOpen(false)}
          />
        )}
      </AnimatePresence>

      <div className="relative z-40 font-sans">
        <button
          type="button"
          aria-label="Open spread settings"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((prev) => !prev)}
          className="inline-flex items-center gap-2 rounded-sm border border-[#C5A059]/30 bg-[#141218]/95 px-3.5 py-2 text-xs font-medium text-[#F5F0E6] shadow-lg transition-colors hover:border-[#C5A059]/65 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
        >
          <span>Spread</span>
          <span className="border-l border-[#C5A059]/30 pl-2 font-mono text-xs text-[#DFC285] tabular-nums">
            {numCards}
          </span>
        </button>

        <AnimatePresence>
          {isOpen && (
            <Motion.div
              role="region"
              aria-label="Spread configuration"
              initial={{ opacity: 0, scale: 0.97, y: -6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: -6 }}
              transition={{ duration: 0.22, ease: RITUAL_EASE }}
              style={{ transformOrigin: "top left" }}
              className="folio-plate folio-inset absolute top-full left-0 mt-2.5 w-[min(320px,calc(100vw-2rem))] rounded-sm shadow-2xl overflow-hidden p-5 flex flex-col gap-4 z-50"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-[#C5A059]/20 pb-3">
                <div>
                  <h2 className="text-sm font-semibold text-[#F7F3EB]">
                    Spread Controls
                  </h2>
                  <p className="text-xs text-[#8E867B] mt-0.5">
                    Configure card count, mode, and reversals
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close spread settings"
                  onClick={() => setIsOpen(false)}
                  className="p-1.5 rounded-sm text-[#9E9689] hover:text-[#F5F0E6] hover:bg-white/[0.06] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-4">
                <div className="flex justify-between items-center gap-3">
                  <span className="text-xs font-medium text-[#CFC7BA]">
                    Cards
                  </span>
                  <div className="flex items-center rounded-sm border border-[#C5A059]/25 bg-[#0B0A0E] p-0.5">
                    <button
                      type="button"
                      aria-label="Decrease card count"
                      onClick={handleDecrement}
                      className="w-7 h-7 flex items-center justify-center rounded-sm text-[#C5A059] hover:bg-white/[0.06] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
                    >
                      <Minus size={14} />
                    </button>
                    <span className="w-9 text-center font-mono text-sm font-medium text-[#F5F0E6] tabular-nums">
                      {numCards}
                    </span>
                    <button
                      type="button"
                      aria-label="Increase card count"
                      onClick={handleIncrement}
                      className="w-7 h-7 flex items-center justify-center rounded-sm text-[#C5A059] hover:bg-white/[0.06] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                </div>

                <div className="flex justify-between items-center gap-3">
                  <span className="text-xs font-medium text-[#CFC7BA]">
                    Selection
                  </span>
                  <div
                    role="group"
                    aria-label="Draw mode"
                    className="relative flex rounded-sm border border-[#C5A059]/25 bg-[#0B0A0E] p-0.5"
                  >
                    <Motion.div
                      aria-hidden="true"
                      className="absolute top-0.5 bottom-0.5 left-0.5 w-[68px] bg-[#C5A059] rounded-[2px] z-0"
                      initial={false}
                      animate={{ x: drawMode === "auto" ? 0 : 68 }}
                      transition={{ duration: 0.25, ease: RITUAL_EASE }}
                    />
                    <button
                      type="button"
                      aria-pressed={drawMode === "auto"}
                      onClick={() => setSettings({ drawMode: "auto" })}
                      className={`relative z-10 w-[68px] py-1.5 text-xs font-medium transition-colors rounded-[2px] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8E2D5] ${
                        drawMode === "auto"
                          ? "text-[#0B0A0E] font-semibold"
                          : "text-[#9E9689] hover:text-[#F5F0E6]"
                      }`}
                    >
                      Auto
                    </button>
                    <button
                      type="button"
                      aria-pressed={drawMode === "manual"}
                      onClick={() => setSettings({ drawMode: "manual" })}
                      className={`relative z-10 w-[68px] py-1.5 text-xs font-medium transition-colors rounded-[2px] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8E2D5] ${
                        drawMode === "manual"
                          ? "text-[#0B0A0E] font-semibold"
                          : "text-[#9E9689] hover:text-[#F5F0E6]"
                      }`}
                    >
                      Manual
                    </button>
                  </div>
                </div>

                <div className="flex justify-between items-center gap-3">
                  <span className="text-xs font-medium text-[#CFC7BA]">
                    Reversals
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={allowReversed}
                    aria-label="Toggle reversed cards"
                    onClick={() =>
                      setSettings({ allowReversed: !allowReversed })
                    }
                    className={`w-11 h-6 rounded-sm relative transition-colors duration-200 border focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059] ${
                      allowReversed
                        ? "bg-[#C5A059]/25 border-[#C5A059]"
                        : "bg-[#0B0A0E] border-white/[0.16]"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`inline-block h-4 w-4 rounded-[2px] transition-transform duration-200 ${
                        allowReversed
                          ? "translate-x-2.5 bg-[#C5A059]"
                          : "-translate-x-2.5 bg-[#8E867B]"
                      }`}
                    />
                  </button>
                </div>
              </div>

              <div className="brass-divider" />

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    startDrawSequence();
                    setIsOpen(false);
                  }}
                  disabled={isShuffling}
                  className="w-full py-2.5 px-4 rounded-sm bg-[#C5A059] hover:bg-[#D2B06B] text-[#0B0A0E] text-xs font-semibold transition-colors active:scale-[0.99] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8E2D5]"
                >
                  {isShuffling ? "Shuffling…" : "Draw Cards"}
                </button>

                {isBoardFull && (
                  <div className="flex flex-col gap-2">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={savePile}
                        disabled={isSaved || isLoading}
                        className={`flex-1 py-2 px-3 rounded-sm text-xs font-medium transition-colors border disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059] ${
                          isSaved
                            ? "bg-[#C5A059]/15 text-[#DFC285] border-[#C5A059]/45"
                            : "bg-[#1A1821] text-[#F5F0E6] border-white/[0.12] hover:border-[#C5A059]/60"
                        }`}
                      >
                        {isLoading ? "Saving…" : isSaved ? "Saved" : "Save"}
                      </button>
                      <button
                        type="button"
                        onClick={resetBoard}
                        disabled={isLoading}
                        className="flex-1 rounded-sm border border-white/[0.12] bg-[#1A1821] py-2 px-3 text-xs font-medium text-[#ACA498] hover:border-[#8B3A32] hover:bg-[#5E1914]/35 hover:text-[#F5F0E6] transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
                      >
                        Clear
                      </button>
                    </div>

                    {error && (
                      <div
                        role="alert"
                        aria-live="polite"
                        className="mt-1 rounded-sm border border-[#8B3A32] bg-[#5E1914]/30 p-2 text-center text-xs text-[#F2DCD8]"
                      >
                        {error}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </Motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
