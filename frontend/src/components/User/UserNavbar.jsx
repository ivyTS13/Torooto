import React, { useState, useRef, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { motion as Motion, AnimatePresence } from "framer-motion";
import { Menu, X } from "lucide-react";
import useAuthStore from "../../stores/authStore";
import useLocaleStore from "../../stores/localeStore";
import useRagConsultationStore from "../../stores/ragConsultationStore";
import { t } from "../../i18n/translations";
import EngravedAvatar from "../common/EngravedAvatar";
import {
  GuestPreferencesMenu,
  MenuPreferencesBlock,
} from "../common/PreferencesControls";
import ArchiveGuideDrawer from "../rag/ArchiveGuideDrawer";

const NAV_ITEMS = [
  { key: "nav.reading", to: "/" },
  { key: "nav.decks", to: "/tarot" },
  { key: "nav.piles", to: "/piles" },
];

const RITUAL_EASE = [0.22, 1, 0.36, 1];

export default function UserNavbar({ currentPath: propPath }) {
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const locale = useLocaleStore((state) => state.locale);
  const openGuideDrawer = useRagConsultationStore((state) => state.openGuideDrawer);
  const isGuideOpen = useRagConsultationStore((state) => state.isGuideOpen);
  const navigate = useNavigate();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const dropdownRef = useRef(null);
  const navContainerRef = useRef(null);
  const location = useLocation();
  const currentPath = propPath || location.pathname;

  const toggleDropdown = () => {
    setDropdownOpen((prev) => !prev);
    setMobileMenuOpen(false);
  };

  const toggleMobileMenu = () => {
    setMobileMenuOpen((prev) => !prev);
    setDropdownOpen(false);
  };

  const handleLogout = () => {
    logout();
    setDropdownOpen(false);
    setMobileMenuOpen(false);
    navigate("/login");
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
      if (
        navContainerRef.current &&
        !navContainerRef.current.contains(event.target)
      ) {
        setMobileMenuOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setDropdownOpen(false);
        setMobileMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const isNavItemActive = (to) =>
    to === "/"
      ? currentPath === "/"
      : currentPath === to || currentPath.startsWith(`${to}/`);

  return (
    <header
      ref={navContainerRef}
      className="fixed top-0 left-0 right-0 z-[60] border-b border-ink/10 bg-canvas font-sans"
    >
      <nav
        aria-label="Primary navigation"
        className="flex h-14 w-full items-center justify-between gap-4 px-4 sm:px-6 lg:px-8"
      >
        <Link
          to="/"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Torooto"
          className="flex shrink-0 items-center gap-2.5 py-1 text-ink transition-opacity hover:opacity-75 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 22 30"
            className="h-6 w-auto shrink-0"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <rect x="1" y="1" width="20" height="28" rx="1.5" fill="currentColor" />
            <circle cx="11" cy="15" r="4.5" stroke="rgb(var(--t-canvas))" strokeWidth="1.25" />
          </svg>
          <span className="font-serif text-[22px] font-semibold tracking-[0.14em] leading-none">
            TOROOTO
          </span>
        </Link>

        {/* Desktop & Tablet Navigation */}
        <div className="flex items-center gap-3 md:gap-5">
          <div className="hidden md:flex items-center border-r border-ink/10 pr-5 gap-1">
            {NAV_ITEMS.map((item) => {
              const isActive = isNavItemActive(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`relative px-3 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink ${
                    isActive
                      ? "font-medium text-ink"
                      : "text-umber hover:text-ink"
                  }`}
                >
                  {t(locale, item.key)}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-3 -bottom-[11px] h-[1.5px] bg-ink"
                    />
                  )}
                </Link>
              );
            })}

            <button
              type="button"
              onClick={openGuideDrawer}
              className={`relative px-3 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink ${
                isGuideOpen
                  ? "font-medium text-ink"
                  : "text-umber hover:text-ink"
              }`}
            >
              {t(locale, "nav.guide")}
              {isGuideOpen && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-3 -bottom-[11px] h-[1.5px] bg-ink"
                />
              )}
            </button>
          </div>

          <div className="relative shrink-0" ref={dropdownRef}>
            {user ? (
              <>
                <button
                  type="button"
                  onClick={toggleDropdown}
                  aria-label="Open account menu"
                  aria-expanded={dropdownOpen}
                  aria-haspopup="menu"
                  className="flex items-center p-0.5 transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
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
                      transition={{ duration: 0.16, ease: RITUAL_EASE }}
                      className="absolute right-0 mt-2 w-64 max-w-[calc(100vw-1.5rem)] border border-ink/12 bg-surface shadow-plate overflow-hidden z-50"
                    >
                      <div className="border-b border-ink/10 px-4 py-3">
                        <p className="text-sm font-medium text-ink truncate">
                          {user.name || t(locale, "profile.memberFallback")}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-umber truncate">
                          {user.email}
                        </p>
                      </div>

                      <div className="py-1">
                        {user.is_superuser && (
                          <Link
                            role="menuitem"
                            to="/admin"
                            onClick={() => setDropdownOpen(false)}
                            className="block px-4 py-2 text-xs font-medium text-ink hover:bg-stone transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
                          >
                            {t(locale, "nav.adminConsole")}
                          </Link>
                        )}
                        <Link
                          role="menuitem"
                          to={user.is_superuser ? "/admin/profile" : "/profile"}
                          onClick={() => setDropdownOpen(false)}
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
                  onClick={() => setMobileMenuOpen(false)}
                  className="inline-flex items-center border border-ink/20 bg-surface px-3.5 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-ink hover:text-canvas focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
                >
                  {t(locale, "nav.signIn")}
                </Link>
              </div>
            )}
          </div>

          {/* Mobile Menu Trigger */}
          <button
            type="button"
            onClick={toggleMobileMenu}
            aria-label={
              mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"
            }
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-primary-drawer"
            className="md:hidden inline-flex items-center justify-center p-2 border border-ink/15 bg-surface text-ink hover:bg-stone transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
          >
            {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </nav>

      {/* Mobile Drawer Panel */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <Motion.div
            id="mobile-primary-drawer"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: RITUAL_EASE }}
            className="md:hidden border-t border-ink/10 bg-canvas px-4 py-1 shadow-plate"
          >
            <div className="flex flex-col divide-y divide-ink/10">
              {NAV_ITEMS.map((item) => {
                const isActive = isNavItemActive(item.to);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center justify-between py-3 px-1 text-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink ${
                      isActive
                        ? "font-medium text-ink"
                        : "text-umber hover:text-ink"
                    }`}
                  >
                    <span>{t(locale, item.key)}</span>
                  </Link>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openGuideDrawer();
                }}
                className="flex items-center justify-between py-3 px-1 text-sm text-umber hover:text-ink transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
              >
                <span>{t(locale, "nav.guide")}</span>
              </button>
            </div>
          </Motion.div>
        )}
      </AnimatePresence>

      <ArchiveGuideDrawer />
    </header>
  );
}
