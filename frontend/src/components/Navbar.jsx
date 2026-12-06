import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion as Motion, AnimatePresence } from "framer-motion";
import { Menu, X } from "lucide-react";
import useAuthStore from "../stores/authStore";
import useRagConsultationStore from "../stores/ragConsultationStore";
import EngravedAvatar from "./common/EngravedAvatar";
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
  const openGuideDrawer = useRagConsultationStore((state) => state.openGuideDrawer);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-[60] h-16 bg-[#0B0A0E]/95 backdrop-blur-md border-b border-[#C5A059]/20 font-sans">
      <div className="flex h-full items-center justify-between px-4 md:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label="Toggle sidebar navigation"
            aria-expanded={sidebarOpen}
            className="p-2 rounded-sm text-[#9E9689] hover:text-[#F5F0E6] hover:bg-white/[0.05] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
          >
            {sidebarOpen && <X size={20} className="lg:hidden" />}
            <Menu size={20} className={sidebarOpen ? "hidden lg:block" : "block"} />
          </button>

          <Link
            to="/admin"
            className="flex items-center gap-3 rounded-sm px-1 py-1 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
          >
            <span className="font-display text-base md:text-lg tracking-[0.18em] uppercase text-[#F7F3EB]">
              Torooto
            </span>
            <span className="hidden sm:inline-block border-l border-[#C5A059]/30 pl-3 font-mono text-[11px] uppercase tracking-[0.16em] text-[#9E9689]">
              Admin
            </span>
          </Link>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={openGuideDrawer}
            aria-label="Open Sanctuary Guide"
            className="px-2.5 py-1.5 font-display text-xs uppercase tracking-[0.14em] text-[#9E9689] hover:text-[#DFC285] transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
          >
            Guide
          </button>

          <div className="relative" ref={dropdownRef}>
            {user ? (
              <>
                <button
                  type="button"
                  onClick={toggleDropdown}
                  aria-label="Open account menu"
                  aria-expanded={dropdownOpen}
                  aria-haspopup="menu"
                  className="flex items-center p-1 rounded-sm hover:bg-white/[0.05] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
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
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                      className="folio-plate folio-inset absolute right-0 mt-2.5 w-60 rounded-sm overflow-hidden z-50"
                    >
                      <div className="px-4 py-3.5 border-b border-[#C5A059]/20 bg-[#18161F]">
                        <p className="text-sm font-semibold text-[#F7F3EB] truncate">
                          {user.name || "Admin"}
                        </p>
                        <p className="mt-0.5 font-mono text-xs text-[#9E9689] truncate">
                          {user.email}
                        </p>
                      </div>

                      <div className="p-1.5 space-y-0.5">
                        <Link
                          role="menuitem"
                          to="/admin/profile"
                          onClick={toggleDropdown}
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
                className="inline-flex items-center px-3.5 py-1.5 border border-[#C5A059]/35 bg-[#141218] text-xs font-medium text-[#F5F0E6] rounded-sm transition-colors hover:border-[#C5A059]/70 hover:text-[#DFC285] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
              >
                Sign in
              </Link>
            )}
          </div>
        </div>
      </div>

      <ArchiveGuideDrawer />
    </header>
  );
};

export default Navbar;
