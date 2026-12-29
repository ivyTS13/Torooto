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
import useLocaleStore from "../stores/localeStore";
import { t } from "../i18n/translations";

const Sidebar = ({ isOpen, onClose }) => {
  const location = useLocation();
  const user = useAuthStore((state) => state.user);
  const locale = useLocaleStore((state) => state.locale);

  const publicLinks = [
    { key: "adminNav.deckCatalog", icon: Library, path: "/tarot" },
  ];
  const userLinks = [
    { key: "adminNav.readingDesk", icon: Compass, path: "/admin" },
    { key: "adminNav.savedReadings", icon: BookOpen, path: "/admin/piles" },
  ];
  const adminLinks = [
    { key: "adminNav.deckRegistry", icon: Layers, path: "/admin/decks" },
    { key: "adminNav.pdfKnowledge", icon: FileText, path: "/admin/rag/documents" },
    { key: "adminNav.aiRagRules", icon: SlidersHorizontal, path: "/admin/rag/settings" },
    { key: "adminNav.usageSecurity", icon: ShieldAlert, path: "/admin/rag/reports" },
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
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 top-14 z-40 bg-black/35 dark:bg-black/65 backdrop-blur-[1px] overscroll-contain lg:hidden"
          />
        )}
      </AnimatePresence>

      <aside
        aria-label={t(locale, "adminNav.sidebarAria")}
        className={`fixed left-0 top-14 h-[calc(100dvh-3.5rem)] bg-sidebar border-r border-ink/10 z-50 max-lg:overflow-y-auto lg:overflow-visible font-sans
          transition-[transform,visibility] duration-200 ease-ritual ${mobileClasses}
          lg:translate-x-0 lg:visible ${isOpen ? "w-52" : "w-52 lg:w-14"}`}
      >
        <div className="flex flex-col h-full py-3">
          <nav className="flex-1">
            <ul className="space-y-0.5">
              {navLinks.map((link) => {
                const label = t(locale, link.key);
                const isActive =
                  location.pathname === link.path ||
                  (link.path !== "/admin" &&
                    location.pathname.startsWith(`${link.path}/`));
                const LinkIcon = link.icon;
                return (
                  <li key={link.key}>
                    <Link
                      to={link.path}
                      onClick={handleLinkClick}
                      className={`flex items-center border-l-2 transition-colors group relative focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink ${
                        isOpen ? "px-4 py-2.5 gap-3" : "justify-center py-2.5"
                      } ${
                        isActive
                          ? "border-ink bg-ink/[0.05] text-ink font-medium"
                          : "border-transparent text-umber hover:text-ink hover:bg-ink/[0.03]"
                      }`}
                    >
                      <LinkIcon
                        className="shrink-0"
                        size={16}
                        strokeWidth={isActive ? 2 : 1.7}
                      />
                      {isOpen && (
                        <span className="text-[13px] whitespace-nowrap truncate">
                          {label}
                        </span>
                      )}
                      {!isOpen && (
                        <span className="pointer-events-none absolute left-full ml-2 px-2.5 py-1 bg-ink text-canvas text-xs font-medium shadow-md opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-50">
                          {label}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="mt-auto pt-3 border-t border-ink/10 px-4">
            <Link
              to="/"
              className={`flex items-center gap-2 text-xs text-umber hover:text-ink transition-colors py-1.5 ${
                isOpen ? "" : "justify-center"
              }`}
              title={t(locale, "adminNav.openPublicRoomTitle")}
            >
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 bg-ink shrink-0"
              />
              {isOpen && <span>{t(locale, "adminNav.publicReadingRoom")}</span>}
            </Link>
          </div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
