import React, { useRef, useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import { useSidebar } from "../hooks/useAnimatedSidebar";
import Navbar from "./Navbar";
import Sidebar from "./SidebarTorooto";

const Layout = () => {
  const {
    isOpen: sidebarOpen,
    toggle: toggleSidebar,
    close: closeSidebar,
  } = useSidebar(
    typeof window !== "undefined" ? window.innerWidth >= 1024 : true,
  );
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  const toggleDropdown = () => setDropdownOpen((prev) => !prev);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 1024) {
        closeSidebar();
      }
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [closeSidebar]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  return (
    <div className="tarot-canvas font-sans text-ink overflow-x-clip">
      <Navbar
        toggleSidebar={toggleSidebar}
        sidebarOpen={sidebarOpen}
        dropdownOpen={dropdownOpen}
        toggleDropdown={toggleDropdown}
        dropdownRef={dropdownRef}
      />

      <div className="flex pt-14">
        <Sidebar isOpen={sidebarOpen} onClose={closeSidebar} />

        <main
          className={`relative min-w-0 flex-1 ${
            sidebarOpen ? "lg:ml-52" : "lg:ml-14"
          } ml-0 flex flex-col min-h-[calc(100dvh-3.5rem)]`}
        >
          <div className="flex-1 flex flex-col min-h-0 w-full p-0">
            <Outlet context={{ sidebarOpen }} />
          </div>
        </main>
      </div>
    </div>
  );
};

export default Layout;
