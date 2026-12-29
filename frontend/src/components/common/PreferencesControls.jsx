import React, { useState, useRef, useEffect } from "react";
import { Moon, SlidersHorizontal, Sun } from "lucide-react";
import { motion as Motion, AnimatePresence } from "framer-motion";
import useThemeStore from "../../stores/themeStore";
import useLocaleStore from "../../stores/localeStore";
import { t } from "../../i18n/translations";
import LanguageSwitcher from "./LanguageSwitcher";

const RITUAL_EASE = [0.22, 1, 0.36, 1];

export function AppearanceSwitcher({ fullLabels = false }) {
  const theme = useThemeStore((state) => state.theme);
  const setTheme = useThemeStore((state) => state.setTheme);
  const locale = useLocaleStore((state) => state.locale);
  const isDark = theme === "dark";

  const buttonClass = fullLabels
    ? "inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-sans leading-none transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
    : "inline-flex items-center gap-1 px-2 py-1 font-mono text-[10px] leading-none transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink";

  const iconSize = fullLabels ? 14 : 12;

  return (
    <div
      role="group"
      aria-label={t(locale, "prefs.appearance")}
      className="inline-flex items-center border border-ink/15 bg-surface shrink-0"
    >
      <button
        type="button"
        aria-pressed={!isDark}
        onClick={() => setTheme("light")}
        className={`${buttonClass} ${
          !isDark
            ? "bg-ink text-canvas font-medium"
            : "text-umber hover:text-ink hover:bg-stone"
        }`}
      >
        <Sun size={iconSize} strokeWidth={1.75} aria-hidden="true" />
        <span>{t(locale, "prefs.day")}</span>
      </button>
      <button
        type="button"
        aria-pressed={isDark}
        onClick={() => setTheme("dark")}
        className={`${buttonClass} ${
          isDark
            ? "bg-ink text-canvas font-medium"
            : "text-umber hover:text-ink hover:bg-stone"
        }`}
      >
        <Moon size={iconSize} strokeWidth={1.75} aria-hidden="true" />
        <span>{t(locale, "prefs.night")}</span>
      </button>
    </div>
  );
}

export function MenuPreferencesBlock() {
  const locale = useLocaleStore((state) => state.locale);

  return (
    <div className="border-t border-ink/10 px-4 py-2.5 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] text-umber">
          {t(locale, "prefs.appearance")}
        </span>
        <AppearanceSwitcher />
      </div>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] text-umber">
          {t(locale, "prefs.language")}
        </span>
        <LanguageSwitcher />
      </div>
    </div>
  );
}

export function GuestPreferencesMenu() {
  const locale = useLocaleStore((state) => state.locale);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (event) => {
      if (ref.current && !ref.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  return (
    <div className="relative shrink-0" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={t(locale, "prefs.openMenu")}
        aria-expanded={open}
        aria-haspopup="menu"
        title={t(locale, "prefs.openMenu")}
        className="inline-flex h-8 w-8 items-center justify-center border border-ink/15 bg-surface text-umber hover:text-ink hover:bg-stone transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
      >
        <SlidersHorizontal size={15} strokeWidth={1.75} aria-hidden="true" />
      </button>

      <AnimatePresence>
        {open && (
          <Motion.div
            role="menu"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.16, ease: RITUAL_EASE }}
            className="absolute right-0 mt-2 w-64 max-w-[calc(100vw-1.5rem)] border border-ink/12 bg-surface shadow-plate overflow-hidden z-50"
          >
            <div className="px-4 py-2 text-[11px] font-mono uppercase tracking-[0.12em] text-umber">
              {t(locale, "prefs.heading")}
            </div>
            <MenuPreferencesBlock />
          </Motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
