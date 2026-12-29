import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, X } from "lucide-react";
import useRagAdminStore from "../../stores/ragAdminStore";
import useLocaleStore from "../../stores/localeStore";
import { t } from "../../i18n/translations";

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
    <div className="flex items-start justify-between gap-4 py-3.5 border-b border-ink/08 last:border-b-0">
      <div className="min-w-0">
        <label
          htmlFor={id}
          className="block font-sans text-sm font-medium text-ink cursor-pointer"
        >
          {label}
        </label>
        <p className="mt-0.5 font-sans text-xs text-umber leading-relaxed">
          {description}
        </p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center border transition-colors duration-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink ${
          checked
            ? "border-ink bg-ink"
            : "border-ink/25 bg-surface"
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transition-transform duration-200 ${
            checked
              ? "translate-x-5 bg-canvas"
              : "translate-x-1 bg-umber"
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
          className="block font-sans text-xs font-medium text-ink"
        >
          {label}
        </label>
        <span className="font-mono text-[11px] text-muted tabular-nums">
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
        className="w-full border border-ink/18 bg-surface px-3 py-2 font-mono text-base md:text-sm tabular-nums text-ink transition-colors focus:border-ink focus:outline-none disabled:opacity-45 disabled:cursor-not-allowed"
      />
      {helper && (
        <p className="font-sans text-xs text-umber leading-relaxed">
          {helper}
        </p>
      )}
    </div>
  );
}

