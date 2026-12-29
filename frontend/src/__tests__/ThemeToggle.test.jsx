import React from "react";
import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ThemeToggle from "../components/common/ThemeToggle";
import useThemeStore from "../stores/themeStore";

describe("ThemeToggle & Night Mode", () => {
  beforeEach(() => {
    window.localStorage.removeItem("torooto-theme");
    useThemeStore.getState().setTheme("light");
  });

  it("toggles dark class, data-theme attribute, and localStorage persistence cleanly", async () => {
    const user = userEvent.setup();
    render(<ThemeToggle />);

    const toggle = screen.getByRole("button", { name: /Switch to night mode/i });
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.dataset.theme).toBe("light");

    await user.click(toggle);

    expect(screen.getByRole("button", { name: /Switch to day mode/i })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(window.localStorage.getItem("torooto-theme")).toBe("dark");

    await user.click(screen.getByRole("button", { name: /Switch to day mode/i }));

    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(window.localStorage.getItem("torooto-theme")).toBe("light");
  });
});
