import { create } from "zustand";
import { persist } from "zustand/middleware";
import { api } from "../services/api";

const getZodiacSign = (birthday) => {
  if (!birthday) return "";
  const [, month, day] = birthday.split("-").map(Number);
  const monthDay = month * 100 + day;

  if (monthDay >= 321 && monthDay <= 419) return "Aries";
  if (monthDay >= 420 && monthDay <= 520) return "Taurus";
  if (monthDay >= 521 && monthDay <= 620) return "Gemini";
  if (monthDay >= 621 && monthDay <= 722) return "Cancer";
  if (monthDay >= 723 && monthDay <= 822) return "Leo";
  if (monthDay >= 823 && monthDay <= 922) return "Virgo";
  if (monthDay >= 923 && monthDay <= 1022) return "Libra";
  if (monthDay >= 1023 && monthDay <= 1121) return "Scorpio";
  if (monthDay >= 1122 && monthDay <= 1221) return "Sagittarius";
  if (monthDay >= 1222 || monthDay <= 119) return "Capricorn";
  if (monthDay >= 120 && monthDay <= 218) return "Aquarius";
  return "Pisces";
};

const toErrorString = (err, fallback) =>
  typeof err === "string" ? err : err?.message || fallback;

const SESSION_TIMEOUT_MS = 4000;
let inFlightValidation = null;

function isJwtExpired(token) {
  if (!token || typeof token !== "string") return true;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const payload = JSON.parse(atob(padded));
    if (payload && typeof payload.exp === "number") {
      return payload.exp * 1000 <= Date.now();
    }
    return false;
  } catch {
    return false;
  }
}

const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isLoading: false,
      isVerifyingSession: false,
      isSessionChecked: false,
      error: null,

      clearLocalSession: () => {
        set({
          user: null,
          token: null,
          error: null,
          isVerifyingSession: false,
          isSessionChecked: true,
        });
        try {
          localStorage.removeItem("auth-storage");
        } catch {
          // Ignore storage errors in restricted environments
        }
      },

      fetchUser: async (options = {}) => {
        try {
          const user = await api.get("/users/me", options);
          set({ user, isSessionChecked: true });
          return user;
        } catch (err) {
          set({ error: toErrorString(err, "Failed to fetch user profile") });
          return null;
        }
      },

      updateAvatar: async (file) => {
        set({ isLoading: true, error: null });
        const { user } = get();

        try {
          const formData = new FormData();
          formData.append("file", file);

          const response = await api.patch(`/users/${user.id}/image`, formData);

          set({ user: response, isLoading: false });
          return { success: true };
        } catch (err) {
          set({
            error: toErrorString(err, "Failed to upload image"),
            isLoading: false,
          });
          return { success: false };
        }
      },

      login: async (email, password) => {
        set({ isLoading: true, error: null });
        try {
          const response = await api.post("/auth/jwt/login", { email, password });
          const token = response?.access_token ?? null;
          if (!token) {
            set({ error: "Login failed: missing access token", isLoading: false });
            return false;
          }

          set({ token });
          const fetchedUser = await get().fetchUser({
            timeout: 6000,
            skipAuthRedirect: true,
          });
          if (!fetchedUser) {
            set({ token: null, isLoading: false });
            return false;
          }

          set({
            user: fetchedUser,
            isLoading: false,
            isSessionChecked: true,
            isVerifyingSession: false,
          });
          return true;
        } catch (err) {
          set({
            error: toErrorString(err, "Login failed"),
            isLoading: false,
          });
          return false;
        }
      },

      register: async (userData) => {
        set({ isLoading: true, error: null });
        try {
          const zodiac_sign = getZodiacSign(userData.birthday);
          const payload = {
            email: userData.email,
            password: userData.password,
            name: userData.name,
            birthday: userData.birthday,
            zodiac_sign,
            accepted_terms: Boolean(userData.accepted_terms ?? true),
          };

          await api.post("/auth/register", payload);
          return await get().login(userData.email, userData.password);
        } catch (err) {
          set({
            error: toErrorString(err, "Registration failed"),
            isLoading: false,
          });
          return false;
        }
      },

      validateSession: async () => {
        if (inFlightValidation) return inFlightValidation;

        const currentToken = get().token;
        if (!currentToken || isJwtExpired(currentToken)) {
          get().clearLocalSession();
          return false;
        }

        inFlightValidation = (async () => {
          set({ isVerifyingSession: true });

          const controller =
            typeof AbortController !== "undefined" ? new AbortController() : null;
          const timerId = controller
            ? setTimeout(() => controller.abort(), SESSION_TIMEOUT_MS)
            : null;

          try {
            const user = await api.get("/users/me", {
              timeout: SESSION_TIMEOUT_MS,
              signal: controller?.signal,
              skipAuthRedirect: true,
            });
            set({
              user,
              isVerifyingSession: false,
              isSessionChecked: true,
            });
            return true;
          } catch (err) {
            if (err?.status === 401 || err?.status === 403) {
              get().clearLocalSession();
              return false;
            }
            // Backend inactive, timed out, or cold-starting: stop spinner without wiping an unexpired session
            set({ isVerifyingSession: false, isSessionChecked: true });
            return false;
          } finally {
            if (timerId !== null) clearTimeout(timerId);
            inFlightValidation = null;
          }
        })();

        return inFlightValidation;
      },

      logout: async () => {
        const previousToken = get().token;
        get().clearLocalSession();
        if (!previousToken) return;
        try {
          await api.post("/auth/jwt/logout", null, {
            timeout: 3000,
            skipAuthRedirect: true,
            headers: { Authorization: `Bearer ${previousToken}` },
          });
        } catch {
          // Session is already cleared locally even if backend is offline
        }
      },

      updateProfile: async (profileData) => {
        set({ isLoading: true, error: null });
        try {
          const zodiac_sign = getZodiacSign(profileData.birthday);
          const payload = {
            name: profileData.name,
            birthday: profileData.birthday,
            zodiac_sign,
          };

          const response = await api.patch("/users/me", payload);

          set({ user: response, isLoading: false });
          return { success: true };
        } catch (err) {
          set({
            error: toErrorString(err, "Failed to update profile"),
            isLoading: false,
          });
          return { success: false };
        }
      },

      clearError: () => set({ error: null }),
    }),
    {
      name: "auth-storage",
      partialize: (state) => ({ user: state.user, token: state.token }),
    },
  ),
);

export default useAuthStore;
