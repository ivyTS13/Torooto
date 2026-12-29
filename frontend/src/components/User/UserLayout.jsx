import React from "react";
import UserNavbar from "./UserNavbar";

export default function PageLayout({ children, currentPath }) {
  return (
    <div className="tarot-canvas min-h-[100dvh] bg-canvas text-ink overflow-x-clip">
      <UserNavbar currentPath={currentPath} />
      <main className="relative flex min-h-[100dvh] w-full flex-col pt-14">
        {children}
      </main>
    </div>
  );
}
