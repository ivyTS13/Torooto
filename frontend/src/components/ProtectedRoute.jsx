import { Navigate, Outlet } from "react-router-dom";
import { Loader2 } from "lucide-react";
import useAuthStore from "../stores/authStore";

const ProtectedRoute = ({ adminOnly = false }) => {
  const user = useAuthStore((s) => s.user);
  const isSessionChecked = useAuthStore((s) => s.isSessionChecked);
  const isVerifyingSession = useAuthStore((s) => s.isVerifyingSession);
  const clearLocalSession = useAuthStore((s) => s.clearLocalSession);

  if (!isSessionChecked || isVerifyingSession) {
    return (
      <div className="tarot-canvas min-h-[calc(100dvh-3.5rem)] flex flex-col items-center justify-center bg-canvas text-ink px-6 text-center gap-3">
        <Loader2 className="animate-spin text-ink" size={26} strokeWidth={1.5} />
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-umber">
          Verifying session…
        </p>
        <button
          type="button"
          onClick={clearLocalSession}
          className="mt-2 text-xs font-medium text-umber hover:text-ink underline underline-offset-4 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
        >
          Return to Sign in
        </button>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  if (adminOnly && !user.is_superuser) return <Navigate to="/403" replace />;
  return <Outlet />;
};

export default ProtectedRoute;