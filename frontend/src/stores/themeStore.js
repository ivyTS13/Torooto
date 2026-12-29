import { create } from "zustand";

const STORAGE_KEY = "torooto-theme";

function readInitialTheme() {
  if (typeof window === "undefined") return "light";
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

export function applyThemeToDom(theme) {
  if (typeof document === "undefined") return;
  const isDark = theme === "dark";
  document.documentElement.classList.toggle("dark", isDark);
  document.documentElement.dataset.theme = isDark ? "dark" : "light";
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute("content", isDark ? "#111110" : "#F7F6F2");
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, isDark ? "dark" : "light");
  } catch {
    // Ignore storage quota or restricted context errors
  }
}

const initialTheme = readInitialTheme();
applyThemeToDom(initialTheme);

const useThemeStore = create((set, get) => ({
  theme: initialTheme,
  setTheme: (nextTheme) => {
    const resolved = nextTheme === "dark" ? "dark" : "light";
    applyThemeToDom(resolved);
    set({ theme: resolved });
  },
  toggleTheme: () => {
    const next = get().theme === "dark" ? "light" : "dark";
    applyThemeToDom(next);
    set({ theme: next });
  },
}));

export default useThemeStore;