export default function RagSettings() {
  const locale = useLocaleStore((s) => s.locale);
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
      setSaveNotice(t(locale, "adminSettings.savedNotice"));
    }
  };

  const intlLocale =
    locale === "zh-TW" ? "zh-TW" : locale === "vi" ? "vi-VN" : "en-US";
  const formattedUpdatedAt = policy?.updated_at
    ? new Date(policy.updated_at).toLocaleString(intlLocale)
    : "—";

  return (
    <div className="w-full flex-1 flex flex-col font-sans text-ink">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 px-5 sm:px-6 lg:px-8 py-5 border-b border-ink/10">
        <div>
          <h1 className="font-serif text-3xl font-normal text-ink">
            {t(locale, "adminSettings.title")}
          </h1>
          <p className="text-sm text-umber mt-0.5">
            {t(locale, "adminSettings.subtitle")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {policy && (
            <span className="font-mono text-xs text-umber tabular-nums">
              {t(locale, "adminSettings.knowledgeVersion", {
                version: policy.knowledge_version,
              })}{" "}
              ·{" "}
              <span
                className={
                  formData.is_enabled ? "text-sage" : "text-carmine"
                }
              >
                {formData.is_enabled
                  ? t(locale, "adminSettings.statusActive")
                  : t(locale, "adminSettings.statusPaused")}
              </span>
            </span>
          )}
          <Link
            to="/admin/rag/documents"
            className="border border-ink/18 bg-surface hover:bg-stone px-3.5 py-1.5 text-xs font-medium text-ink transition-colors"
          >
            {t(locale, "adminSettings.pdfLibrary")}
          </Link>
          <Link
            to="/admin/rag/reports"
            className="border border-ink/18 bg-surface hover:bg-stone px-3.5 py-1.5 text-xs font-medium text-ink transition-colors"
          >
            {t(locale, "adminSettings.usageSecurity")}
          </Link>
        </div>
      </header>

      {error && (
        <div
          role="alert"
          aria-live="polite"
          className="border-b border-carmine/25 bg-carmine/[0.08] px-5 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-4 text-sm text-carmine"
        >
          <span className="break-words">{error}</span>
          <button
            type="button"
            aria-label={t(locale, "adminSettings.dismissErrorAria")}
            onClick={clearError}
            className="text-umber hover:text-ink p-1 shrink-0"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {saveNotice && (
        <div
          role="status"
          aria-live="polite"
          className="border-b border-ink/10 bg-stone/70 px-5 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-4 text-sm text-ink"
        >
          <span>{saveNotice}</span>
          <button
            type="button"
            aria-label={t(locale, "adminSettings.dismissNoticeAria")}
            onClick={() => setSaveNotice(null)}
            className="text-umber hover:text-ink p-1 shrink-0"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {isLoading && !policy ? (
        <div className="py-24 flex flex-col items-center justify-center gap-3">
          <Loader2 className="animate-spin text-ink" size={24} strokeWidth={1.7} />
          <p className="text-xs text-umber">
            {t(locale, "adminSettings.loading")}
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex-1 flex flex-col divide-y divide-ink/10">
          {/* Section 1 */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 px-5 sm:px-6 lg:px-8 py-7">
            <div className="lg:col-span-4 space-y-1">
              <h2 className="text-sm font-semibold text-ink">
                {t(locale, "adminSettings.secRoutingTitle")}
              </h2>
              <p className="text-xs text-umber leading-relaxed max-w-[34ch]">
                {t(locale, "adminSettings.secRoutingDesc")}
              </p>
            </div>

            <div className="lg:col-span-8 space-y-4">
              <div className="divide-y divide-ink/08">
                <RuleSwitch
                  id="rag-is-enabled"
                  label={t(locale, "adminSettings.enableLabel")}
                  description={t(locale, "adminSettings.enableDesc")}
                  checked={formData.is_enabled}
                  onChange={(val) => setFormData({ ...formData, is_enabled: val })}
                />

                <div className="py-4 space-y-1.5 max-w-md">
                  <label
                    htmlFor="rag-primary-provider"
                    className="block text-xs font-medium text-ink"
                  >
                    {t(locale, "adminSettings.primaryProvider")}
                  </label>
                  <select
                    id="rag-primary-provider"
                    value={formData.primary_provider}
                    onChange={(e) =>
                      setFormData({ ...formData, primary_provider: e.target.value })
                    }
                    className="w-full border border-ink/18 bg-surface px-3 py-2 text-base md:text-sm text-ink focus:border-ink focus:outline-none"
                  >
                    <option value="Gemini">
                      {t(locale, "adminSettings.providerGemini")}
                    </option>
                    <option value="Groq">
                      {t(locale, "adminSettings.providerGroq")}
                    </option>
                  </select>
                </div>

                <RuleSwitch
                  id="rag-enable-fallback"
                  label={t(locale, "adminSettings.fallbackLabel")}
                  description={t(locale, "adminSettings.fallbackDesc")}
                  checked={formData.enable_fallback}
                  onChange={(val) =>
                    setFormData({ ...formData, enable_fallback: val })
                  }
                />
              </div>
            </div>
          </section>

          {/* Section 2 */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 px-5 sm:px-6 lg:px-8 py-7">
            <div className="lg:col-span-4 space-y-1">
              <h2 className="text-sm font-semibold text-ink">
                {t(locale, "adminSettings.secQuotasTitle")}
              </h2>
              <p className="text-xs text-umber leading-relaxed max-w-[34ch]">
                {t(locale, "adminSettings.secQuotasDesc")}
              </p>
            </div>

            <div className="lg:col-span-8 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                <NumberRuleField
                  id="rag-daily-user"
                  label={t(locale, "adminSettings.dailyUserLabel")}
                  min={0}
                  max={100}
                  value={formData.daily_limit_per_user}
                  helper={t(locale, "adminSettings.dailyUserHelper")}
                  onChange={(val) =>
                    setFormData({ ...formData, daily_limit_per_user: val })
                  }
                />

                <NumberRuleField
                  id="rag-global-daily"
                  label={t(locale, "adminSettings.globalDailyLabel")}
                  min={0}
                  max={5000}
                  value={formData.global_daily_limit}
                  helper={t(locale, "adminSettings.globalDailyHelper")}
                  onChange={(val) =>
                    setFormData({ ...formData, global_daily_limit: val })
                  }
                />

                <NumberRuleField
                  id="rag-cooldown"
                  label={t(locale, "adminSettings.cooldownLabel")}
                  min={0}
                  max={3600}
                  value={formData.cooldown_seconds}
                  helper={t(locale, "adminSettings.cooldownHelper")}
                  onChange={(val) =>
                    setFormData({ ...formData, cooldown_seconds: val })
                  }
                />
              </div>

              <div className="border-t border-ink/08 pt-2">
                <RuleSwitch
                  id="rag-allow-guest"
                  label={t(locale, "adminSettings.allowGuestLabel")}
                  description={t(locale, "adminSettings.allowGuestDesc")}
                  checked={formData.allow_guest_access}
                  onChange={(val) =>
                    setFormData({ ...formData, allow_guest_access: val })
                  }
                />

                <div className="max-w-xs pt-3">
                  <NumberRuleField
                    id="rag-guest-limit"
                    label={t(locale, "adminSettings.guestLimitLabel")}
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
            </div>
          </section>

          {/* Section 3 */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 px-5 sm:px-6 lg:px-8 py-7">
            <div className="lg:col-span-4 space-y-1">
              <h2 className="text-sm font-semibold text-ink">
                {t(locale, "adminSettings.secRetrievalTitle")}
              </h2>
              <p className="text-xs text-umber leading-relaxed max-w-[34ch]">
                {t(locale, "adminSettings.secRetrievalDesc")}
              </p>
            </div>

            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <NumberRuleField
                id="rag-top-k"
                label={t(locale, "adminSettings.topKLabel")}
                min={1}
                max={12}
                value={formData.top_k}
                helper={t(locale, "adminSettings.topKHelper")}
                onChange={(val) => setFormData({ ...formData, top_k: val })}
              />

              <NumberRuleField
                id="rag-min-similarity"
                label={t(locale, "adminSettings.minSimLabel")}
                min={0.1}
                max={0.95}
                step={0.05}
                value={formData.min_similarity_threshold}
                helper={t(locale, "adminSettings.minSimHelper")}
                onChange={(val) =>
                  setFormData({ ...formData, min_similarity_threshold: val })
                }
              />

              <NumberRuleField
                id="rag-max-question"
                label={t(locale, "adminSettings.maxQuestionLabel")}
                min={50}
                max={1000}
                value={formData.max_question_length}
                onChange={(val) =>
                  setFormData({ ...formData, max_question_length: val })
                }
              />

              <NumberRuleField
                id="rag-max-tokens"
                label={t(locale, "adminSettings.maxTokensLabel")}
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
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 px-5 sm:px-6 lg:px-8 py-7">
            <div className="lg:col-span-4 space-y-1">
              <h2 className="text-sm font-semibold text-ink">
                {t(locale, "adminSettings.secPdfTitle")}
              </h2>
              <p className="text-xs text-umber leading-relaxed max-w-[34ch]">
                {t(locale, "adminSettings.secPdfDesc")}
              </p>
              <p className="font-mono text-[11px] text-muted pt-1 tabular-nums">
                {t(locale, "adminSettings.lastSaved", {
                  date: formattedUpdatedAt,
                })}
              </p>
            </div>

            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-5 max-w-lg">
              <NumberRuleField
                id="rag-max-pdf-mb"
                label={t(locale, "adminSettings.maxPdfMbLabel")}
                min={1}
                max={25}
                value={formData.max_pdf_size_mb}
                onChange={(val) =>
                  setFormData({ ...formData, max_pdf_size_mb: val })
                }
              />

              <NumberRuleField
                id="rag-max-pdf-pages"
                label={t(locale, "adminSettings.maxPdfPagesLabel")}
                min={1}
                max={300}
                value={formData.max_pdf_pages}
                onChange={(val) =>
                  setFormData({ ...formData, max_pdf_pages: val })
                }
              />
            </div>
          </section>

          {/* Flush Sticky Bottom Save Bar */}
          <div className="sticky bottom-0 z-20 mt-auto border-t border-ink/12 bg-canvas px-5 sm:px-6 lg:px-8 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-umber">
              {isDirty
                ? t(locale, "adminSettings.unsavedChanges")
                : t(locale, "adminSettings.syncedPolicy")}
            </p>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleReset}
                disabled={!isDirty || isSaving}
                className="border border-ink/18 bg-surface px-3.5 py-2 text-xs font-medium text-ink hover:bg-stone disabled:opacity-40 transition-colors"
              >
                {t(locale, "adminSettings.discard")}
              </button>

              <button
                type="submit"
                disabled={!isDirty || isSaving}
                className="inline-flex items-center gap-1.5 bg-ink hover:bg-ink-hover disabled:opacity-40 px-4 py-2 text-xs font-medium text-canvas transition-colors"
              >
                {isSaving && <Loader2 size={14} className="animate-spin" />}
                <span>
                  {isSaving
                    ? t(locale, "adminSettings.saving")
                    : t(locale, "adminSettings.saveRules")}
                </span>
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
