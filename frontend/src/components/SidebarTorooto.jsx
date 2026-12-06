import React from "react";
import { motion as Motion, AnimatePresence } from "framer-motion";
import { Link, useLocation } from "react-router-dom";
import {
  Compass,
  Library,
  Layers,
  BookOpen,
  SlidersHorizontal,
  FileText,
  ShieldAlert,
} from "lucide-react";
import useAuthStore from "../stores/authStore";

const Sidebar = ({ isOpen, onClose }) => {
  const location = useLocation();
  const user = useAuthStore((state) => state.user);

  const publicLinks = [{ name: "Deck Catalog", icon: Library, path: "/tarot" }];
  const userLinks = [
    { name: "Reading Desk", icon: Compass, path: "/admin" },
    { name: "Saved Readings", icon: BookOpen, path: "/admin/piles" },
  ];
  const adminLinks = [
    { name: "Deck Registry", icon: Layers, path: "/admin/decks" },
    { name: "PDF Knowledge", icon: FileText, path: "/admin/rag/documents" },
    { name: "AI & RAG Rules", icon: SlidersHorizontal, path: "/admin/rag/settings" },
    { name: "Usage & Security", icon: ShieldAlert, path: "/admin/rag/reports" },
  ];
  const navLinks = user
    ? [...userLinks, ...(user.is_superuser ? adminLinks : [])]
    : publicLinks;

  const handleLinkClick = () => {
    if (window.innerWidth < 1024) {
      onClose?.();
    }
  };

  const mobileClasses = isOpen
    ? "max-lg:translate-x-0 max-lg:visible max-lg:pointer-events-auto"
    : "max-lg:-translate-x-full max-lg:invisible max-lg:pointer-events-none";

  return (
    <>
      <AnimatePresence>
        {isOpen && (
          <Motion.div
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 top-16 z-40 bg-black/75 backdrop-blur-[2px] overscroll-contain lg:hidden"
          />
        )}
      </AnimatePresence>

      <aside
        aria-label="Sidebar navigation"
        className={`fixed left-0 top-16 h-[calc(100dvh-4rem)] bg-[#111015] border-r border-[#C5A059]/20 z-50 max-lg:overflow-y-auto lg:overflow-visible font-sans
          transition-[transform,visibility] duration-300 ease-ritual ${mobileClasses}
          lg:translate-x-0 lg:visible ${isOpen ? "w-60" : "w-60 lg:w-[72px]"}`}
      >
        <div className="flex flex-col h-full py-4">
          <nav className="flex-1 px-2.5">
            <ul className="space-y-1">
              {navLinks.map((link) => {
                const isActive =
                  location.pathname === link.path ||
                  (link.path !== "/admin" &&
                    location.pathname.startsWith(`${link.path}/`));
                const LinkIcon = link.icon;
                return (
                  <li key={link.name}>
                    <Link
                      to={link.path}
                      onClick={handleLinkClick}
                      className={`flex items-center rounded-sm border-l-2 transition-colors group relative focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059] ${
                        isOpen ? "px-3 py-2.5 gap-3" : "justify-center py-2.5"
                      } ${
                        isActive
                          ? "border-[#C5A059] bg-white/[0.04] text-[#DFC285] font-medium"
                          : "border-transparent text-[#9E9689] hover:text-[#F5F0E6] hover:bg-white/[0.03]"
                      }`}
                    >
                      <LinkIcon
                        className={`shrink-0 transition-colors ${
                          isActive
                            ? "text-[#C5A059]"
                            : "text-[#8E867B] group-hover:text-[#EDE7DC]"
                        }`}
                        size={18}
                      />
                      {isOpen && (
                        <span className="text-sm whitespace-nowrap truncate">
                          {link.name}
                        </span>
                      )}
                      {!isOpen && (
                        <span className="pointer-events-none absolute left-full ml-3 px-2.5 py-1.5 bg-[#141218] border border-[#C5A059]/25 text-[#F5F0E6] text-xs font-medium rounded-sm shadow-xl opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-50">
                          {link.name}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="mt-auto pt-3 border-t border-white/[0.08] px-4">
            <Link
              to="/"
              className={`flex items-center gap-2.5 text-xs text-[#9E9689] hover:text-[#DFC285] transition-colors py-1.5 ${
                isOpen ? "" : "justify-center"
              }`}
              title="Open public Reading Room"
            >
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rotate-45 bg-[#C5A059] shrink-0"
              />
              {isOpen && <span>Public Reading Room</span>}
            </Link>
          </div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
