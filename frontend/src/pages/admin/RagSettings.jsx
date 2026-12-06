import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, X } from "lucide-react";
import useRagAdminStore from "../../stores/ragAdminStore";

const DEFAULT_FORM = {
  is_enabled: true,
  daily_limit_per_user: 3,
  global_daily_limit: 300,
  cooldown_seconds: 30,
  allow_guest_access: false,
  guest_daily_limit_per_ip: 1,
  max_question_length: 300,
  top_k: 5,
  min_similarity_threshold: 0.55,
  max_output_tokens: 1500,
  max_pdf_size_mb: 5,
  max_pdf_pages: 80,
  primary_provider: "Gemini",
  enable_fallback: true,
};

function mapPolicyToForm(policy) {
  if (!policy) return DEFAULT_FORM;
  return {
    is_enabled: Boolean(policy.is_enabled),
    daily_limit_per_user: Number(policy.daily_limit_per_user ?? 3),
    global_daily_limit: Number(policy.global_daily_limit ?? 300),
    cooldown_seconds: Number(policy.cooldown_seconds ?? 30),
    allow_guest_access: Boolean(policy.allow_guest_access),
    guest_daily_limit_per_ip: Number(policy.guest_daily_limit_per_ip ?? 1),
    max_question_length: Number(policy.max_question_length ?? 300),
    top_k: Number(policy.top_k ?? 5),
    min_similarity_threshold: Number(policy.min_similarity_threshold ?? 0.55),
    max_output_tokens: Number(policy.max_output_tokens ?? 1500),
    max_pdf_size_mb: Number(policy.max_pdf_size_mb ?? 5),
    max_pdf_pages: Number(policy.max_pdf_pages ?? 80),
    primary_provider: policy.primary_provider || "Gemini",
    enable_fallback: Boolean(policy.enable_fallback),
  };
}

