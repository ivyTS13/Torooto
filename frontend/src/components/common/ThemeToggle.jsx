import React from "react";
import { Moon, Sun } from "lucide-react";
import useThemeStore from "../../stores/themeStore";
import useLocaleStore from "../../stores/localeStore";
import { t } from "../../i18n/translations";

export default function ThemeToggle({ className = "" }) {
  const theme = useThemeStore((state) => state.theme);
  const toggleTheme = useThemeStore((state) => state.toggleTheme);
  const locale = useLocaleStore((state) => state.locale);
  const isDark = theme === "dark";
  const label = isDark
    ? t(locale, "prefs.switchToDay")
    : t(locale, "prefs.switchToNight");

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      aria-pressed={isDark}
      title={label}
      className={`inline-flex h-8 items-center gap-1.5 px-2 text-xs text-umber hover:text-ink hover:bg-ink/[0.05] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink ${className}`}
    >
      {isDark ? (
        <Sun size={15} strokeWidth={1.75} aria-hidden="true" />
      ) : (
        <Moon size={15} strokeWidth={1.75} aria-hidden="true" />
      )}
      <span className="hidden sm:inline">
        {isDark ? t(locale, "prefs.day") : t(locale, "prefs.night")}
      </span>
    </button>
  );
}
