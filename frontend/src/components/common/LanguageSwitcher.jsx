import React from "react";
import useLocaleStore from "../../stores/localeStore";
import { t } from "../../i18n/translations";

const OPTIONS = [
  { code: "en", shortLabel: "EN", fullLabel: "English" },
  { code: "vi", shortLabel: "VI", fullLabel: "Tiếng Việt" },
  { code: "zh-TW", shortLabel: "繁中", fullLabel: "繁體中文" },
];

export default function LanguageSwitcher({ fullLabels = false, className = "" }) {
  const locale = useLocaleStore((s) => s.locale);
  const setLocale = useLocaleStore((s) => s.setLocale);

  return (
    <div
      role="group"
      aria-label={t(locale, "nav.languageLabel")}
      className={`inline-flex items-center border border-ink/15 bg-surface shrink-0 ${className}`}
    >
      {OPTIONS.map((opt) => {
        const active = locale === opt.code;
        return (
          <button
            key={opt.code}
            type="button"
            aria-pressed={active}
            onClick={() => setLocale(opt.code)}
            className={`${
              fullLabels
                ? "px-3 py-1.5 text-xs font-sans"
                : "px-2 py-1 font-mono text-[10px]"
            } leading-none transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink ${
              active
                ? "bg-ink text-canvas font-medium"
                : "text-umber hover:text-ink hover:bg-stone"
            }`}
          >
            {fullLabels ? opt.fullLabel : opt.shortLabel}
          </button>
        );
      })}
    </div>
  );
}
