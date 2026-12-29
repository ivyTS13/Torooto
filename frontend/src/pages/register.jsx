import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import useAuthStore from "../stores/authStore";
import useLocaleStore from "../stores/localeStore";
import { t } from "../i18n/translations";
import PageLayout from "../components/User/UserLayout";
import TermsModal from "../components/auth/TermsModal";

const Register = () => {
  const locale = useLocaleStore((state) => state.locale);
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    name: "",
    birthday: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showTermsError, setShowTermsError] = useState(false);
  const [isTermsOpen, setIsTermsOpen] = useState(false);

  const { register, isLoading, error, clearError } = useAuthStore();
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    clearError();
    if (!acceptedTerms) {
      setShowTermsError(true);
      return;
    }
    setShowTermsError(false);
    const success = await register({
      ...formData,
      accepted_terms: true,
    });
    if (success) navigate("/");
  };

  const handleAcceptTermsFromModal = () => {
    setAcceptedTerms(true);
    setShowTermsError(false);
    setIsTermsOpen(false);
  };

  const termsErrorMessage = showTermsError
    ? t(locale, "auth.termsRequiredError")
    : "";

  return (
    <PageLayout currentPath="/register">
      <div className="w-full min-h-[calc(100dvh-3.5rem)] grid grid-cols-1 lg:grid-cols-12 font-sans">
        {/* Left Editorial Plane */}
        <div className="hidden lg:flex lg:col-span-7 flex-col justify-between bg-stone border-r border-ink/10 p-12 xl:p-16">
          <p className="font-mono text-xs text-umber">
            {t(locale, "auth.studioLabel")}
          </p>

          <div className="space-y-8 max-w-lg">
            <div className="flex items-end gap-4">
              <div className="aspect-[3/5] w-16 border border-ink/20 bg-surface" />
              <div className="aspect-[3/5] w-20 bg-card-back border border-card-line/15" />
              <div className="aspect-[3/5] w-16 border border-ink/25 bg-canvas" />
            </div>
            <h2 className="font-serif text-4xl xl:text-5xl font-normal leading-[1.08] tracking-[-0.015em] text-ink">
              {t(locale, "auth.registerHeadline")}
            </h2>
          </div>

          <p className="text-xs text-umber">
            {t(locale, "auth.registerFootnote")}
          </p>
        </div>

        {/* Right Form Plane */}
        <div className="lg:col-span-5 flex items-center justify-center px-6 sm:px-12 py-12 bg-canvas">
          <div className="w-full max-w-sm">
            <div className="mb-8">
              <h1 className="font-serif text-3xl sm:text-4xl font-normal text-ink">
                {t(locale, "auth.registerTitle")}
              </h1>
              <p className="mt-2 text-sm text-umber">
                {t(locale, "auth.registerSubtitle")}
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-5 border-l-2 border-carmine bg-carmine/[0.08] px-3.5 py-2.5 text-xs leading-relaxed text-carmine"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="register-name"
                  className="block text-xs font-medium text-ink"
                >
                  {t(locale, "auth.nameLabel")}
                </label>
                <input
                  id="register-name"
                  type="text"
                  name="name"
                  autoComplete="name"
                  value={formData.name}
                  onChange={handleChange}
                  placeholder={t(locale, "auth.namePlaceholder")}
                  className="h-11 w-full border border-ink/18 bg-surface px-3.5 text-base md:text-sm text-ink placeholder:text-muted transition-colors focus:outline-none focus:border-ink"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="register-email"
                  className="block text-xs font-medium text-ink"
                >
                  {t(locale, "auth.emailLabel")}
                </label>
                <input
                  id="register-email"
                  type="email"
                  name="email"
                  autoComplete="email"
                  spellCheck={false}
                  value={formData.email}
                  onChange={handleChange}
                  placeholder={t(locale, "auth.emailPlaceholder")}
                  className="h-11 w-full border border-ink/18 bg-surface px-3.5 text-base md:text-sm text-ink placeholder:text-muted transition-colors focus:outline-none focus:border-ink"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="register-password"
                  className="block text-xs font-medium text-ink"
                >
                  {t(locale, "auth.passwordLabel")}
                </label>
                <div className="relative">
                  <input
                    id="register-password"
                    type={showPassword ? "text" : "password"}
                    name="password"
                    autoComplete="new-password"
                    value={formData.password}
                    onChange={handleChange}
                    placeholder={t(locale, "auth.registerPasswordPlaceholder")}
                    className="h-11 w-full border border-ink/18 bg-surface pl-3.5 pr-16 text-base md:text-sm text-ink placeholder:text-muted transition-colors focus:outline-none focus:border-ink"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-pressed={showPassword}
                    className="absolute right-2 top-1/2 -translate-y-1/2 px-2 py-1 text-xs font-medium text-umber hover:text-ink transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
                  >
                    {showPassword
                      ? t(locale, "auth.hide")
                      : t(locale, "auth.show")}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="register-birthday"
                  className="block text-xs font-medium text-ink"
                >
                  {t(locale, "auth.dobLabel")}
                </label>
                <input
                  id="register-birthday"
                  type="date"
                  name="birthday"
                  autoComplete="bday"
                  value={formData.birthday}
                  onChange={handleChange}
                  className="h-11 w-full border border-ink/18 bg-surface px-3.5 text-base md:text-sm text-ink font-mono tabular-nums transition-colors focus:outline-none focus:border-ink"
                  required
                />
              </div>

              <div className="pt-1 space-y-1.5">
                <div className="flex items-start gap-2.5">
                  <input
                    id="register-terms"
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(e) => {
                      setAcceptedTerms(e.target.checked);
                      if (e.target.checked) setShowTermsError(false);
                    }}
                    aria-invalid={Boolean(termsErrorMessage)}
                    aria-describedby={termsErrorMessage ? "register-terms-error" : undefined}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-ink border border-ink/25 cursor-pointer"
                  />
                  <div className="text-xs leading-relaxed text-umber">
                    <label
                      htmlFor="register-terms"
                      className="cursor-pointer select-none"
                    >
                      {t(locale, "auth.agreePrefix")}
                    </label>{" "}
                    <button
                      type="button"
                      onClick={() => setIsTermsOpen(true)}
                      className="font-medium text-ink underline underline-offset-4 hover:text-bronze transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
                    >
                      {t(locale, "auth.termsLink")}
                    </button>
                    .
                  </div>
                </div>
                {termsErrorMessage && (
                  <p
                    id="register-terms-error"
                    role="alert"
                    className="text-xs text-carmine pl-6"
                  >
                    {termsErrorMessage}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="h-11 w-full mt-2 px-4 bg-ink hover:bg-ink-hover text-canvas text-sm font-medium transition-colors active:scale-[0.99] disabled:opacity-60 flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2"
              >
                {isLoading ? (
                  <Loader2 className="animate-spin" size={16} />
                ) : (
                  <span>{t(locale, "auth.createAccountBtn")}</span>
                )}
              </button>
            </form>

            <div className="mt-7 pt-5 border-t border-ink/10">
              <p className="text-xs text-umber">
                {t(locale, "auth.alreadyHaveAccount")}{" "}
                <Link
                  to="/login"
                  className="font-medium text-ink underline underline-offset-4 hover:text-bronze transition-colors"
                >
                  {t(locale, "auth.signInBtn")}
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
      <TermsModal
        isOpen={isTermsOpen}
        onClose={() => setIsTermsOpen(false)}
        onAccept={handleAcceptTermsFromModal}
      />
    </PageLayout>
  );
};

export default Register;
