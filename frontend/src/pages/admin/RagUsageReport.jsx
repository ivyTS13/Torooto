import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, X } from "lucide-react";
import useRagAdminStore from "../../stores/ragAdminStore";
import useLocaleStore from "../../stores/localeStore";
import { t } from "../../i18n/translations";

const WINDOW_OPTIONS = [
  { days: 1, labelKey: "adminReports.window1" },
  { days: 7, labelKey: "adminReports.window7" },
  { days: 30, labelKey: "adminReports.window30" },
];

const USER_FILTERS = [
  { key: "all", labelKey: "adminReports.filterAll" },
  { key: "flagged", labelKey: "adminReports.filterFlagged" },
  { key: "banned", labelKey: "adminReports.filterBanned" },
  { key: "custom", labelKey: "adminReports.filterCustom" },
];

function formatTokens(n) {
  return Number(n || 0).toLocaleString();
}

function formatUsd(amount) {
  const val = Number(amount || 0);
  if (val === 0) return "$0.00";
  if (val < 0.01) return `$${val.toFixed(4)}`;
  return `$${val.toFixed(2)}`;
}

function formatDate(iso, locale) {
  if (!iso) return "—";
  const intlLocale =
    locale === "zh-TW" ? "zh-TW" : locale === "vi" ? "vi-VN" : undefined;
  return new Date(iso).toLocaleString(intlLocale, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function RiskFlagList({ flags, locale }) {
  if (!flags || flags.length === 0) {
    return (
      <span className="font-sans text-xs text-muted">
        {t(locale, "adminReports.normalSignal")}
      </span>
    );
  }

  return (
    <div className="flex flex-wrap gap-1.5">
      {flags.map((flag) => (
        <span
          key={flag}
          className="inline-block border border-carmine/30 bg-carmine/[0.08] px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-carmine"
        >
          {t(locale, `adminReports.riskFlags.${flag}`) !==
          `adminReports.riskFlags.${flag}`
            ? t(locale, `adminReports.riskFlags.${flag}`)
            : flag}
        </span>
      ))}
    </div>
  );
}

export default function RagUsageReport() {
  const locale = useLocaleStore((s) => s.locale);
  const report = useRagAdminStore((s) => s.report);
  const isReportLoading = useRagAdminStore((s) => s.isReportLoading);
  const isModerating = useRagAdminStore((s) => s.isModerating);
  const error = useRagAdminStore((s) => s.error);
  const fetchReport = useRagAdminStore((s) => s.fetchReport);
  const updateUserLimit = useRagAdminStore((s) => s.updateUserLimit);
  const banUser = useRagAdminStore((s) => s.banUser);
  const unbanUser = useRagAdminStore((s) => s.unbanUser);
  const blockIp = useRagAdminStore((s) => s.blockIp);
  const unblockIp = useRagAdminStore((s) => s.unblockIp);
  const clearError = useRagAdminStore((s) => s.clearError);

  const [windowDays, setWindowDays] = useState(7);
  const [activeTab, setActiveTab] = useState("users");
  const [userFilter, setUserFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [limitDrafts, setLimitDrafts] = useState({});
  const [notice, setNotice] = useState(null);

  const [banTarget, setBanTarget] = useState(null);
  const [banReason, setBanReason] = useState("");

  const [blockTarget, setBlockTarget] = useState(null);
  const [blockReason, setBlockReason] = useState("");
  const [blockExpiryHours, setBlockExpiryHours] = useState("168");

  const [manualIpHash, setManualIpHash] = useState("");
  const [manualIpPreview, setManualIpPreview] = useState("");
  const [manualIpReason, setManualIpReason] = useState("");

  useEffect(() => {
    fetchReport(windowDays);
  }, [windowDays, fetchReport]);

  useEffect(() => {
    if (!banTarget && !blockTarget) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && !isModerating) {
        setBanTarget(null);
        setBlockTarget(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [banTarget, blockTarget, isModerating]);

  const summary = report?.summary;
  const users = useMemo(() => report?.users || [], [report]);
  const ips = useMemo(() => report?.ips || [], [report]);
  const blockedIps = useMemo(() => report?.blocked_ips || [], [report]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (userFilter === "flagged" && (!u.risk_flags || u.risk_flags.length === 0))
        return false;
      if (userFilter === "banned" && u.is_active) return false;
      if (userFilter === "custom" && u.custom_daily_rag_limit === null)
        return false;
      if (!q) return true;
      return (
        u.email.toLowerCase().includes(q) ||
        (u.name || "").toLowerCase().includes(q)
      );
    });
  }, [users, userFilter, searchQuery]);

  const handleSaveLimit = async (userRow) => {
    setNotice(null);
    const rawDraft =
      limitDrafts[userRow.user_id] ??
      (userRow.custom_daily_rag_limit !== null &&
      userRow.custom_daily_rag_limit !== undefined
        ? String(userRow.custom_daily_rag_limit)
        : "");
    const parsed = rawDraft === "" ? null : parseInt(rawDraft, 10);
    if (parsed !== null && (Number.isNaN(parsed) || parsed < 0 || parsed > 500)) {
      return;
    }
    const res = await updateUserLimit(userRow.user_id, parsed);
    if (res.success) {
      setNotice(
        parsed === null
          ? t(locale, "adminReports.noticeResetLimit", { email: userRow.email })
          : t(locale, "adminReports.noticeUpdatedLimit", {
              email: userRow.email,
              limit: parsed,
            }),
      );
    }
  };

  const handleResetLimit = async (userRow) => {
    setNotice(null);
    const res = await updateUserLimit(userRow.user_id, null);
    if (res.success) {
      setLimitDrafts((prev) => {
        const next = { ...prev };
        delete next[userRow.user_id];
        return next;
      });
      setNotice(
        t(locale, "adminReports.noticeResetLimit", { email: userRow.email }),
      );
    }
  };

  const handleConfirmBan = async (e) => {
    e.preventDefault();
    if (!banTarget) return;
    setNotice(null);
    const res = await banUser(banTarget.user_id, banReason);
    if (res.success) {
      setNotice(
        t(locale, "adminReports.noticeSuspended", { email: banTarget.email }),
      );
      setBanTarget(null);
      setBanReason("");
    }
  };

  const handleUnban = async (userRow) => {
    setNotice(null);
    const res = await unbanUser(userRow.user_id);
    if (res.success) {
      setNotice(
        t(locale, "adminReports.noticeReinstated", { email: userRow.email }),
      );
    }
  };

  const handleConfirmBlockIp = async (e) => {
    e.preventDefault();
    if (!blockTarget) return;
    setNotice(null);
    const hours = blockExpiryHours ? parseInt(blockExpiryHours, 10) : null;
    const res = await blockIp({
      ipHash: blockTarget.ip_hash,
      ipPreview: blockTarget.ip_preview,
      reason: blockReason,
      expiresHours: Number.isFinite(hours) ? hours : null,
    });
    if (res.success) {
      setNotice(
        t(locale, "adminReports.noticeBlockedIp", {
          preview: blockTarget.ip_preview,
        }),
      );
      setBlockTarget(null);
      setBlockReason("");
    }
  };

  const handleUnblockIp = async (ipHash, label) => {
    setNotice(null);
    const res = await unblockIp(ipHash);
    if (res.success) {
      setNotice(
        t(locale, "adminReports.noticeUnblockedIp", { label: label || ipHash }),
      );
    }
  };

  const handleManualBlockSubmit = async (e) => {
    e.preventDefault();
    if (!manualIpHash.trim()) return;
    setNotice(null);
    const res = await blockIp({
      ipHash: manualIpHash.trim(),
      ipPreview: manualIpPreview.trim() || null,
      reason: manualIpReason.trim() || null,
      expiresHours: null,
    });
    if (res.success) {
      setManualIpHash("");
      setManualIpPreview("");
      setManualIpReason("");
      setNotice(t(locale, "adminReports.noticeBlockedHash"));
    }
  };

  return (
    <div className="w-full flex-1 flex flex-col font-sans text-ink">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 px-5 sm:px-6 lg:px-8 py-5 border-b border-ink/10">
        <div>
          <h1 className="font-serif text-3xl font-normal text-ink">
            {t(locale, "adminReports.title")}
          </h1>
          <p className="text-sm text-umber mt-0.5">
            {t(locale, "adminReports.subtitle")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="group"
            aria-label={t(locale, "adminReports.timeWindowAria")}
            className="inline-flex border border-ink/15 bg-surface divide-x divide-ink/12"
          >
            {WINDOW_OPTIONS.map((opt) => (
              <button
                key={opt.days}
                type="button"
                onClick={() => setWindowDays(opt.days)}
                className={`px-3 py-1.5 text-xs font-medium transition-colors ${
                  windowDays === opt.days
                    ? "bg-ink text-canvas"
                    : "text-umber hover:text-ink"
                }`}
              >
                {t(locale, opt.labelKey)}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => fetchReport(windowDays)}
            disabled={isReportLoading}
            className="border border-ink/18 bg-surface hover:bg-stone px-3 py-1.5 text-xs font-medium text-ink transition-colors disabled:opacity-50"
          >
            {isReportLoading
              ? t(locale, "adminReports.refreshing")
              : t(locale, "adminReports.refresh")}
          </button>

          <Link
            to="/admin/rag/settings"
            className="border border-ink/18 bg-surface hover:bg-stone px-3.5 py-1.5 text-xs font-medium text-ink transition-colors"
          >
            {t(locale, "adminReports.aiRulesLink")}
          </Link>
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className="border-b border-carmine/25 bg-carmine/[0.08] px-5 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-4 text-sm text-carmine"
        >
          <span>{error}</span>
          <button
            type="button"
            aria-label={t(locale, "adminReports.dismissErrorAria")}
            onClick={clearError}
            className="text-umber hover:text-ink p-1"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="border-b border-ink/10 bg-stone/70 px-5 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-4 text-sm text-ink"
        >
          <span>{notice}</span>
          <button
            type="button"
            aria-label={t(locale, "adminReports.dismissNoticeAria")}
            onClick={() => setNotice(null)}
            className="text-umber hover:text-ink p-1"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Flush 4-Cell KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 border-b border-ink/10 divide-y lg:divide-y-0 lg:divide-x divide-ink/10">
        <div className="px-5 sm:px-6 lg:px-8 py-4">
          <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-umber">
            {t(locale, "adminReports.kpiTotalTokens", { days: windowDays })}
          </div>
          <div className="mt-1 font-mono text-2xl text-ink tabular-nums">
            {formatTokens(summary?.total_tokens)}
          </div>
          <div className="mt-1 font-mono text-[11px] text-umber tabular-nums">
            {t(locale, "adminReports.kpiInOut", {
              inCount: formatTokens(summary?.total_input_tokens),
              outCount: formatTokens(summary?.total_output_tokens),
            })}
          </div>
        </div>

        <div className="px-5 sm:px-6 lg:px-8 py-4">
          <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-umber">
            {t(locale, "adminReports.kpiEstCost")}
          </div>
          <div className="mt-1 font-mono text-2xl text-bronze tabular-nums">
            {formatUsd(summary?.estimated_cost_usd)}
          </div>
          <div className="mt-1 font-mono text-[11px] text-umber tabular-nums">
            {t(locale, "adminReports.kpiDefaultLimit", {
              limit: summary?.default_daily_limit ?? 3,
            })}
          </div>
        </div>

        <div className="px-5 sm:px-6 lg:px-8 py-4">
          <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-umber">
            {t(locale, "adminReports.kpiConsultations")}
          </div>
          <div className="mt-1 font-mono text-2xl text-ink tabular-nums">
            {summary?.total_requests ?? 0}
          </div>
          <div className="mt-1 font-mono text-[11px] text-umber tabular-nums">
            {t(locale, "adminReports.kpiBreakdown", {
              live: summary?.live_requests ?? 0,
              cached: summary?.cached_requests ?? 0,
              failed: summary?.failed_requests ?? 0,
            })}
          </div>
        </div>

        <div className="px-5 sm:px-6 lg:px-8 py-4">
          <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-umber">
            {t(locale, "adminReports.kpiSecurity")}
          </div>
          <div className="mt-1 font-mono text-2xl text-ink tabular-nums">
            {(summary?.suspicious_user_count ?? 0) + (summary?.suspicious_ip_count ?? 0)}{" "}
            <span className="text-xs font-sans text-umber">
              {t(locale, "adminReports.flaggedWord")}
            </span>
          </div>
          <div className="mt-1 font-mono text-[11px] text-umber tabular-nums">
            {t(locale, "adminReports.kpiModCounts", {
              banned: summary?.banned_users ?? 0,
              blocked: summary?.active_blocked_ips ?? 0,
            })}
          </div>
        </div>
      </section>

      {/* Flush Tab Strip */}
      <div className="flex items-center gap-4 sm:gap-6 px-4 sm:px-6 lg:px-8 border-b border-ink/10 overflow-x-auto no-scrollbar">
        {[
          {
            key: "users",
            label: t(locale, "adminReports.tabUsers", { count: users.length }),
          },
          {
            key: "ips",
            label: t(locale, "adminReports.tabIps", { count: ips.length }),
          },
          {
            key: "blocked",
            label: t(locale, "adminReports.tabBlocked", {
              count: blockedIps.length,
            }),
          },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`py-3 text-xs font-medium border-b-2 whitespace-nowrap shrink-0 transition-colors ${
              activeTab === tab.key
                ? "border-ink text-ink"
                : "border-transparent text-umber hover:text-ink"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {isReportLoading && !report ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3 text-umber">
          <Loader2 size={22} className="animate-spin text-ink" />
          <span className="font-mono text-xs uppercase tracking-widest">
            {t(locale, "adminReports.loading")}
          </span>
        </div>
      ) : null}

      {/* Tab 1: Top Users & Limits */}
      {activeTab === "users" && report && (
        <section className="flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 sm:px-6 lg:px-8 py-3.5 border-b border-ink/10 bg-panel">
            <div className="flex flex-wrap gap-3">
              {USER_FILTERS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setUserFilter(f.key)}
                  className={`text-xs transition-colors ${
                    userFilter === f.key
                      ? "font-semibold text-ink underline underline-offset-4"
                      : "text-umber hover:text-ink"
                  }`}
                >
                  {t(locale, f.labelKey)}
                </button>
              ))}
            </div>

            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t(locale, "adminReports.searchPlaceholder")}
              className="w-full sm:w-64 border-b border-ink/20 bg-transparent py-1 text-base md:text-sm text-ink placeholder:text-muted focus:border-ink focus:outline-none"
            />
          </div>

          <div className="md:overflow-x-auto">
            <table className="block md:table w-full text-left border-collapse text-sm">
              <thead className="hidden md:table-header-group">
                <tr className="border-b border-ink/10 font-mono text-[10px] uppercase tracking-[0.12em] text-umber">
                  <th className="py-3 px-5 lg:px-8 font-medium">
                    {t(locale, "adminReports.colAccount")}
                  </th>
                  <th className="py-3 px-4 font-medium">
                    {t(locale, "adminReports.colTokens")}
                  </th>
                  <th className="py-3 px-4 font-medium">
                    {t(locale, "adminReports.colCost")}
                  </th>
                  <th className="py-3 px-4 font-medium">
                    {t(locale, "adminReports.colCalls")}
                  </th>
                  <th className="py-3 px-4 font-medium">
                    {t(locale, "adminReports.colDailyLimit")}
                  </th>
                  <th className="py-3 px-4 font-medium">
                    {t(locale, "adminReports.colSignals")}
                  </th>
                  <th className="py-3 px-5 lg:px-8 font-medium text-right">
                    {t(locale, "adminReports.colAction")}
                  </th>
                </tr>
              </thead>
              <tbody className="block md:table-row-group divide-y divide-ink/08">
                {filteredUsers.length === 0 ? (
                  <tr className="block md:table-row">
                    <td
                      colSpan={7}
                      className="block md:table-cell py-12 px-5 text-center text-sm text-umber"
                    >
                      {t(locale, "adminReports.emptyUsers")}
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((u) => {
                    const draftValue =
                      limitDrafts[u.user_id] ??
                      (u.custom_daily_rag_limit !== null &&
                      u.custom_daily_rag_limit !== undefined
                        ? String(u.custom_daily_rag_limit)
                        : "");
                    return (
                      <tr
                        key={u.user_id}
                        className="block md:table-row px-5 py-4 md:p-0 space-y-2.5 md:space-y-0 hover:bg-stone/50 md:align-top"
                      >
                        <td className="block md:table-cell md:py-3.5 md:px-5 lg:px-8">
                          <div className="font-medium text-ink break-words">
                            {u.email}
                          </div>
                          <div className="mt-0.5 text-xs text-umber flex flex-wrap gap-2">
                            {u.name && <span>{u.name}</span>}
                            {u.is_superuser && (
                              <span className="font-mono text-bronze">
                                {t(locale, "adminReports.adminTag")}
                              </span>
                            )}
                            {!u.is_active && (
                              <span className="font-mono text-carmine">
                                {t(locale, "adminReports.suspendedTag")}
                                {u.ban_reason ? ` (${u.ban_reason})` : ""}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="flex items-baseline justify-between gap-3 md:table-cell md:py-3.5 md:px-4 font-mono tabular-nums">
                          <span className="md:hidden text-[10px] uppercase tracking-[0.12em] text-umber">
                            {t(locale, "adminReports.colTokens")}
                          </span>
                          <div className="text-right md:text-left">
                            <div className="text-ink">
                              {formatTokens(u.total_tokens)}
                            </div>
                            <div className="text-[11px] text-umber">
                              {formatTokens(u.input_tokens)} in /{" "}
                              {formatTokens(u.output_tokens)} out
                            </div>
                          </div>
                        </td>
                        <td className="flex items-baseline justify-between gap-3 md:table-cell md:py-3.5 md:px-4 font-mono tabular-nums text-bronze">
                          <span className="md:hidden text-[10px] uppercase tracking-[0.12em] text-umber">
                            {t(locale, "adminReports.colCost")}
                          </span>
                          <span>{formatUsd(u.estimated_cost_usd)}</span>
                        </td>
                        <td className="flex items-baseline justify-between gap-3 md:table-cell md:py-3.5 md:px-4 font-mono tabular-nums">
                          <span className="md:hidden text-[10px] uppercase tracking-[0.12em] text-umber">
                            {t(locale, "adminReports.mobileCalls")}
                          </span>
                          <div className="text-right md:text-left">
                            <div className="text-ink">
                              {u.requests_today} / {u.effective_daily_limit}{" "}
                              <span className="text-umber">
                                {t(locale, "adminReports.todayWord")}
                              </span>
                            </div>
                            <div className="text-[11px] text-umber">
                              {u.total_requests} {t(locale, "adminReports.totalWord")} (
                              {t(locale, "adminReports.ipsCount", {
                                count: u.distinct_ip_count,
                              })}
                              {u.failed_requests > 0
                                ? ` · ${t(locale, "adminReports.errShort", {
                                    count: u.failed_requests,
                                  })}`
                                : ""}
                              )
                            </div>
                          </div>
                        </td>
                        <td className="flex items-center justify-between gap-3 md:table-cell md:py-3.5 md:px-4">
                          <span className="md:hidden font-mono text-[10px] uppercase tracking-[0.12em] text-umber">
                            {t(locale, "adminReports.colDailyLimit")}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min={0}
                              max={500}
                              aria-label={t(locale, "adminReports.limitInputAria", {
                                email: u.email,
                              })}
                              placeholder={String(
                                summary?.default_daily_limit ?? 3,
                              )}
                              value={draftValue}
                              onChange={(e) =>
                                setLimitDrafts((prev) => ({
                                  ...prev,
                                  [u.user_id]: e.target.value,
                                }))
                              }
                              className="w-16 border border-ink/18 bg-surface px-2 py-1 font-mono text-base md:text-xs tabular-nums text-ink focus:border-ink focus:outline-none"
                            />
                            <button
                              type="button"
                              disabled={isModerating}
                              onClick={() => handleSaveLimit(u)}
                              className="border border-ink/20 bg-surface hover:bg-ink hover:text-canvas px-2.5 py-1 text-xs font-medium text-ink transition-colors disabled:opacity-45"
                            >
                              {t(locale, "adminReports.save")}
                            </button>
                            {u.custom_daily_rag_limit !== null && (
                              <button
                                type="button"
                                disabled={isModerating}
                                onClick={() => handleResetLimit(u)}
                                className="text-xs text-umber hover:text-ink px-1"
                              >
                                {t(locale, "adminReports.reset")}
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="flex items-center justify-between gap-3 md:table-cell md:py-3.5 md:px-4">
                          <span className="md:hidden font-mono text-[10px] uppercase tracking-[0.12em] text-umber">
                            {t(locale, "adminReports.colSignals")}
                          </span>
                          <RiskFlagList flags={u.risk_flags} locale={locale} />
                        </td>
                        <td className="flex items-center justify-between gap-3 pt-1 md:pt-0 md:table-cell md:py-3.5 md:px-5 lg:px-8 md:text-right whitespace-nowrap">
                          <span className="md:hidden font-mono text-[10px] uppercase tracking-[0.12em] text-umber">
                            {t(locale, "adminReports.colAction")}
                          </span>
                          {u.is_superuser ? (
                            <span className="font-mono text-[11px] text-muted">
                              {t(locale, "adminReports.protected")}
                            </span>
                          ) : u.is_active ? (
                            <button
                              type="button"
                              disabled={isModerating}
                              onClick={() => {
                                setBanTarget(u);
                                setBanReason("");
                              }}
                              className="border border-carmine/40 bg-surface hover:bg-danger-bg hover:text-white px-2.5 py-1 text-xs font-medium text-carmine transition-colors disabled:opacity-45"
                            >
                              {t(locale, "adminReports.ban")}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isModerating}
                              onClick={() => handleUnban(u)}
                              className="border border-sage/40 bg-surface hover:bg-sage hover:text-canvas px-2.5 py-1 text-xs font-medium text-sage transition-colors disabled:opacity-45"
                            >
                              {t(locale, "adminReports.unban")}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Tab 2: IP & Abuse Signals */}
      {activeTab === "ips" && report && (
        <section className="md:overflow-x-auto">
          <table className="block md:table w-full text-left border-collapse text-sm">
            <thead className="hidden md:table-header-group">
              <tr className="border-b border-ink/10 font-mono text-[10px] uppercase tracking-[0.12em] text-umber">
                <th className="py-3 px-5 lg:px-8 font-medium">
                  {t(locale, "adminReports.colMaskedIp")}
                </th>
                <th className="py-3 px-4 font-medium">
                  {t(locale, "adminReports.colAccounts")}
                </th>
                <th className="py-3 px-4 font-medium">
                  {t(locale, "adminReports.colRequests")}
                </th>
                <th className="py-3 px-4 font-medium">
                  {t(locale, "adminReports.colTokensCost")}
                </th>
                <th className="py-3 px-4 font-medium">
                  {t(locale, "adminReports.colLastSeen")}
                </th>
                <th className="py-3 px-4 font-medium">
                  {t(locale, "adminReports.colSignals")}
                </th>
                <th className="py-3 px-5 lg:px-8 font-medium text-right">
                  {t(locale, "adminReports.colAction")}
                </th>
              </tr>
            </thead>
            <tbody className="block md:table-row-group divide-y divide-ink/08">
              {ips.length === 0 ? (
                <tr className="block md:table-row">
                  <td
                    colSpan={7}
                    className="block md:table-cell py-12 px-5 text-center text-sm text-umber"
                  >
                    {t(locale, "adminReports.emptyIps")}
                  </td>
                </tr>
              ) : (
                ips.map((ip) => (
                  <tr
                    key={ip.ip_hash}
                    className="block md:table-row px-5 py-4 md:p-0 space-y-2 md:space-y-0 hover:bg-stone/50 md:align-top"
                  >
                    <td className="block md:table-cell md:py-3.5 md:px-5 lg:px-8">
                      <div className="font-mono text-ink">
                        {ip.ip_preview}
                      </div>
                      <div className="font-mono text-[11px] text-umber break-all md:break-normal">
                        {ip.ip_hash.slice(0, 14)}…
                        {ip.is_blocked && (
                          <span className="ml-2 text-carmine">
                            {t(locale, "adminReports.blockedTag")}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="flex items-baseline justify-between gap-3 md:table-cell md:py-3.5 md:px-4 font-mono tabular-nums text-ink">
                      <span className="md:hidden text-[10px] uppercase tracking-[0.12em] text-umber">
                        {t(locale, "adminReports.colAccounts")}
                      </span>
                      <span>{ip.distinct_user_count}</span>
                    </td>
                    <td className="flex items-baseline justify-between gap-3 md:table-cell md:py-3.5 md:px-4 font-mono tabular-nums">
                      <span className="md:hidden text-[10px] uppercase tracking-[0.12em] text-umber">
                        {t(locale, "adminReports.colRequests")}
                      </span>
                      <span>
                        <span className="text-ink">{ip.total_requests}</span>
                        {ip.failed_requests > 0 && (
                          <span className="text-xs text-carmine ml-1.5">
                            (
                            {t(locale, "adminReports.errShort", {
                              count: ip.failed_requests,
                            })}
                            )
                          </span>
                        )}
                      </span>
                    </td>
                    <td className="flex items-baseline justify-between gap-3 md:table-cell md:py-3.5 md:px-4 font-mono tabular-nums">
                      <span className="md:hidden text-[10px] uppercase tracking-[0.12em] text-umber">
                        {t(locale, "adminReports.mobileTokensCost")}
                      </span>
                      <div className="text-right md:text-left">
                        <div className="text-ink">
                          {formatTokens(ip.total_tokens)}
                        </div>
                        <div className="text-[11px] text-bronze">
                          {formatUsd(ip.estimated_cost_usd)}
                        </div>
                      </div>
                    </td>
                    <td className="flex items-baseline justify-between gap-3 md:table-cell md:py-3.5 md:px-4 font-mono text-xs text-umber whitespace-nowrap">
                      <span className="md:hidden text-[10px] uppercase tracking-[0.12em] text-umber">
                        {t(locale, "adminReports.colLastSeen")}
                      </span>
                      <span>{formatDate(ip.last_seen_utc, locale)}</span>
                    </td>
                    <td className="flex items-center justify-between gap-3 md:table-cell md:py-3.5 md:px-4">
                      <span className="md:hidden font-mono text-[10px] uppercase tracking-[0.12em] text-umber">
                        {t(locale, "adminReports.colSignals")}
                      </span>
                      <RiskFlagList flags={ip.risk_flags} locale={locale} />
                    </td>
                    <td className="flex items-center justify-between gap-3 pt-1 md:pt-0 md:table-cell md:py-3.5 md:px-5 lg:px-8 md:text-right whitespace-nowrap">
                      <span className="md:hidden font-mono text-[10px] uppercase tracking-[0.12em] text-umber">
                        {t(locale, "adminReports.colAction")}
                      </span>
                      {ip.is_blocked ? (
                        <button
                          type="button"
                          disabled={isModerating}
                          onClick={() => handleUnblockIp(ip.ip_hash, ip.ip_preview)}
                          className="border border-sage/40 bg-surface hover:bg-sage hover:text-canvas px-2.5 py-1 text-xs font-medium text-sage transition-colors"
                        >
                          {t(locale, "adminReports.unblock")}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isModerating}
                          onClick={() => {
                            setBlockTarget(ip);
                            setBlockReason("");
                            setBlockExpiryHours("168");
                          }}
                          className="border border-carmine/40 bg-surface hover:bg-danger-bg hover:text-white px-2.5 py-1 text-xs font-medium text-carmine transition-colors"
                        >
                          {t(locale, "adminReports.blockIp")}
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </section>
      )}

      {/* Tab 3: Blocked IPs */}
      {activeTab === "blocked" && report && (
        <section className="flex flex-col">
          <div className="md:overflow-x-auto">
            <table className="block md:table w-full text-left border-collapse text-sm">
              <thead className="hidden md:table-header-group">
                <tr className="border-b border-ink/10 font-mono text-[10px] uppercase tracking-[0.12em] text-umber">
                  <th className="py-3 px-5 lg:px-8 font-medium">
                    {t(locale, "adminReports.colMaskedIp")}
                  </th>
                  <th className="py-3 px-4 font-medium">
                    {t(locale, "adminReports.colReason")}
                  </th>
                  <th className="py-3 px-4 font-medium">
                    {t(locale, "adminReports.colBlockedOn")}
                  </th>
                  <th className="py-3 px-4 font-medium">
                    {t(locale, "adminReports.colExpires")}
                  </th>
                  <th className="py-3 px-5 lg:px-8 font-medium text-right">
                    {t(locale, "adminReports.colAction")}
                  </th>
                </tr>
              </thead>
              <tbody className="block md:table-row-group divide-y divide-ink/08">
                {blockedIps.length === 0 ? (
                  <tr className="block md:table-row">
                    <td
                      colSpan={5}
                      className="block md:table-cell py-12 px-5 text-center text-sm text-umber"
                    >
                      {t(locale, "adminReports.emptyBlocked")}
                    </td>
                  </tr>
                ) : (
                  blockedIps.map((b) => (
                    <tr
                      key={b.blocked_ip_id}
                      className="block md:table-row px-5 py-4 md:p-0 space-y-2 md:space-y-0 hover:bg-stone/50"
                    >
                      <td className="block md:table-cell md:py-3.5 md:px-5 lg:px-8">
                        <div className="font-mono text-ink">
                          {b.ip_preview}
                        </div>
                        <div className="font-mono text-[11px] text-umber break-all">
                          {b.ip_hash}
                        </div>
                      </td>
                      <td className="flex items-baseline justify-between gap-3 md:table-cell md:py-3.5 md:px-4 text-umber">
                        <span className="md:hidden font-mono text-[10px] uppercase tracking-[0.12em] text-umber">
                          {t(locale, "adminReports.colReason")}
                        </span>
                        <span className="text-right md:text-left">
                          {b.reason || "—"}
                        </span>
                      </td>
                      <td className="flex items-baseline justify-between gap-3 md:table-cell md:py-3.5 md:px-4 font-mono text-xs text-umber whitespace-nowrap">
                        <span className="md:hidden text-[10px] uppercase tracking-[0.12em] text-umber">
                          {t(locale, "adminReports.colBlockedOn")}
                        </span>
                        <span>{formatDate(b.created_at, locale)}</span>
                      </td>
                      <td className="flex items-baseline justify-between gap-3 md:table-cell md:py-3.5 md:px-4 font-mono text-xs text-umber whitespace-nowrap">
                        <span className="md:hidden text-[10px] uppercase tracking-[0.12em] text-umber">
                          {t(locale, "adminReports.colExpires")}
                        </span>
                        <span>
                          {b.expires_at
                            ? formatDate(b.expires_at, locale)
                            : t(locale, "adminReports.permanent")}
                        </span>
                      </td>
                      <td className="flex items-center justify-between gap-3 pt-1 md:pt-0 md:table-cell md:py-3.5 md:px-5 lg:px-8 md:text-right">
                        <span className="md:hidden font-mono text-[10px] uppercase tracking-[0.12em] text-umber">
                          {t(locale, "adminReports.colAction")}
                        </span>
                        <button
                          type="button"
                          disabled={isModerating}
                          onClick={() => handleUnblockIp(b.ip_hash, b.ip_preview)}
                          className="border border-sage/40 bg-surface hover:bg-sage hover:text-canvas px-2.5 py-1 text-xs font-medium text-sage transition-colors"
                        >
                          {t(locale, "adminReports.unblock")}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <form
            onSubmit={handleManualBlockSubmit}
            className="border-t border-ink/10 bg-panel px-5 sm:px-6 lg:px-8 py-5 space-y-3"
          >
            <h2 className="font-serif text-lg font-medium text-ink">
              {t(locale, "adminReports.manualHeading")}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 max-w-4xl">
              <input
                type="text"
                required
                placeholder={t(locale, "adminReports.manualHashPlaceholder")}
                value={manualIpHash}
                onChange={(e) => setManualIpHash(e.target.value)}
                className="border border-ink/18 bg-surface px-3 py-2 font-mono text-base md:text-xs text-ink placeholder:text-muted focus:border-ink focus:outline-none"
              />
              <input
                type="text"
                placeholder={t(locale, "adminReports.manualPreviewPlaceholder")}
                value={manualIpPreview}
                onChange={(e) => setManualIpPreview(e.target.value)}
                className="border border-ink/18 bg-surface px-3 py-2 text-base md:text-xs text-ink placeholder:text-muted focus:border-ink focus:outline-none"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder={t(locale, "adminReports.manualReasonPlaceholder")}
                  value={manualIpReason}
                  onChange={(e) => setManualIpReason(e.target.value)}
                  className="flex-1 border border-ink/18 bg-surface px-3 py-2 text-base md:text-xs text-ink placeholder:text-muted focus:border-ink focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isModerating || !manualIpHash.trim()}
                  className="bg-danger-bg hover:bg-danger-hover px-3.5 py-2 text-xs font-medium text-white transition-colors disabled:opacity-45"
                >
                  {t(locale, "adminReports.blockBtn")}
                </button>
              </div>
            </div>
          </form>
        </section>
      )}

      {/* Ban User Modal */}
      {banTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ban-modal-title"
          onClick={() => !isModerating && setBanTarget(null)}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/45 dark:bg-black/70 backdrop-blur-xs px-4"
        >
          <form
            onSubmit={handleConfirmBan}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md border border-ink/15 bg-canvas p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="ban-modal-title"
                  className="font-serif text-xl font-medium text-ink"
                >
                  {t(locale, "adminReports.banTitle")}
                </h2>
                <p className="text-xs text-umber mt-1">
                  {t(locale, "adminReports.banDescPrefix")}{" "}
                  <span className="text-ink font-medium">{banTarget.email}</span>.
                </p>
              </div>
              <button
                type="button"
                aria-label={t(locale, "adminReports.closeModalAria")}
                onClick={() => setBanTarget(null)}
                className="text-umber hover:text-ink"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="ban-reason-input"
                className="block text-xs font-medium text-ink"
              >
                {t(locale, "adminReports.banReasonLabel")}
              </label>
              <input
                id="ban-reason-input"
                type="text"
                maxLength={300}
                value={banReason}
                onChange={(e) => setBanReason(e.target.value)}
                placeholder={t(locale, "adminReports.banReasonPlaceholder")}
                className="w-full border border-ink/18 bg-surface px-3 py-2 text-base md:text-sm text-ink placeholder:text-muted focus:border-ink focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setBanTarget(null)}
                className="border border-ink/18 bg-surface px-3.5 py-1.5 text-xs text-ink hover:bg-stone"
              >
                {t(locale, "adminReports.cancel")}
              </button>
              <button
                type="submit"
                disabled={isModerating}
                className="bg-danger-bg hover:bg-danger-hover px-4 py-1.5 text-xs font-medium text-white disabled:opacity-45"
              >
                {t(locale, "adminReports.confirmSuspend")}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Block IP Modal */}
      {blockTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="block-ip-modal-title"
          onClick={() => !isModerating && setBlockTarget(null)}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/45 dark:bg-black/70 backdrop-blur-xs px-4"
        >
          <form
            onSubmit={handleConfirmBlockIp}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md border border-ink/15 bg-canvas p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="block-ip-modal-title"
                  className="font-serif text-xl font-medium text-ink"
                >
                  {t(locale, "adminReports.blockTitle")}
                </h2>
                <p className="text-xs text-umber mt-1 font-mono">
                  {blockTarget.ip_preview} (
                  {t(locale, "adminReports.blockAccountsCount", {
                    count: blockTarget.distinct_user_count,
                  })}
                  )
                </p>
              </div>
              <button
                type="button"
                aria-label={t(locale, "adminReports.closeModalAria")}
                onClick={() => setBlockTarget(null)}
                className="text-umber hover:text-ink"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="block-expiry-select"
                className="block text-xs font-medium text-ink"
              >
                {t(locale, "adminReports.durationLabel")}
              </label>
              <select
                id="block-expiry-select"
                value={blockExpiryHours}
                onChange={(e) => setBlockExpiryHours(e.target.value)}
                className="w-full border border-ink/18 bg-surface px-3 py-2 text-base md:text-sm text-ink focus:border-ink focus:outline-none"
              >
                <option value="24">{t(locale, "adminReports.hours24")}</option>
                <option value="168">{t(locale, "adminReports.days7")}</option>
                <option value="720">{t(locale, "adminReports.days30")}</option>
                <option value="">{t(locale, "adminReports.permanent")}</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="block-reason-input"
                className="block text-xs font-medium text-ink"
              >
                {t(locale, "adminReports.blockReasonLabel")}
              </label>
              <input
                id="block-reason-input"
                type="text"
                maxLength={300}
                value={blockReason}
                onChange={(e) => setBlockReason(e.target.value)}
                placeholder={t(locale, "adminReports.blockReasonPlaceholder")}
                className="w-full border border-ink/18 bg-surface px-3 py-2 text-base md:text-sm text-ink placeholder:text-muted focus:border-ink focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setBlockTarget(null)}
                className="border border-ink/18 bg-surface px-3.5 py-1.5 text-xs text-ink hover:bg-stone"
              >
                {t(locale, "adminReports.cancel")}
              </button>
              <button
                type="submit"
                disabled={isModerating}
                className="bg-danger-bg hover:bg-danger-hover px-4 py-1.5 text-xs font-medium text-white disabled:opacity-45"
              >
                {t(locale, "adminReports.confirmBlock")}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
