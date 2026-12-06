import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import useAuthStore from "../stores/authStore";
import PageLayout from "../components/User/UserLayout";

const Register = () => {
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    name: "",
    birthday: "",
  });
  const [showPassword, setShowPassword] = useState(false);

  const { register, isLoading, error, clearError } = useAuthStore();
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    clearError();
    const success = await register(formData);
    if (success) navigate("/");
  };

  return (
    <PageLayout currentPath="/register">
      <div className="relative z-10 w-full max-w-[360px] mx-auto py-8 sm:py-12 font-sans">
        <div className="mb-7">
          <h1 className="font-display text-2xl sm:text-3xl tracking-[0.06em] uppercase text-[#F7F3EB]">
            Create account
          </h1>
          <p className="mt-2 text-sm text-[#9E9689]">
            Save spreads and keep a history of your draws.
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
              htmlFor="register-name"
              className="block text-xs font-medium text-[#CFC7BA]"
            >
              Name
            </label>
            <input
              id="register-name"
              type="text"
              name="name"
              autoComplete="name"
              value={formData.name}
              onChange={handleChange}
              placeholder="Your name"
              className="h-11 w-full rounded-sm border border-white/[0.14] bg-[#111015] px-3.5 text-sm text-[#F5F0E6] placeholder:text-[#6E675F] transition-colors focus:outline-none focus:border-[#C5A059]"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="register-email"
              className="block text-xs font-medium text-[#CFC7BA]"
            >
              Email
            </label>
            <input
              id="register-email"
              type="email"
              name="email"
              autoComplete="email"
              spellCheck={false}
              value={formData.email}
              onChange={handleChange}
              placeholder="you@example.com"
              className="h-11 w-full rounded-sm border border-white/[0.14] bg-[#111015] px-3.5 text-sm text-[#F5F0E6] placeholder:text-[#6E675F] transition-colors focus:outline-none focus:border-[#C5A059]"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="register-password"
              className="block text-xs font-medium text-[#CFC7BA]"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="register-password"
                type={showPassword ? "text" : "password"}
                name="password"
                autoComplete="new-password"
                value={formData.password}
                onChange={handleChange}
                placeholder="At least 6 characters"
                className="h-11 w-full rounded-sm border border-white/[0.14] bg-[#111015] pl-3.5 pr-16 text-sm text-[#F5F0E6] placeholder:text-[#6E675F] transition-colors focus:outline-none focus:border-[#C5A059]"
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

          <div className="space-y-1.5">
            <label
              htmlFor="register-birthday"
              className="block text-xs font-medium text-[#CFC7BA]"
            >
              Date of birth
            </label>
            <input
              id="register-birthday"
              type="date"
              name="birthday"
              autoComplete="bday"
              value={formData.birthday}
              onChange={handleChange}
              className="h-11 w-full rounded-sm border border-white/[0.14] bg-[#111015] px-3.5 text-sm text-[#F5F0E6] font-mono tabular-nums transition-colors focus:outline-none focus:border-[#C5A059] [color-scheme:dark]"
              required
            />
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="h-11 w-full mt-2 px-4 rounded-sm bg-[#C5A059] hover:bg-[#D2B06B] text-[#0B0A0E] text-sm font-semibold transition-colors active:scale-[0.99] disabled:opacity-60 flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8E2D5]"
          >
            {isLoading ? (
              <Loader2 className="animate-spin" size={16} />
            ) : (
              <span>Create account</span>
            )}
          </button>
        </form>

        <div className="mt-7 pt-5 border-t border-white/[0.08]">
          <p className="text-xs text-[#9E9689]">
            Already have an account?{" "}
            <Link
              to="/login"
              className="font-medium text-[#DFC285] hover:text-[#F7F3EB] transition-colors rounded focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </PageLayout>
  );
};

export default Register;