function RuleSwitch({ id, label, description, checked, onChange }) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-sm border border-white/[0.08] bg-[#131217] p-4">
      <div className="min-w-0">
        <label
          htmlFor={id}
          className="block font-sans text-sm font-medium text-[#F5F0E6] cursor-pointer"
        >
          {label}
        </label>
        <p className="mt-1 font-sans text-xs text-[#9E9689] leading-relaxed">
          {description}
        </p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-sm border transition-colors duration-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059] ${
          checked
            ? "border-[#C5A059] bg-[#C5A059]/25"
            : "border-white/[0.16] bg-[#0B0A0E]"
        }`}
      >
        <span
          className={`inline-block h-4 w-4 rounded-[2px] transition-transform duration-200 ${
            checked
              ? "translate-x-5 bg-[#C5A059]"
              : "translate-x-1 bg-[#8E867B]"
          }`}
        />
      </button>
    </div>
  );
}

function NumberRuleField({
  id,
  label,
  helper,
  value,
  min,
  max,
  step = 1,
  disabled = false,
  onChange,
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label
          htmlFor={id}
          className="block font-sans text-xs font-medium text-[#CFC7BA]"
        >
          {label}
        </label>
        <span className="font-mono text-[11px] text-[#8E867B] tabular-nums">
          {min}–{max}
        </span>
      </div>
      <input
        id={id}
        type="number"
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        value={Number.isNaN(value) ? "" : value}
        onChange={(e) => {
          const parsed =
            step < 1 ? parseFloat(e.target.value) : parseInt(e.target.value, 10);
          onChange(Number.isNaN(parsed) ? 0 : parsed);
        }}
        className="w-full rounded-sm border border-white/[0.1] bg-[#0B0A0E] px-3 py-2 font-mono text-sm tabular-nums text-[#F5F0E6] transition-colors focus:border-[#C5A059] focus:outline-none disabled:opacity-45 disabled:cursor-not-allowed"
      />
      {helper && (
        <p className="font-sans text-xs text-[#8E867B] leading-relaxed">
          {helper}
        </p>
      )}
    </div>
  );
}

export default function RagSettings() {
  const policy = useRagAdminStore((s) => s.policy);
  const isLoading = useRagAdminStore((s) => s.isLoading);
  const isSaving = useRagAdminStore((s) => s.isSaving);
  const error = useRagAdminStore((s) => s.error);
  const fetchPolicy = useRagAdminStore((s) => s.fetchPolicy);
  const updatePolicy = useRagAdminStore((s) => s.updatePolicy);
  const clearError = useRagAdminStore((s) => s.clearError);

  const [formData, setFormData] = useState(DEFAULT_FORM);
  const [saveNotice, setSaveNotice] = useState(null);

  useEffect(() => {
    let active = true;
    fetchPolicy().then((res) => {
      if (active && res.success && res.data) {
        setFormData(mapPolicyToForm(res.data));
      }
    });
    return () => {
      active = false;
    };
  }, [fetchPolicy]);

  const savedBaseline = useMemo(() => mapPolicyToForm(policy), [policy]);

  const isDirty = useMemo(() => {
    if (!policy) return false;
    return JSON.stringify(formData) !== JSON.stringify(savedBaseline);
  }, [formData, policy, savedBaseline]);

  const handleReset = () => {
    clearError();
    setSaveNotice(null);
    setFormData(savedBaseline);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaveNotice(null);
    clearError();

    const result = await updatePolicy(formData);
    if (result.success) {
      setFormData(mapPolicyToForm(result.data));
      setSaveNotice("Archive AI rules updated and synced to cache.");
    }
  };

  const formattedUpdatedAt = policy?.updated_at
    ? new Date(policy.updated_at).toLocaleString()
    : "—";

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto font-sans text-[#EDE7DC] space-y-6">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-white/[0.08]">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl tracking-[0.06em] uppercase text-[#F7F3EB]">
            AI &amp; RAG Settings
          </h1>
          <p className="text-sm text-[#9E9689] mt-1">
            Control usage quotas, model failover, hybrid retrieval bounds, and PDF upload caps.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {policy && (
            <span className="font-mono text-xs text-[#9E9689] tabular-nums">
              Knowledge v{policy.knowledge_version} ·{" "}
              <span
                className={
                  formData.is_enabled
                    ? "text-emerald-300"
                    : "text-[#E4B8B0]"
                }
              >
                {formData.is_enabled ? "Active" : "Paused"}
              </span>
            </span>
          )}
          <Link
            to="/admin/rag/documents"
            className="rounded-sm border border-white/[0.12] bg-[#131217] hover:border-[#C5A059]/60 px-3.5 py-1.5 text-xs font-medium text-[#F5F0E6] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
          >
            PDF Library
          </Link>
          <Link
            to="/admin/rag/reports"
            className="rounded-sm border border-white/[0.12] bg-[#131217] hover:border-[#C5A059]/60 px-3.5 py-1.5 text-xs font-medium text-[#F5F0E6] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
          >
            Usage &amp; Security
          </Link>
        </div>
      </header>

      {error && (
        <div
          role="alert"
          aria-live="polite"
          className="border-l-2 border-[#8B3A32] bg-[#5E1914]/25 px-4 py-3 flex items-center justify-between gap-4 text-sm text-[#F2DCD8]"
        >
          <span className="break-words">{error}</span>
          <button
            type="button"
            aria-label="Dismiss error"
            onClick={clearError}
            className="text-[#9E9689] hover:text-[#F5F0E6] rounded-sm p-1 shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {saveNotice && (
        <div
          role="status"
          aria-live="polite"
          className="border-l-2 border-[#C5A059] bg-[#C5A059]/10 px-4 py-3 flex items-center justify-between gap-4 text-sm text-[#F5F0E6]"
        >
          <span>{saveNotice}</span>
          <button
            type="button"
            aria-label="Dismiss confirmation"
            onClick={() => setSaveNotice(null)}
            className="text-[#9E9689] hover:text-[#F5F0E6] rounded-sm p-1 shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {isLoading && !policy ? (
        <div className="rounded-sm border border-white/[0.08] bg-[#131217] py-20 flex flex-col items-center justify-center gap-3">
          <Loader2
            className="animate-spin text-[#C5A059]"
            size={24}
            strokeWidth={1.7}
          />
          <p className="text-xs text-[#9E9689]">Loading guardrail policy…</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="divide-y divide-white/[0.08]">
          {/* Section 1 */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 py-6 first:pt-2">
            <div className="lg:col-span-4 space-y-1">
              <h2 className="text-sm font-semibold text-[#F5F0E6]">
                Service &amp; Provider Routing
              </h2>
              <p className="text-xs text-[#9E9689] leading-relaxed">
                Pause all live AI consultations or control how primary and fallback providers fail over.
              </p>
            </div>

            <div className="lg:col-span-8 space-y-4">
              <RuleSwitch
                id="rag-is-enabled"
                label="Enable AI Archive Consultations"
                description="Master switch. When off, card meanings still display directly from the database."
                checked={formData.is_enabled}
                onChange={(val) => setFormData({ ...formData, is_enabled: val })}
              />

              <div className="rounded-sm border border-white/[0.08] bg-[#131217] p-4 space-y-1.5">
                <label
                  htmlFor="rag-primary-provider"
                  className="block text-xs font-medium text-[#CFC7BA]"
                >
                  Primary Free-Tier LLM Provider
                </label>
                <select
                  id="rag-primary-provider"
                  value={formData.primary_provider}
                  onChange={(e) =>
                    setFormData({ ...formData, primary_provider: e.target.value })
                  }
                  className="w-full rounded-sm border border-white/[0.1] bg-[#0B0A0E] px-3 py-2 text-sm text-[#F5F0E6] focus:border-[#C5A059] focus:outline-none"
                >
                  <option value="Gemini">Google Gemini (Free Tier)</option>
                  <option value="Groq">Groq Inference (Free Tier)</option>
                </select>
              </div>

              <RuleSwitch
                id="rag-enable-fallback"
                label="Automatic Provider Failover"
                description="Fail over automatically between Gemini and Groq on rate limits or timeouts."
                checked={formData.enable_fallback}
                onChange={(val) =>
                  setFormData({ ...formData, enable_fallback: val })
                }
              />
            </div>
          </section>

          {/* Section 2 */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 py-7">
            <div className="lg:col-span-4 space-y-1">
              <h2 className="text-sm font-semibold text-[#F5F0E6]">
                Quotas &amp; Access
              </h2>
              <p className="text-xs text-[#9E9689] leading-relaxed">
                Fair-use limits per account, global daily free-tier cap, and cooldown intervals.
              </p>
            </div>

            <div className="lg:col-span-8 rounded-sm border border-white/[0.08] bg-[#131217] p-5 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <NumberRuleField
                  id="rag-daily-user"
                  label="Daily Limit / User"
                  min={0}
                  max={100}
                  value={formData.daily_limit_per_user}
                  helper="Cached repeat readings never consume quota."
                  onChange={(val) =>
                    setFormData({ ...formData, daily_limit_per_user: val })
                  }
                />

                <NumberRuleField
                  id="rag-global-daily"
                  label="Global Daily Cap"
                  min={0}
                  max={5000}
                  value={formData.global_daily_limit}
                  helper="Protects shared API budget across all users."
                  onChange={(val) =>
                    setFormData({ ...formData, global_daily_limit: val })
                  }
                />
              </div>

              <NumberRuleField
                id="rag-cooldown"
                label="Cooldown Between Requests (Seconds)"
                min={0}
                max={3600}
                value={formData.cooldown_seconds}
                helper="Minimum wait time between uncached live requests."
                onChange={(val) =>
                  setFormData({ ...formData, cooldown_seconds: val })
                }
              />

              <div className="border-t border-white/[0.08] pt-4 space-y-4">
                <RuleSwitch
                  id="rag-allow-guest"
                  label="Allow Anonymous Guest Consultations"
                  description="When disabled, seekers must sign in before using Consult the Archive or Guide."
                  checked={formData.allow_guest_access}
                  onChange={(val) =>
                    setFormData({ ...formData, allow_guest_access: val })
                  }
                />

                <NumberRuleField
                  id="rag-guest-limit"
                  label="Guest Daily Limit / Hashed IP"
                  min={0}
                  max={20}
                  disabled={!formData.allow_guest_access}
                  value={formData.guest_daily_limit_per_ip}
                  onChange={(val) =>
                    setFormData({ ...formData, guest_daily_limit_per_ip: val })
                  }
                />
              </div>
            </div>
          </section>

          {/* Section 3 */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 py-7">
            <div className="lg:col-span-4 space-y-1">
              <h2 className="text-sm font-semibold text-[#F5F0E6]">
                Retrieval &amp; Output Bounds
              </h2>
              <p className="text-xs text-[#9E9689] leading-relaxed">
                Tune how many archive passages are matched and how long prompts and responses can be.
              </p>
            </div>

            <div className="lg:col-span-8 rounded-sm border border-white/[0.08] bg-[#131217] p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <NumberRuleField
                id="rag-top-k"
                label="Top-K Passages"
                min={1}
                max={12}
                value={formData.top_k}
                helper="Passages retrieved per consultation."
                onChange={(val) => setFormData({ ...formData, top_k: val })}
              />

              <NumberRuleField
                id="rag-min-similarity"
                label="Min Similarity"
                min={0.1}
                max={0.95}
                step={0.05}
                value={formData.min_similarity_threshold}
                helper="Filters low-relevance vector matches."
                onChange={(val) =>
                  setFormData({ ...formData, min_similarity_threshold: val })
                }
              />

              <NumberRuleField
                id="rag-max-question"
                label="Max Question Characters"
                min={50}
                max={1000}
                value={formData.max_question_length}
                onChange={(val) =>
                  setFormData({ ...formData, max_question_length: val })
                }
              />

              <NumberRuleField
                id="rag-max-tokens"
                label="Max Output Tokens"
                min={100}
                max={4096}
                value={formData.max_output_tokens}
                onChange={(val) =>
                  setFormData({ ...formData, max_output_tokens: val })
                }
              />
            </div>
          </section>

          {/* Section 4 */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 py-7">
            <div className="lg:col-span-4 space-y-1">
              <h2 className="text-sm font-semibold text-[#F5F0E6]">
                PDF Ingestion Limits
              </h2>
              <p className="text-xs text-[#9E9689] leading-relaxed">
                Cap uploaded PDF size and page count to protect memory and database storage.
              </p>
              <p className="font-mono text-[11px] text-[#8E867B] pt-2 tabular-nums">
                Last saved: {formattedUpdatedAt}
              </p>
            </div>

            <div className="lg:col-span-8 rounded-sm border border-white/[0.08] bg-[#131217] p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <NumberRuleField
                id="rag-max-pdf-mb"
                label="Max PDF Size (MB)"
                min={1}
                max={25}
                value={formData.max_pdf_size_mb}
                onChange={(val) =>
                  setFormData({ ...formData, max_pdf_size_mb: val })
                }
              />

              <NumberRuleField
                id="rag-max-pdf-pages"
                label="Max PDF Pages"
                min={1}
                max={300}
                value={formData.max_pdf_pages}
                onChange={(val) =>
                  setFormData({ ...formData, max_pdf_pages: val })
                }
              />
            </div>
          </section>

          {/* Sticky Bottom Save Bar */}
          <div className="sticky bottom-3 z-20 rounded-sm border border-white/[0.12] bg-[#16151C]/95 backdrop-blur-sm p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xl">
            <p className="text-xs text-[#9E9689]">
              {isDirty
                ? "You have unsaved changes."
                : "All guardrails match active policy."}
            </p>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleReset}
                disabled={!isDirty || isSaving}
                className="rounded-sm border border-white/[0.12] bg-[#1E1C25] px-3.5 py-2 text-xs font-medium text-[#CFC7BA] hover:text-[#F5F0E6] disabled:opacity-40 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
              >
                Discard
              </button>

              <button
                type="submit"
                disabled={!isDirty || isSaving}
                className="inline-flex items-center gap-1.5 rounded-sm bg-[#C5A059] hover:bg-[#D2B06B] disabled:opacity-45 px-4 py-2 text-xs font-semibold text-[#0B0A0E] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8E2D5]"
              >
                {isSaving && <Loader2 size={14} className="animate-spin" />}
                <span>{isSaving ? "Saving…" : "Save Rules"}</span>
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
