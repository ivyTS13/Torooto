import { create } from "zustand";
import useAuthStore from "./authStore";
import { fetchRagQuotaStatus } from "../services/ragStreamService";

let cooldownIntervalId = null;

const stopCooldownTicker = () => {
  if (cooldownIntervalId !== null) {
    clearInterval(cooldownIntervalId);
    cooldownIntervalId = null;
  }
};

const startCooldownTicker = (set, get) => {
  stopCooldownTicker();
  if (get().cooldownSecondsLeft <= 0) return;

  cooldownIntervalId = setInterval(() => {
    const current = get().cooldownSecondsLeft;
    if (current <= 1) {
      stopCooldownTicker();
      set({ cooldownSecondsLeft: 0 });
      return;
    }
    set({ cooldownSecondsLeft: current - 1 });
  }, 1000);
};

const useRagConsultationStore = create((set, get) => ({
  quota: null,
  quotaError: null,
  isLoadingQuota: false,
  cooldownSecondsLeft: 0,
  isGuideOpen: false,

  openGuideDrawer: () => set({ isGuideOpen: true }),
  closeGuideDrawer: () => set({ isGuideOpen: false }),
  toggleGuideDrawer: () =>
    set((state) => ({ isGuideOpen: !state.isGuideOpen })),

  fetchQuota: async (signal = undefined) => {
    const token = useAuthStore.getState().token;
    set({ isLoadingQuota: true, quotaError: null });

    try {
      const data = await fetchRagQuotaStatus(token, signal);
      const cooldown = Math.max(0, Number(data?.cooldown_remaining_seconds || 0));
      set({
        quota: data,
        cooldownSecondsLeft: cooldown,
        isLoadingQuota: false,
      });
      if (cooldown > 0) {
        startCooldownTicker(set, get);
      } else {
        stopCooldownTicker();
      }
      return { success: true, data };
    } catch (error) {
      if (error?.name === "AbortError") {
        return { success: false, aborted: true };
      }
      set({
        quotaError:
          error?.message || "Unable to load consultation quota status.",
        isLoadingQuota: false,
      });
      return { success: false, error: error?.message };
    }
  },

  applyDoneQuotaUpdate: (donePayload) => {
    if (!donePayload) return;
    const prevQuota = get().quota;
    const nextRemaining =
      typeof donePayload.remaining_today === "number"
        ? donePayload.remaining_today
        : prevQuota?.remaining_today ?? 0;

    const dailyLimit = prevQuota?.daily_limit ?? nextRemaining;
    const nextUsed =
      dailyLimit >= 0 ? Math.max(0, dailyLimit - nextRemaining) : 0;

    const cooldown = Math.max(0, Number(donePayload.cooldown_seconds || 0));

    set({
      quota: prevQuota
        ? {
            ...prevQuota,
            remaining_today: nextRemaining,
            used_today: nextUsed,
            cooldown_remaining_seconds: cooldown,
          }
        : null,
      cooldownSecondsLeft: cooldown,
    });

    if (cooldown > 0) {
      startCooldownTicker(set, get);
    }
  },

  applyErrorCooldownHint: (message) => {
    if (typeof message !== "string") return;
    const match = message.match(/wait\s+(\d+)\s*s/i);
    if (!match) return;
    const secs = Number(match[1]);
    if (Number.isFinite(secs) && secs > 0) {
      set({ cooldownSecondsLeft: secs });
      startCooldownTicker(set, get);
    }
  },

  resetStore: () => {
    stopCooldownTicker();
    set({
      quota: null,
      quotaError: null,
      isLoadingQuota: false,
      cooldownSecondsLeft: 0,
      isGuideOpen: false,
    });
  },
}));

export default useRagConsultationStore;
