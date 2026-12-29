import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import useAuthStore from "../stores/authStore";
import useLocaleStore from "../stores/localeStore";
import { t } from "../i18n/translations";
import PageLayout from "../components/User/UserLayout";

const Login = () => {
  const locale = useLocaleStore((state) => state.locale);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const { login, isLoading, error, clearError } = useAuthStore();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    clearError();
    const success = await login(email, password);
    if (success) {
      const user = useAuthStore.getState().user;
      if (user?.is_superuser) {
        navigate("/admin", { replace: true });
      } else {
        navigate("/", { replace: true });
      }
    }
  };

  return (
    <PageLayout currentPath="/login">
      <div className="w-full min-h-[calc(100dvh-3.5rem)] grid grid-cols-1 lg:grid-cols-12 font-sans">
        {/* Left Editorial Plane */}
        <div className="hidden lg:flex lg:col-span-7 flex-col justify-between bg-stone border-r border-ink/10 p-12 xl:p-16">
          <p className="font-mono text-xs text-umber">
            {t(locale, "auth.studioLabel")}
          </p>

          <div className="space-y-8 max-w-lg">
            <div className="flex items-end gap-4">
              <div className="aspect-[3/5] w-16 bg-card-back border border-card-line/15" />
              <div className="aspect-[3/5] w-20 border border-ink/25 bg-canvas" />
              <div className="aspect-[3/5] w-16 border border-ink/20 bg-surface" />
            </div>
            <h2 className="font-serif text-4xl xl:text-5xl font-normal leading-[1.08] tracking-[-0.015em] text-ink">
              {t(locale, "auth.loginHeadline")}
            </h2>
          </div>

          <p className="text-xs text-umber">
            {t(locale, "auth.loginFootnote")}
          </p>
        </div>

        {/* Right Form Plane */}
        <div className="lg:col-span-5 flex items-center justify-center px-6 sm:px-12 py-12 bg-canvas">
          <div className="w-full max-w-sm">
            <div className="mb-8">
              <h1 className="font-serif text-3xl sm:text-4xl font-normal text-ink">
                {t(locale, "auth.loginTitle")}
              </h1>
              <p className="mt-2 text-sm text-umber">
                {t(locale, "auth.loginSubtitle")}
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
                  htmlFor="login-email"
                  className="block text-xs font-medium text-ink"
                >
                  {t(locale, "auth.emailLabel")}
                </label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  spellCheck={false}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-11 w-full border border-ink/18 bg-surface px-3.5 text-base md:text-sm text-ink placeholder:text-muted transition-colors focus:outline-none focus:border-ink"
                  placeholder={t(locale, "auth.emailPlaceholder")}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="login-password"
                  className="block text-xs font-medium text-ink"
                >
                  {t(locale, "auth.passwordLabel")}
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-11 w-full border border-ink/18 bg-surface pl-3.5 pr-16 text-base md:text-sm text-ink placeholder:text-muted transition-colors focus:outline-none focus:border-ink"
                    placeholder={t(locale, "auth.passwordPlaceholder")}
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

              <button
                type="submit"
                disabled={isLoading}
                className="h-11 w-full mt-2 px-4 bg-ink hover:bg-ink-hover text-canvas text-sm font-medium transition-colors active:scale-[0.99] disabled:opacity-60 flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2"
              >
                {isLoading ? (
                  <Loader2 className="animate-spin" size={16} />
                ) : (
                  <span>{t(locale, "auth.signInBtn")}</span>
                )}
              </button>
            </form>

            <div className="mt-7 pt-5 border-t border-ink/10">
              <p className="text-xs text-umber">
                {t(locale, "auth.newToTorooto")}{" "}
                <Link
                  to="/register"
                  className="font-medium text-ink underline underline-offset-4 hover:text-bronze transition-colors"
                >
                  {t(locale, "auth.createAnAccount")}
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </PageLayout>
  );
};

export default Login;
