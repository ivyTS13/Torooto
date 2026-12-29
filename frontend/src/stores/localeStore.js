import { create } from "zustand";

const STORAGE_KEY = "torooto-locale";
const SUPPORTED = ["en", "vi", "zh-TW"];

function resolveHtmlLang(locale) {
  if (locale === "zh-TW") return "zh-Hant";
  if (locale === "vi") return "vi";
  return "en";
}

function readInitialLocale() {
  if (typeof window === "undefined") return "en";
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved && SUPPORTED.includes(saved)) {
      document.documentElement.lang = resolveHtmlLang(saved);
      return saved;
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return "en";
}

const useLocaleStore = create((set) => ({
  locale: readInitialLocale(),
  setLocale: (nextLocale) => {
    const safe = SUPPORTED.includes(nextLocale) ? nextLocale : "en";
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(STORAGE_KEY, safe);
      } catch {
        // Ignore storage write errors
      }
      document.documentElement.lang = resolveHtmlLang(safe);
    }
    set({ locale: safe });
  },
}));

export default useLocaleStore;
