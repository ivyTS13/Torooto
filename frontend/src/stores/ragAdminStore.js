import { create } from "zustand";
import api from "../services/api";

const useRagAdminStore = create((set, get) => ({
  policy: null,
  documents: [],
  selectedDocumentDetail: null,
  report: null,
  isLoading: false,
  isSaving: false,
  isDocumentsLoading: false,
  isDetailLoading: false,
  isUploading: false,
  isReportLoading: false,
  isModerating: false,
  error: null,

  clearError: () => set({ error: null }),
  clearDocumentDetail: () => set({ selectedDocumentDetail: null }),

  fetchPolicy: async () => {
    set({ isLoading: true, error: null });
    try {
      const data = await api.get("/admin/rag/settings");
      set({ policy: data, isLoading: false });
      return { success: true, data };
    } catch (error) {
      const message = typeof error === "string" ? error : "Failed to load RAG rules.";
      set({ error: message, isLoading: false });
      return { success: false, error: message };
    }
  },

  updatePolicy: async (payload) => {
    set({ isSaving: true, error: null });
    try {
      const data = await api.put("/admin/rag/settings", payload);
      set({ policy: data, isSaving: false });
      return { success: true, data };
    } catch (error) {
      const message = typeof error === "string" ? error : "Failed to update RAG rules.";
      set({ error: message, isSaving: false });
      return { success: false, error: message };
    }
  },

  fetchDocuments: async (category = null, { silent = false } = {}) => {
    if (!silent) set({ isDocumentsLoading: true, error: null });
    try {
      const query = category ? `?category=${encodeURIComponent(category)}` : "";
      const data = await api.get(`/admin/rag/documents${query}`);
      set({ documents: Array.isArray(data) ? data : [], isDocumentsLoading: false });
      return { success: true, data };
    } catch (error) {
      const message = typeof error === "string" ? error : "Failed to load knowledge documents.";
      set({ error: message, isDocumentsLoading: false });
      return { success: false, error: message };
    }
  },

  fetchDocumentDetail: async (documentId) => {
    set({ isDetailLoading: true, error: null });
    try {
      const data = await api.get(`/admin/rag/documents/${documentId}`);
      set({ selectedDocumentDetail: data, isDetailLoading: false });
      return { success: true, data };
    } catch (error) {
      const message = typeof error === "string" ? error : "Failed to load chunk details.";
      set({ error: message, isDetailLoading: false });
      return { success: false, error: message };
    }
  },

  uploadDocument: async ({ title, category, deckId, file }) => {
    set({ isUploading: true, error: null });
    try {
      const formData = new FormData();
      formData.append("file", file);
      if (title?.trim()) formData.append("title", title.trim());
      formData.append("category", category);
      if (deckId) formData.append("deck_id", deckId);

      const data = await api.post("/admin/rag/documents", formData);
      const current = get().documents;
      set({
        documents: data ? [data, ...current] : current,
        isUploading: false,
      });
      return { success: true, data };
    } catch (error) {
      const message = typeof error === "string" ? error : "Failed to upload PDF document.";
      set({ error: message, isUploading: false });
      return { success: false, error: message };
    }
  },

  deleteDocument: async (documentId) => {
    set({ error: null });
    try {
      await api.delete(`/admin/rag/documents/${documentId}`);
      set((state) => ({
        documents: state.documents.filter((d) => d.document_id !== documentId),
        selectedDocumentDetail:
          state.selectedDocumentDetail?.document?.document_id === documentId
            ? null
            : state.selectedDocumentDetail,
      }));
      return { success: true };
    } catch (error) {
      const message = typeof error === "string" ? error : "Failed to delete document.";
      set({ error: message });
      return { success: false, error: message };
    }
  },

  fetchReport: async (days = 7) => {
    set({ isReportLoading: true, error: null });
    try {
      const data = await api.get(`/admin/rag/reports?days=${encodeURIComponent(days)}`);
      set({ report: data, isReportLoading: false });
      return { success: true, data };
    } catch (error) {
      const message = typeof error === "string" ? error : "Failed to load usage & security report.";
      set({ error: message, isReportLoading: false });
      return { success: false, error: message };
    }
  },

  updateUserLimit: async (userId, customDailyLimit) => {
    set({ isModerating: true, error: null });
    try {
      const updatedUser = await api.put(`/admin/rag/users/${userId}/limit`, {
        custom_daily_limit: customDailyLimit,
      });
      set((state) => ({
        isModerating: false,
        report: state.report
          ? {
              ...state.report,
              users: state.report.users.map((u) =>
                u.user_id === userId ? updatedUser : u,
              ),
            }
          : null,
      }));
      return { success: true, data: updatedUser };
    } catch (error) {
      const message = typeof error === "string" ? error : "Failed to update user daily limit.";
      set({ error: message, isModerating: false });
      return { success: false, error: message };
    }
  },

  banUser: async (userId, reason = null) => {
    set({ isModerating: true, error: null });
    try {
      const updatedUser = await api.post(`/admin/rag/users/${userId}/ban`, {
        reason: reason?.trim() || null,
      });
      set((state) => ({
        isModerating: false,
        report: state.report
          ? {
              ...state.report,
              users: state.report.users.map((u) =>
                u.user_id === userId ? updatedUser : u,
              ),
              summary: {
                ...state.report.summary,
                banned_users: state.report.users.filter((u) =>
                  u.user_id === userId ? !updatedUser.is_active : !u.is_active,
                ).length,
              },
            }
          : null,
      }));
      return { success: true, data: updatedUser };
    } catch (error) {
      const message = typeof error === "string" ? error : "Failed to suspend user account.";
      set({ error: message, isModerating: false });
      return { success: false, error: message };
    }
  },

  unbanUser: async (userId) => {
    set({ isModerating: true, error: null });
    try {
      const updatedUser = await api.post(`/admin/rag/users/${userId}/unban`, {});
      set((state) => ({
        isModerating: false,
        report: state.report
          ? {
              ...state.report,
              users: state.report.users.map((u) =>
                u.user_id === userId ? updatedUser : u,
              ),
              summary: {
                ...state.report.summary,
                banned_users: state.report.users.filter((u) =>
                  u.user_id === userId ? !updatedUser.is_active : !u.is_active,
                ).length,
              },
            }
          : null,
      }));
      return { success: true, data: updatedUser };
    } catch (error) {
      const message = typeof error === "string" ? error : "Failed to reinstate user account.";
      set({ error: message, isModerating: false });
      return { success: false, error: message };
    }
  },

  blockIp: async ({ ipHash, ipPreview = null, reason = null, expiresHours = null }) => {
    set({ isModerating: true, error: null });
    try {
      const blocked = await api.post("/admin/rag/blocked-ips", {
        ip_hash: ipHash,
        ip_preview: ipPreview || null,
        reason: reason?.trim() || null,
        expires_hours: expiresHours || null,
      });
      set((state) => {
        if (!state.report) return { isModerating: false };
        const nextBlocked = [
          blocked,
          ...state.report.blocked_ips.filter((b) => b.ip_hash !== blocked.ip_hash),
        ];
        return {
          isModerating: false,
          report: {
            ...state.report,
            blocked_ips: nextBlocked,
            ips: state.report.ips.map((ip) =>
              ip.ip_hash === blocked.ip_hash
                ? {
                    ...ip,
                    is_blocked: true,
                    block_reason: blocked.reason,
                    block_expires_at: blocked.expires_at,
                  }
                : ip,
            ),
            summary: {
              ...state.report.summary,
              active_blocked_ips: nextBlocked.length,
            },
          },
        };
      });
      return { success: true, data: blocked };
    } catch (error) {
      const message = typeof error === "string" ? error : "Failed to block network address.";
      set({ error: message, isModerating: false });
      return { success: false, error: message };
    }
  },

  unblockIp: async (ipHash) => {
    set({ isModerating: true, error: null });
    try {
      await api.delete(`/admin/rag/blocked-ips/${encodeURIComponent(ipHash)}`);
      set((state) => {
        if (!state.report) return { isModerating: false };
        const nextBlocked = state.report.blocked_ips.filter((b) => b.ip_hash !== ipHash);
        return {
          isModerating: false,
          report: {
            ...state.report,
            blocked_ips: nextBlocked,
            ips: state.report.ips.map((ip) =>
              ip.ip_hash === ipHash
                ? {
                    ...ip,
                    is_blocked: false,
                    block_reason: null,
                    block_expires_at: null,
                  }
                : ip,
            ),
            summary: {
              ...state.report.summary,
              active_blocked_ips: nextBlocked.length,
            },
          },
        };
      });
      return { success: true };
    } catch (error) {
      const message = typeof error === "string" ? error : "Failed to unblock network address.";
      set({ error: message, isModerating: false });
      return { success: false, error: message };
    }
  },
}));

export default useRagAdminStore;
