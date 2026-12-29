import React, { useEffect, useCallback } from "react";
import {
  motion as Motion,
  useMotionValue,
  useSpring,
  useTransform,
  useReducedMotion,
} from "framer-motion";
import useDrawerStore from "../stores/pileStore";
import useLocaleStore from "../stores/localeStore";
import { getLocalizedCard, t } from "../i18n/translations";
import { preloadImage } from "../utils/imagePreload";
import { toRomanNumeral } from "../utils/romanNumerals";
import CardBackMotif from "./common/CardBackMotif";

const RITUAL_EASE = [0.22, 1, 0.36, 1];
const TILT_SPRING = { stiffness: 180, damping: 24, mass: 0.5 };

const SIZE_CLASSES = {
  spacious: "w-36 sm:w-44 lg:w-48 xl:w-52 2xl:w-60",
  balanced: "w-32 sm:w-36 lg:w-40 xl:w-44 2xl:w-48",
  compact: "w-28 sm:w-32 lg:w-36 xl:w-40",
};

const CardSlot = React.memo(function CardSlot({ index, compact = false, size }) {
  const locale = useLocaleStore((state) => state.locale);
  const card = useDrawerStore((state) => state.drawnCards[index]);
  const slotMeta = useDrawerStore((state) => state.slotMeta?.[index]);
  const isFlipped = useDrawerStore((state) =>
    card ? Boolean(state.flippedCards[card.card_id]) : false,
  );
  const toggleFlip = useDrawerStore((state) => state.toggleFlip);
  const localized = card ? getLocalizedCard(card, locale) : null;
  const displayName = localized?.cardName || card?.card_name || "";
  const romanPosition = toRomanNumeral(index + 1);
  const isClarifier = Boolean(card?.isClarifier || slotMeta?.isClarifier);
  const clarifierLabel =
    card?.slotLabel || slotMeta?.slotLabel || t(locale, "panel.clarifierDefault");
  const prefersReducedMotion = useReducedMotion();
  const resolvedSize = size || (compact ? "compact" : "spacious");
  const widthClass = SIZE_CLASSES[resolvedSize] || SIZE_CLASSES.spacious;

  const pointerX = useMotionValue(50);
  const pointerY = useMotionValue(50);
  const rawTiltX = useTransform(pointerY, [0, 100], [4, -4]);
  const rawTiltY = useTransform(pointerX, [0, 100], [-5, 5]);
  const tiltX = useSpring(rawTiltX, TILT_SPRING);
  const tiltY = useSpring(rawTiltY, TILT_SPRING);

  useEffect(() => {
    if (card?.image_url) {
      preloadImage(card.image_url);
    }
  }, [card?.image_url]);

  const handlePointerMove = useCallback(
    (e) => {
      if (prefersReducedMotion || e.pointerType !== "mouse") return;
      const rect = e.currentTarget.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const px = ((e.clientX - rect.left) / rect.width) * 100;
      const py = ((e.clientY - rect.top) / rect.height) * 100;
      pointerX.set(Math.min(100, Math.max(0, px)));
      pointerY.set(Math.min(100, Math.max(0, py)));
    },
    [prefersReducedMotion, pointerX, pointerY],
  );

  const handlePointerLeave = useCallback(() => {
    pointerX.set(50);
    pointerY.set(50);
  }, [pointerX, pointerY]);

  const handleFlip = useCallback(() => {
    if (!card) return;
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(10);
    }
    toggleFlip(card.card_id);
  }, [card, toggleFlip]);

  return (
    <div className="relative flex flex-col items-center">
      <div
        className={`relative aspect-[3/5] ${widthClass}`}
        style={{ perspective: "1200px" }}
      >
        {!card && (
          <Motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3, ease: RITUAL_EASE }}
            className={`absolute inset-0 rounded-[3px] border border-dashed overflow-hidden ${
              isClarifier
                ? "border-bronze/55 bg-stone/75"
                : "border-ink/25 bg-stone/55"
            }`}
          >
            <div className="relative h-full flex flex-col items-center justify-center px-3 text-center gap-2">
              <span className="font-serif text-xl text-ink">
                {isClarifier ? `+${romanPosition}` : romanPosition}
              </span>
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-umber tabular-nums">
                {t(locale, "panel.slotLabel", { num: index + 1 })}
              </p>
              {isClarifier && (
                <p className="max-w-full truncate font-mono text-[9px] uppercase tracking-[0.12em] text-bronze">
                  {clarifierLabel}
                </p>
              )}
            </div>
          </Motion.div>
        )}

        {card && (
          <Motion.div
            className="h-full w-full"
            style={
              prefersReducedMotion
                ? { transformStyle: "preserve-3d" }
                : {
                    rotateX: tiltX,
                    rotateY: tiltY,
                    transformStyle: "preserve-3d",
                  }
            }
            onPointerMove={handlePointerMove}
            onPointerLeave={handlePointerLeave}
          >
            <Motion.button
              type="button"
              layoutId={`card-${card.card_id}`}
              aria-pressed={isFlipped}
              aria-label={
                card.isReversed
                  ? `${displayName} (${t(locale, "panel.reversed")}), ${
                      isFlipped
                        ? t(locale, "panel.revealedAria")
                        : t(locale, "panel.faceDownAria")
                    }`
                  : `${displayName}, ${
                      isFlipped
                        ? t(locale, "panel.revealedAria")
                        : t(locale, "panel.faceDownAria")
                    }`
              }
              className="absolute inset-0 w-full h-full appearance-none bg-transparent border-0 p-0 text-left cursor-pointer will-change-transform group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 rounded-[3px]"
              style={{ transformStyle: "preserve-3d" }}
              animate={{ rotateY: isFlipped ? 180 : 0 }}
              transition={{ duration: 0.65, ease: RITUAL_EASE }}
              whileHover={prefersReducedMotion ? undefined : { y: -4 }}
              onClick={handleFlip}
            >
              {/* Card Back Face */}
              <span
                className="block absolute inset-0 rounded-[3px] overflow-hidden border border-card-line/20 bg-card-back shadow-[0_12px_28px_-12px_rgba(0,0,0,0.32)] group-hover:border-card-line/45 transition-colors duration-300"
                style={{ backfaceVisibility: "hidden" }}
              >
                <CardBackMotif romanNumeral={romanPosition} />
              </span>

              {/* Card Front Face (Gallery Mount) */}
              <span
                className={`flex flex-col absolute inset-0 rounded-[3px] overflow-hidden border bg-surface p-1.5 shadow-[0_12px_30px_-14px_rgba(20,20,19,0.22)] transition-colors duration-300 ${
                  card.isReversed
                    ? "border-carmine/55 group-hover:border-carmine"
                    : "border-ink/18 group-hover:border-ink/45"
                }`}
                style={{
                  transform: "rotateY(180deg)",
                  backfaceVisibility: "hidden",
                }}
              >
                {/* Artwork Well (only this rotates on Reversed cards) */}
                <span className="relative flex-1 min-h-0 w-full overflow-hidden rounded-[2px] bg-stone">
                  <span
                    className={`block h-full w-full ${
                      card.isReversed ? "rotate-180" : ""
                    }`}
                  >
                    {card.image_url ? (
                      <img
                        src={card.image_url}
                        alt={displayName}
                        width={360}
                        height={600}
                        decoding="sync"
                        fetchPriority="high"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="flex h-full w-full flex-col items-center justify-center bg-stone px-2 text-center">
                        <span className="font-serif text-xl text-ink">
                          {romanPosition}
                        </span>
                        <span className="mt-1 font-sans text-xs text-umber">
                          {displayName}
                        </span>
                      </span>
                    )}
                  </span>

                  {card.isReversed && (
                    <span className="absolute top-2 right-2 z-10 rounded-[2px] bg-danger-bg px-1.5 py-0.5 font-mono text-[8px] font-medium uppercase tracking-[0.14em] text-white">
                      {t(locale, "panel.reversedBadge")}
                    </span>
                  )}
                </span>

                {/* Upright Gallery Caption */}
                <span className="mt-1 flex items-baseline justify-between gap-1 px-0.5 pt-0.5">
                  <span className="font-mono text-[9px] text-umber shrink-0 tabular-nums">
                    {isClarifier ? `+${romanPosition}` : romanPosition}
                  </span>
                  <span className="font-sans text-[11px] leading-tight font-medium text-ink truncate">
                    {displayName}
                  </span>
                </span>
              </span>
            </Motion.button>
          </Motion.div>
        )}
      </div>

      {isClarifier && card && (
        <span className="mt-1.5 max-w-[9.5rem] truncate font-mono text-[10px] uppercase tracking-[0.12em] text-bronze">
          + {clarifierLabel}
        </span>
      )}
    </div>
  );
});

export default CardSlot;
