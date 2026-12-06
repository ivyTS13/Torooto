import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import useAuthStore from "../stores/authStore";
import PageLayout from "../components/User/UserLayout";

const Login = () => {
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
      <div className="relative z-10 w-full max-w-[360px] mx-auto py-8 sm:py-12 font-sans">
        <div className="mb-7">
          <h1 className="font-display text-2xl sm:text-3xl tracking-[0.06em] uppercase text-[#F7F3EB]">
            Sign in
          </h1>
          <p className="mt-2 text-sm text-[#9E9689]">
            Continue to your saved readings.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 border-l-2 border-[#8B3A32] bg-[#5E1914]/25 px-3.5 py-2.5 text-xs leading-relaxed text-[#F2DCD8]"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="login-email"
              className="block text-xs font-medium text-[#CFC7BA]"
            >
              Email
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              spellCheck={false}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-11 w-full rounded-sm border border-white/[0.14] bg-[#111015] px-3.5 text-sm text-[#F5F0E6] placeholder:text-[#6E675F] transition-colors focus:outline-none focus:border-[#C5A059]"
              placeholder="you@example.com"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="login-password"
              className="block text-xs font-medium text-[#CFC7BA]"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11 w-full rounded-sm border border-white/[0.14] bg-[#111015] pl-3.5 pr-16 text-sm text-[#F5F0E6] placeholder:text-[#6E675F] transition-colors focus:outline-none focus:border-[#C5A059]"
                placeholder="Enter your password"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-pressed={showPassword}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-sm px-2 py-1 text-xs font-medium text-[#9E9689] hover:text-[#DFC285] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="h-11 w-full mt-2 px-4 rounded-sm bg-[#C5A059] hover:bg-[#D2B06B] text-[#0B0A0E] text-sm font-semibold transition-colors active:scale-[0.99] disabled:opacity-60 flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8E2D5]"
          >
            {isLoading ? (
              <Loader2 className="animate-spin" size={16} />
            ) : (
              <span>Sign in</span>
            )}
          </button>
        </form>

        <div className="mt-7 pt-5 border-t border-white/[0.08]">
          <p className="text-xs text-[#9E9689]">
            New to Torooto?{" "}
            <Link
              to="/register"
              className="font-medium text-[#DFC285] hover:text-[#F7F3EB] transition-colors rounded focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
            >
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </PageLayout>
  );
};

export default Login;
