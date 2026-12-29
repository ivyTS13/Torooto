import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion as Motion, AnimatePresence } from "framer-motion";
import { Menu, X } from "lucide-react";
import useAuthStore from "../stores/authStore";
import useLocaleStore from "../stores/localeStore";
import useRagConsultationStore from "../stores/ragConsultationStore";
import { t } from "../i18n/translations";
import EngravedAvatar from "./common/EngravedAvatar";
import {
  GuestPreferencesMenu,
  MenuPreferencesBlock,
} from "./common/PreferencesControls";
import ArchiveGuideDrawer from "./rag/ArchiveGuideDrawer";

const Navbar = ({
  toggleSidebar,
  sidebarOpen,
  dropdownOpen,
  toggleDropdown,
  dropdownRef,
}) => {
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const locale = useLocaleStore((state) => state.locale);
  const openGuideDrawer = useRagConsultationStore((state) => state.openGuideDrawer);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-[60] h-14 bg-canvas border-b border-ink/10 font-sans">
      <div className="flex h-full items-center justify-between px-4 sm:px-5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={t(locale, "adminNav.toggleSidebarAria")}
            aria-expanded={sidebarOpen}
            className="p-2 text-umber hover:text-ink hover:bg-ink/[0.05] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
          >
            {sidebarOpen && <X size={18} className="lg:hidden" />}
            <Menu size={18} className={sidebarOpen ? "hidden lg:block" : "block"} />
          </button>

          <Link
            to="/admin"
            className="flex items-center gap-2.5 py-1 text-ink transition-opacity hover:opacity-75 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 22 30"
              className="h-5 w-auto shrink-0"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <rect x="1" y="1" width="20" height="28" rx="1.5" fill="currentColor" />
              <circle cx="11" cy="15" r="4.5" stroke="rgb(var(--t-canvas))" strokeWidth="1.25" />
            </svg>
            <span className="font-serif text-[20px] font-semibold tracking-[0.14em] leading-none">
              TOROOTO
            </span>
            <span className="hidden sm:inline-block border-l border-ink/15 pl-2.5 font-mono text-[10px] uppercase tracking-[0.14em] text-umber">
              {t(locale, "adminNav.adminBadge")}
            </span>
          </Link>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={openGuideDrawer}
            aria-label={t(locale, "adminNav.openGuideAria")}
            className="text-sm text-umber hover:text-ink transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
          >
            {t(locale, "nav.guide")}
          </button>

          <div className="relative" ref={dropdownRef}>
            {user ? (
              <>
                <button
                  type="button"
                  onClick={toggleDropdown}
                  aria-label={t(locale, "adminNav.openAccountMenuAria")}
                  aria-expanded={dropdownOpen}
                  aria-haspopup="menu"
                  className="flex items-center p-0.5 hover:opacity-80 transition-opacity focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
                >
                  <EngravedAvatar user={user} size={30} />
                </button>

                <AnimatePresence>
                  {dropdownOpen && (
                    <Motion.div
                      role="menu"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 4 }}
                      transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute right-0 mt-2 w-64 max-w-[calc(100vw-1.5rem)] border border-ink/12 bg-surface shadow-plate overflow-hidden z-50"
                    >
                      <div className="px-4 py-3 border-b border-ink/10">
                        <p className="text-sm font-medium text-ink truncate">
                          {user.name || t(locale, "adminNav.adminFallback")}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-umber truncate">
                          {user.email}
                        </p>
                      </div>

                      <div className="py-1">
                        <Link
                          role="menuitem"
                          to="/admin/profile"
                          onClick={toggleDropdown}
                          className="block px-4 py-2 text-xs font-medium text-ink hover:bg-stone transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
                        >
                          {t(locale, "nav.profile")}
                        </Link>
                      </div>

                      <MenuPreferencesBlock />

                      <div className="border-t border-ink/10 py-1">
                        <button
                          role="menuitem"
                          type="button"
                          onClick={handleLogout}
                          className="w-full text-left px-4 py-2 text-xs font-medium text-carmine hover:bg-carmine/[0.08] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
                        >
                          {t(locale, "nav.signOut")}
                        </button>
                      </div>
                    </Motion.div>
                  )}
                </AnimatePresence>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <GuestPreferencesMenu />
                <Link
                  to="/login"
                  className="inline-flex items-center px-3.5 py-1.5 border border-ink/20 bg-surface text-xs font-medium text-ink hover:bg-ink hover:text-canvas transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
                >
                  {t(locale, "nav.signIn")}
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      <ArchiveGuideDrawer />
    </header>
  );
};

export default Navbar;
