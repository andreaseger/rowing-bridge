import { useEffect, useState } from "react";

import { MoonIcon, SunIcon } from "../widgets/icons";

// attribute values kept from v1 so stored preferences stay valid
type Theme = "solarized-dark" | "solarized-light";

function getInitialTheme(): Theme {
  if (typeof window === "undefined") return "solarized-dark";
  const saved = localStorage.getItem("theme");
  if (saved === "solarized-dark" || saved === "solarized-light") return saved;
  // dark by default; light only when explicitly preferred by the system
  return window.matchMedia?.("(prefers-color-scheme: light)").matches
    ? "solarized-light"
    : "solarized-dark";
}

export default function ThemeToggle({ className = "" }: { className?: string }) {
  const [theme, setTheme] = useState<Theme>(getInitialTheme);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  const toggle = () => {
    const next = theme === "solarized-dark" ? "solarized-light" : "solarized-dark";
    localStorage.setItem("theme", next);
    setTheme(next);
  };

  const label = `Switch to ${theme === "solarized-dark" ? "light" : "dark"} theme`;
  return (
    <button
      type="button"
      onClick={toggle}
      className={`icon-btn ${className}`}
      aria-label={label}
      title={label}
    >
      {theme === "solarized-dark" ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}
