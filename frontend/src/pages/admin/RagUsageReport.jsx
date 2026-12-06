import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, X } from "lucide-react";
import useRagAdminStore from "../../stores/ragAdminStore";

const WINDOW_OPTIONS = [
  { days: 1, label: "24 Hours" },
  { days: 7, label: "7 Days" },
  { days: 30, label: "30 Days" },
];

const USER_FILTERS = [
  { key: "all", label: "All Users" },
  { key: "flagged", label: "Flagged" },
  { key: "banned", label: "Banned" },
  { key: "custom", label: "Custom Limit" },
];

const RISK_LABELS = {
  HIGH_TOKEN_SPEND: "High Token Spend",
  MULTI_IP_HOPPING: "Multi-IP Hopping",
  HIGH_FAILURE_RATE: "High Error Rate",
  MULTI_ACCOUNT: "Multi-Account IP",
  HIGH_VOLUME: "High Request Volume",
};

function formatTokens(n) {
  return Number(n || 0).toLocaleString();
}

function formatUsd(amount) {
  const val = Number(amount || 0);
  if (val === 0) return "$0.00";
  if (val < 0.01) return `$${val.toFixed(4)}`;
  return `$${val.toFixed(2)}`;
}

function formatDate(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function RiskFlagList({ flags }) {
  if (!flags || flags.length === 0) {
    return <span className="font-sans text-xs text-[#8E867B]">Normal</span>;
  }

  return (
    <div className="flex flex-wrap gap-1.5">
      {flags.map((flag) => (
        <span
          key={flag}
          className="inline-block rounded-sm border border-[#C5A059]/35 bg-[#C5A059]/10 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#DFC285]"
        >
          {RISK_LABELS[flag] || flag}
        </span>
      ))}
    </div>
  );
}

export default function RagUsageReport() {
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

  // Ban User Modal
  const [banTarget, setBanTarget] = useState(null);
  const [banReason, setBanReason] = useState("");

  // Block IP Modal
  const [blockTarget, setBlockTarget] = useState(null);
  const [blockReason, setBlockReason] = useState("");
  const [blockExpiryHours, setBlockExpiryHours] = useState("168");

  // Manual IP hash block inside Blocked IPs tab
  const [manualIpHash, setManualIpHash] = useState("");
  const [manualIpPreview, setManualIpPreview] = useState("");
  const [manualIpReason, setManualIpReason] = useState("");

  useEffect(() => {
    fetchReport(windowDays);
  }, [windowDays, fetchReport]);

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
          ? `Reset ${userRow.email} back to the default daily limit.`
          : `Updated ${userRow.email} to ${parsed} consultations/day.`,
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
      setNotice(`Reset ${userRow.email} back to the default daily limit.`);
    }
  };

  const handleConfirmBan = async (e) => {
    e.preventDefault();
    if (!banTarget) return;
    setNotice(null);
    const res = await banUser(banTarget.user_id, banReason);
    if (res.success) {
      setNotice(`Suspended ${banTarget.email} across all sessions.`);
      setBanTarget(null);
      setBanReason("");
    }
  };

  const handleUnban = async (userRow) => {
    setNotice(null);
    const res = await unbanUser(userRow.user_id);
    if (res.success) {
      setNotice(`Reinstated ${userRow.email}.`);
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
      setNotice(`Blocked network ${blockTarget.ip_preview}.`);
      setBlockTarget(null);
      setBlockReason("");
    }
  };

  const handleUnblockIp = async (ipHash, label) => {
    setNotice(null);
    const res = await unblockIp(ipHash);
    if (res.success) {
      setNotice(`Unblocked ${label || ipHash}.`);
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
      setNotice("Blocked network hash.");
    }
  };

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto font-sans text-[#EDE7DC] space-y-6">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-white/[0.08]">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl tracking-[0.06em] uppercase text-[#F7F3EB]">
            Usage &amp; Security
          </h1>
          <p className="text-sm text-[#9E9689] mt-1">
            Monitor token spenders, raise user limits, suspend abusive accounts, and block suspicious IPs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Report time window"
            className="inline-flex rounded-sm border border-white/[0.1] bg-[#131217] overflow-hidden"
          >
            {WINDOW_OPTIONS.map((opt) => (
              <button
                key={opt.days}
                type="button"
                onClick={() => setWindowDays(opt.days)}
                className={`px-3 py-1.5 text-xs font-medium transition-colors ${
                  windowDays === opt.days
                    ? "bg-[#C5A059]/20 text-[#DFC285]"
                    : "text-[#9E9689] hover:text-[#F5F0E6]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => fetchReport(windowDays)}
            disabled={isReportLoading}
            className="rounded-sm border border-white/[0.12] bg-[#131217] hover:border-[#C5A059]/60 px-3 py-1.5 text-xs font-medium text-[#F5F0E6] transition-colors disabled:opacity-50"
          >
            {isReportLoading ? "Refreshing…" : "Refresh"}
          </button>

          <Link
            to="/admin/rag/settings"
            className="rounded-sm border border-white/[0.12] bg-[#131217] hover:border-[#C5A059]/60 px-3.5 py-1.5 text-xs font-medium text-[#F5F0E6] transition-colors"
          >
            AI &amp; RAG Rules
          </Link>
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className="border-l-2 border-[#8B3A32] bg-[#5E1914]/25 px-4 py-3 flex items-center justify-between gap-4 text-sm text-[#F2DCD8]"
        >
          <span>{error}</span>
          <button
            type="button"
            aria-label="Dismiss error"
            onClick={clearError}
            className="text-[#9E9689] hover:text-[#F5F0E6] p-1"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="border-l-2 border-[#C5A059] bg-[#C5A059]/[0.08] px-4 py-3 flex items-center justify-between gap-4 text-sm text-[#DFC285]"
        >
          <span>{notice}</span>
          <button
            type="button"
            aria-label="Dismiss notice"
            onClick={() => setNotice(null)}
            className="text-[#9E9689] hover:text-[#F5F0E6] p-1"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 border border-white/[0.08] bg-[#131217] divide-y lg:divide-y-0 lg:divide-x divide-white/[0.08]">
        <div className="p-4">
          <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#8E867B]">
            Total Tokens ({windowDays}d)
          </div>
          <div className="mt-1 font-mono text-2xl text-[#F7F3EB] tabular-nums">
            {formatTokens(summary?.total_tokens)}
          </div>
          <div className="mt-1 font-mono text-[11px] text-[#9E9689] tabular-nums">
            In {formatTokens(summary?.total_input_tokens)} · Out{" "}
            {formatTokens(summary?.total_output_tokens)}
          </div>
        </div>

        <div className="p-4">
          <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#8E867B]">
            Estimated AI Cost
          </div>
          <div className="mt-1 font-mono text-2xl text-[#DFC285] tabular-nums">
            {formatUsd(summary?.estimated_cost_usd)}
          </div>
          <div className="mt-1 font-mono text-[11px] text-[#9E9689] tabular-nums">
            Default limit {summary?.default_daily_limit ?? 3}/day
          </div>
        </div>

        <div className="p-4">
          <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#8E867B]">
            Consultations
          </div>
          <div className="mt-1 font-mono text-2xl text-[#F7F3EB] tabular-nums">
            {summary?.total_requests ?? 0}
          </div>
          <div className="mt-1 font-mono text-[11px] text-[#9E9689] tabular-nums">
            {summary?.live_requests ?? 0} live · {summary?.cached_requests ?? 0} cached ·{" "}
            {summary?.failed_requests ?? 0} failed
          </div>
        </div>

        <div className="p-4">
          <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#8E867B]">
            Security &amp; Moderation
          </div>
          <div className="mt-1 font-mono text-2xl text-[#F7F3EB] tabular-nums">
            {(summary?.suspicious_user_count ?? 0) + (summary?.suspicious_ip_count ?? 0)}{" "}
            <span className="text-xs font-sans text-[#9E9689]">flagged</span>
          </div>
          <div className="mt-1 font-mono text-[11px] text-[#9E9689] tabular-nums">
            {summary?.banned_users ?? 0} banned · {summary?.active_blocked_ips ?? 0} blocked IPs
          </div>
        </div>
      </section>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08]">
        <div className="flex gap-6">
          {[
            { key: "users", label: `Top Users & Limits (${users.length})` },
            { key: "ips", label: `IP & Abuse Signals (${ips.length})` },
            { key: "blocked", label: `Blocked IPs (${blockedIps.length})` },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`pb-3 text-sm font-medium border-b-2 transition-colors ${
                activeTab === tab.key
                  ? "border-[#C5A059] text-[#F7F3EB]"
                  : "border-transparent text-[#8E867B] hover:text-[#EDE7DC]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {isReportLoading && !report ? (
        <div className="py-16 flex flex-col items-center justify-center gap-3 text-[#9E9689]">
          <Loader2 size={24} className="animate-spin text-[#C5A059]" />
          <span className="font-mono text-xs uppercase tracking-widest">
            Aggregating usage telemetry…
          </span>
        </div>
      ) : null}

      {/* Tab 1: Top Users & Limits */}
      {activeTab === "users" && report && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {USER_FILTERS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setUserFilter(f.key)}
                  className={`rounded-sm border px-3 py-1 text-xs transition-colors ${
                    userFilter === f.key
                      ? "border-[#C5A059] bg-[#C5A059]/15 text-[#DFC285]"
                      : "border-white/[0.1] bg-[#131217] text-[#9E9689] hover:text-[#F5F0E6]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by email or name…"
              className="w-full sm:w-64 rounded-sm border border-white/[0.1] bg-[#0B0A0E] px-3 py-1.5 text-sm text-[#F5F0E6] placeholder:text-[#6E675F] focus:border-[#C5A059] focus:outline-none"
            />
          </div>

          <div className="overflow-x-auto border border-white/[0.08] bg-[#131217]">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-white/[0.08] bg-[#0F0E13] font-mono text-[11px] uppercase tracking-wider text-[#8E867B]">
                  <th className="py-3 px-4">Account</th>
                  <th className="py-3 px-4">Tokens</th>
                  <th className="py-3 px-4">Est. Cost</th>
                  <th className="py-3 px-4">Calls (Today / Total)</th>
                  <th className="py-3 px-4">Daily Limit</th>
                  <th className="py-3 px-4">Signals</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="py-10 px-4 text-center text-sm text-[#8E867B]"
                    >
                      No accounts match this filter window.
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
                        className="hover:bg-white/[0.02] align-top"
                      >
                        <td className="py-3.5 px-4">
                          <div className="font-medium text-[#F7F3EB]">
                            {u.email}
                          </div>
                          <div className="mt-0.5 text-xs text-[#8E867B] flex flex-wrap gap-2">
                            {u.name && <span>{u.name}</span>}
                            {u.is_superuser && (
                              <span className="font-mono text-[#DFC285]">
                                · Admin
                              </span>
                            )}
                            {!u.is_active && (
                              <span className="font-mono text-[#E4B8B0]">
                                · Suspended
                                {u.ban_reason ? ` (${u.ban_reason})` : ""}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums">
                          <div className="text-[#F7F3EB]">
                            {formatTokens(u.total_tokens)}
                          </div>
                          <div className="text-[11px] text-[#8E867B]">
                            {formatTokens(u.input_tokens)} in /{" "}
                            {formatTokens(u.output_tokens)} out
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums text-[#DFC285]">
                          {formatUsd(u.estimated_cost_usd)}
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums">
                          <div className="text-[#F7F3EB]">
                            {u.requests_today} / {u.effective_daily_limit}{" "}
                            <span className="text-[#8E867B]">today</span>
                          </div>
                          <div className="text-[11px] text-[#8E867B]">
                            {u.total_requests} total ({u.distinct_ip_count} IPs
                            {u.failed_requests > 0
                              ? ` · ${u.failed_requests} err`
                              : ""}
                            )
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min={0}
                              max={500}
                              aria-label={`Custom daily limit for ${u.email}`}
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
                              className="w-16 rounded-sm border border-white/[0.12] bg-[#0B0A0E] px-2 py-1 font-mono text-xs tabular-nums text-[#F5F0E6] focus:border-[#C5A059] focus:outline-none"
                            />
                            <button
                              type="button"
                              disabled={isModerating}
                              onClick={() => handleSaveLimit(u)}
                              className="rounded-sm border border-[#C5A059]/40 bg-[#C5A059]/10 hover:bg-[#C5A059]/20 px-2 py-1 text-xs font-medium text-[#DFC285] transition-colors disabled:opacity-45"
                            >
                              Save
                            </button>
                            {u.custom_daily_rag_limit !== null && (
                              <button
                                type="button"
                                disabled={isModerating}
                                onClick={() => handleResetLimit(u)}
                                className="text-xs text-[#8E867B] hover:text-[#EDE7DC] px-1"
                              >
                                Reset
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <RiskFlagList flags={u.risk_flags} />
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          {u.is_superuser ? (
                            <span className="font-mono text-[11px] text-[#6E675F]">
                              Protected
                            </span>
                          ) : u.is_active ? (
                            <button
                              type="button"
                              disabled={isModerating}
                              onClick={() => {
                                setBanTarget(u);
                                setBanReason("");
                              }}
                              className="rounded-sm border border-[#8B3A32]/70 bg-[#5E1914]/25 hover:bg-[#5E1914]/45 px-2.5 py-1 text-xs font-medium text-[#F2DCD8] transition-colors disabled:opacity-45"
                            >
                              Ban
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isModerating}
                              onClick={() => handleUnban(u)}
                              className="rounded-sm border border-emerald-500/40 bg-emerald-950/30 hover:bg-emerald-950/50 px-2.5 py-1 text-xs font-medium text-emerald-300 transition-colors disabled:opacity-45"
                            >
                              Unban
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
        <section className="overflow-x-auto border border-white/[0.08] bg-[#131217]">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-white/[0.08] bg-[#0F0E13] font-mono text-[11px] uppercase tracking-wider text-[#8E867B]">
                <th className="py-3 px-4">Masked IP &amp; Hash</th>
                <th className="py-3 px-4">Accounts</th>
                <th className="py-3 px-4">Requests</th>
                <th className="py-3 px-4">Tokens &amp; Cost</th>
                <th className="py-3 px-4">Last Seen</th>
                <th className="py-3 px-4">Signals</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {ips.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-10 px-4 text-center text-sm text-[#8E867B]"
                  >
                    No IP telemetry recorded in this window yet.
                  </td>
                </tr>
              ) : (
                ips.map((ip) => (
                  <tr key={ip.ip_hash} className="hover:bg-white/[0.02] align-top">
                    <td className="py-3.5 px-4">
                      <div className="font-mono text-[#F7F3EB]">
                        {ip.ip_preview}
                      </div>
                      <div className="font-mono text-[11px] text-[#8E867B]">
                        {ip.ip_hash.slice(0, 14)}…
                        {ip.is_blocked && (
                          <span className="ml-2 text-[#E4B8B0]">· Blocked</span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-[#F7F3EB]">
                      {ip.distinct_user_count}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums">
                      <span className="text-[#F7F3EB]">{ip.total_requests}</span>
                      {ip.failed_requests > 0 && (
                        <span className="text-xs text-[#E4B8B0] ml-1.5">
                          ({ip.failed_requests} err)
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums">
                      <div className="text-[#F7F3EB]">
                        {formatTokens(ip.total_tokens)}
                      </div>
                      <div className="text-[11px] text-[#DFC285]">
                        {formatUsd(ip.estimated_cost_usd)}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-[#9E9689] whitespace-nowrap">
                      {formatDate(ip.last_seen_utc)}
                    </td>
                    <td className="py-3.5 px-4">
                      <RiskFlagList flags={ip.risk_flags} />
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      {ip.is_blocked ? (
                        <button
                          type="button"
                          disabled={isModerating}
                          onClick={() => handleUnblockIp(ip.ip_hash, ip.ip_preview)}
                          className="rounded-sm border border-emerald-500/40 bg-emerald-950/30 hover:bg-emerald-950/50 px-2.5 py-1 text-xs font-medium text-emerald-300 transition-colors"
                        >
                          Unblock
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
                          className="rounded-sm border border-[#8B3A32]/70 bg-[#5E1914]/25 hover:bg-[#5E1914]/45 px-2.5 py-1 text-xs font-medium text-[#F2DCD8] transition-colors"
                        >
                          Block IP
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
        <section className="space-y-5">
          <div className="overflow-x-auto border border-white/[0.08] bg-[#131217]">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-white/[0.08] bg-[#0F0E13] font-mono text-[11px] uppercase tracking-wider text-[#8E867B]">
                  <th className="py-3 px-4">Masked IP &amp; Hash</th>
                  <th className="py-3 px-4">Reason</th>
                  <th className="py-3 px-4">Blocked On</th>
                  <th className="py-3 px-4">Expires</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {blockedIps.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-10 px-4 text-center text-sm text-[#8E867B]"
                    >
                      No active network blocks.
                    </td>
                  </tr>
                ) : (
                  blockedIps.map((b) => (
                    <tr key={b.blocked_ip_id} className="hover:bg-white/[0.02]">
                      <td className="py-3.5 px-4">
                        <div className="font-mono text-[#F7F3EB]">
                          {b.ip_preview}
                        </div>
                        <div className="font-mono text-[11px] text-[#8E867B]">
                          {b.ip_hash}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-[#CFC7BA]">
                        {b.reason || "—"}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-[#9E9689] whitespace-nowrap">
                        {formatDate(b.created_at)}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-[#9E9689] whitespace-nowrap">
                        {b.expires_at ? formatDate(b.expires_at) : "Permanent"}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          disabled={isModerating}
                          onClick={() => handleUnblockIp(b.ip_hash, b.ip_preview)}
                          className="rounded-sm border border-emerald-500/40 bg-emerald-950/30 hover:bg-emerald-950/50 px-2.5 py-1 text-xs font-medium text-emerald-300 transition-colors"
                        >
                          Unblock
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
            className="border border-white/[0.08] bg-[#131217] p-4 space-y-3"
          >
            <h2 className="font-display text-sm uppercase tracking-[0.12em] text-[#DFC285]">
              Block IP Hash Manually
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                type="text"
                required
                placeholder="SHA-256 IP hash"
                value={manualIpHash}
                onChange={(e) => setManualIpHash(e.target.value)}
                className="rounded-sm border border-white/[0.1] bg-[#0B0A0E] px-3 py-2 font-mono text-xs text-[#F5F0E6] placeholder:text-[#6E675F] focus:border-[#C5A059] focus:outline-none"
              />
              <input
                type="text"
                placeholder="Masked label (e.g. 203.113.45.x)"
                value={manualIpPreview}
                onChange={(e) => setManualIpPreview(e.target.value)}
                className="rounded-sm border border-white/[0.1] bg-[#0B0A0E] px-3 py-2 text-xs text-[#F5F0E6] placeholder:text-[#6E675F] focus:border-[#C5A059] focus:outline-none"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Reason (optional)"
                  value={manualIpReason}
                  onChange={(e) => setManualIpReason(e.target.value)}
                  className="flex-1 rounded-sm border border-white/[0.1] bg-[#0B0A0E] px-3 py-2 text-xs text-[#F5F0E6] placeholder:text-[#6E675F] focus:border-[#C5A059] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isModerating || !manualIpHash.trim()}
                  className="rounded-sm border border-[#8B3A32]/70 bg-[#5E1914]/35 hover:bg-[#5E1914]/55 px-3.5 py-2 text-xs font-medium text-[#F2DCD8] transition-colors disabled:opacity-45"
                >
                  Block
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4"
        >
          <form
            onSubmit={handleConfirmBan}
            className="w-full max-w-md rounded-sm border border-[#C5A059]/30 bg-[#141218] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="ban-modal-title"
                  className="font-display text-base uppercase tracking-[0.08em] text-[#F7F3EB]"
                >
                  Suspend Account
                </h2>
                <p className="text-xs text-[#9E9689] mt-1">
                  Blocks login and immediately invalidates active tokens for{" "}
                  <span className="text-[#EDE7DC]">{banTarget.email}</span>.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setBanTarget(null)}
                className="text-[#8E867B] hover:text-[#F5F0E6]"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="ban-reason-input"
                className="block text-xs font-medium text-[#CFC7BA]"
              >
                Reason (shown to user if provided)
              </label>
              <input
                id="ban-reason-input"
                type="text"
                maxLength={300}
                value={banReason}
                onChange={(e) => setBanReason(e.target.value)}
                placeholder="e.g. Automated token abuse"
                className="w-full rounded-sm border border-white/[0.12] bg-[#0B0A0E] px-3 py-2 text-sm text-[#F5F0E6] placeholder:text-[#6E675F] focus:border-[#C5A059] focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setBanTarget(null)}
                className="rounded-sm border border-white/[0.12] px-3.5 py-1.5 text-xs text-[#CFC7BA] hover:text-[#F7F3EB]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isModerating}
                className="rounded-sm border border-[#8B3A32] bg-[#5E1914]/60 hover:bg-[#5E1914]/85 px-4 py-1.5 text-xs font-medium text-[#F7F3EB] disabled:opacity-45"
              >
                Confirm Suspend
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4"
        >
          <form
            onSubmit={handleConfirmBlockIp}
            className="w-full max-w-md rounded-sm border border-[#C5A059]/30 bg-[#141218] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="block-ip-modal-title"
                  className="font-display text-base uppercase tracking-[0.08em] text-[#F7F3EB]"
                >
                  Block Network Address
                </h2>
                <p className="text-xs text-[#9E9689] mt-1 font-mono">
                  {blockTarget.ip_preview} ({blockTarget.distinct_user_count} accounts)
                </p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setBlockTarget(null)}
                className="text-[#8E867B] hover:text-[#F5F0E6]"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="block-expiry-select"
                className="block text-xs font-medium text-[#CFC7BA]"
              >
                Duration
              </label>
              <select
                id="block-expiry-select"
                value={blockExpiryHours}
                onChange={(e) => setBlockExpiryHours(e.target.value)}
                className="w-full rounded-sm border border-white/[0.12] bg-[#0B0A0E] px-3 py-2 text-sm text-[#F5F0E6] focus:border-[#C5A059] focus:outline-none"
              >
                <option value="24">24 Hours</option>
                <option value="168">7 Days</option>
                <option value="720">30 Days</option>
                <option value="">Permanent</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="block-reason-input"
                className="block text-xs font-medium text-[#CFC7BA]"
              >
                Internal Reason
              </label>
              <input
                id="block-reason-input"
                type="text"
                maxLength={300}
                value={blockReason}
                onChange={(e) => setBlockReason(e.target.value)}
                placeholder="e.g. Multi-account quota farming"
                className="w-full rounded-sm border border-white/[0.12] bg-[#0B0A0E] px-3 py-2 text-sm text-[#F5F0E6] placeholder:text-[#6E675F] focus:border-[#C5A059] focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setBlockTarget(null)}
                className="rounded-sm border border-white/[0.12] px-3.5 py-1.5 text-xs text-[#CFC7BA] hover:text-[#F7F3EB]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isModerating}
                className="rounded-sm border border-[#8B3A32] bg-[#5E1914]/60 hover:bg-[#5E1914]/85 px-4 py-1.5 text-xs font-medium text-[#F7F3EB] disabled:opacity-45"
              >
                Confirm Block
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
