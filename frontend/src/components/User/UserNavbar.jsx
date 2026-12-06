import React, { useState, useRef, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { motion as Motion, AnimatePresence } from "framer-motion";
import { Menu, X } from "lucide-react";
import useAuthStore from "../../stores/authStore";
import useRagConsultationStore from "../../stores/ragConsultationStore";
import logoUrl from "../../assets/name.svg";
import EngravedAvatar from "../common/EngravedAvatar";
import ArchiveGuideDrawer from "../rag/ArchiveGuideDrawer";

const NAV_ITEMS = [
  { label: "Tarot", to: "/" },
  { label: "Decks", to: "/tarot" },
  { label: "Piles", to: "/piles" },
];

const RITUAL_EASE = [0.22, 1, 0.36, 1];

export default function UserNavbar({ currentPath: propPath }) {
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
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
      className="fixed top-0 left-0 right-0 z-[60] border-b border-[#C5A059]/20 bg-[#0B0A0E]/95 backdrop-blur-md font-sans"
    >
      <nav
        aria-label="Primary navigation"
        className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 md:px-8"
      >
        <Link
          to="/"
          onClick={() => setMobileMenuOpen(false)}
          className="flex shrink-0 items-center rounded-sm py-1 transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
        >
          <img
            src={logoUrl}
            alt="Torooto"
            width={136}
            height={30}
            className="block h-6 w-auto sm:h-7 md:h-8 object-contain"
          />
        </Link>

        {/* Desktop & Tablet Navigation */}
        <div className="flex items-center gap-3 md:gap-4">
          <div className="hidden md:flex items-center border-r border-[#C5A059]/20 pr-4 gap-2">
            {NAV_ITEMS.map((item) => {
              const isActive = isNavItemActive(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`relative px-3 py-2 font-display text-xs uppercase tracking-[0.14em] transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059] ${
                    isActive
                      ? "text-[#C5A059]"
                      : "text-[#9E9689] hover:text-[#F5F0E6]"
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-2 -bottom-[1px] h-[1px] bg-[#C5A059]"
                    />
                  )}
                </Link>
              );
            })}

            <button
              type="button"
              onClick={openGuideDrawer}
              className={`relative px-3 py-2 font-display text-xs uppercase tracking-[0.14em] transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059] ${
                isGuideOpen
                  ? "text-[#C5A059]"
                  : "text-[#9E9689] hover:text-[#F5F0E6]"
              }`}
            >
              Guide
              {isGuideOpen && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-2 -bottom-[1px] h-[1px] bg-[#C5A059]"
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
                  className="flex items-center rounded-sm p-1 transition-colors hover:bg-[#141218] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
                >
                  <EngravedAvatar user={user} size={32} className="rounded-sm" />
                </button>

                <AnimatePresence>
                  {dropdownOpen && (
                    <Motion.div
                      role="menu"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 4 }}
                      transition={{ duration: 0.2, ease: RITUAL_EASE }}
                      className="folio-plate folio-inset absolute right-0 mt-2.5 w-60 max-w-[calc(100vw-1.5rem)] rounded-sm overflow-hidden z-50"
                    >
                      <div className="border-b border-[#C5A059]/20 bg-[#18161F] px-4 py-3.5">
                        <p className="text-sm font-semibold text-[#F7F3EB] truncate">
                          {user.name || "Member"}
                        </p>
                        <p className="mt-0.5 font-mono text-xs text-[#9E9689] truncate">
                          {user.email}
                        </p>
                      </div>

                      <div className="p-1.5 space-y-0.5">
                        <Link
                          role="menuitem"
                          to={user.is_superuser ? "/admin/profile" : "/profile"}
                          onClick={() => setDropdownOpen(false)}
                          className="block px-3.5 py-2 text-xs font-medium text-[#EDE7DC] hover:bg-white/[0.05] hover:text-[#DFC285] rounded-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
                        >
                          Profile
                        </Link>

                        <div className="brass-divider my-1" />

                        <button
                          role="menuitem"
                          type="button"
                          onClick={handleLogout}
                          className="w-full text-left px-3.5 py-2 text-xs font-medium text-[#E4B8B0] hover:bg-[#5E1914]/35 hover:text-[#F7F3EB] rounded-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
                        >
                          Sign out
                        </button>
                      </div>
                    </Motion.div>
                  )}
                </AnimatePresence>
              </>
            ) : (
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex items-center rounded-sm border border-[#C5A059]/35 bg-[#141218] px-3.5 py-1.5 text-xs font-medium text-[#F5F0E6] transition-colors hover:border-[#C5A059]/70 hover:text-[#DFC285] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
              >
                Sign in
              </Link>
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
            className="md:hidden inline-flex items-center justify-center p-2 rounded-sm border border-[#C5A059]/25 bg-[#141218] text-[#F5F0E6] hover:border-[#C5A059]/60 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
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
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: RITUAL_EASE }}
            className="md:hidden border-t border-[#C5A059]/20 bg-[#121116] px-4 py-2 shadow-2xl"
          >
            <div className="flex flex-col divide-y divide-white/[0.07]">
              {NAV_ITEMS.map((item) => {
                const isActive = isNavItemActive(item.to);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center justify-between py-3 px-2 font-display text-xs uppercase tracking-[0.16em] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059] ${
                      isActive
                        ? "text-[#C5A059]"
                        : "text-[#EDE7DC] hover:text-[#DFC285]"
                    }`}
                  >
                    <span>{item.label}</span>
                  </Link>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openGuideDrawer();
                }}
                className="flex items-center justify-between py-3 px-2 font-display text-xs uppercase tracking-[0.16em] text-[#EDE7DC] hover:text-[#DFC285] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
              >
                <span>Guide</span>
              </button>
            </div>
          </Motion.div>
        )}
      </AnimatePresence>

      <ArchiveGuideDrawer />
    </header>
  );
}
