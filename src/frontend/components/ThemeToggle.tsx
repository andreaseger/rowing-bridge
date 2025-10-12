import React, { useState, useEffect } from "react";

type Theme = "solarized-dark" | "solarized-light";

// Inline SVG components for better performance and styling control
//eslint-disable-next-line @typescript-eslint/naming-convention
const SunIcon = ({ className }: { className?: string }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={`theme-toggle-icon ${className || ""}`}
  >
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
  </svg>
);

//eslint-disable-next-line @typescript-eslint/naming-convention
const MoonIcon = ({ className }: { className?: string }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={`theme-toggle-icon ${className || ""}`}
  >
    <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z" />
  </svg>
);

export default function ThemeToggle({ className = "" }: { className: string }) {
  // Get initial theme from localStorage or system preference
  const getInitialTheme = (): Theme => {
    // Check if we're in a browser environment
    if (typeof window === "undefined") {
      return "solarized-dark"; // Default for SSR
    }

    const savedTheme = localStorage.getItem("theme") as Theme;
    if (savedTheme && (savedTheme === "solarized-dark" || savedTheme === "solarized-light")) {
      return savedTheme;
    }

    // Check system preference - default to dark if no preference is detected
    if (window.matchMedia) {
      // If light is explicitly preferred, use light; otherwise default to dark
      const lightQuery = window.matchMedia("(prefers-color-scheme: light)");
      if (lightQuery.matches) {
        return "solarized-light";
      }
    }

    // Default to dark theme when no system preference is available
    return "solarized-dark";
  };

  const [theme, setTheme] = useState<Theme>(getInitialTheme);

  // Apply theme to document
  useEffect(() => {
    // Only run in browser environment
    if (typeof window === "undefined") return;

    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("theme", theme);
  }, [theme]);

  // Listen for system theme changes
  useEffect(() => {
    // Only run in browser environment
    if (typeof window === "undefined" || !window.matchMedia) return;

    const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const lightQuery = window.matchMedia("(prefers-color-scheme: light)");

    const handleChange = () => {
      // Only update if user hasn't manually set a preference
      const savedTheme = localStorage.getItem("theme");
      if (!savedTheme) {
        if (lightQuery.matches) {
          setTheme("solarized-light");
        } else {
          // Default to dark if neither preference is detected
          setTheme("solarized-dark");
        }
      }
    };

    // Listen to both dark and light queries
    darkQuery.addEventListener("change", handleChange);
    lightQuery.addEventListener("change", handleChange);

    return () => {
      darkQuery.removeEventListener("change", handleChange);
      lightQuery.removeEventListener("change", handleChange);
    };
  }, []); // Empty dependency array - only run once on mount

  const toggleTheme = () => {
    setTheme((prevTheme) =>
      prevTheme === "solarized-dark" ? "solarized-light" : "solarized-dark",
    );
  };

  return (
    <button
      onClick={toggleTheme}
      className={`rounded-full bg-[var(--bg-highlight)] p-1.5 text-[var(--text-primary)] transition-colors hover:bg-[var(--accent-3)] hover:text-[var(--text-emphasized)] focus:ring-2 focus:ring-[var(--accent-3)] focus:outline-none ${className}`}
      aria-label={`Switch to ${theme === "solarized-dark" ? "light" : "dark"} mode`}
      title={`Switch to ${theme === "solarized-dark" ? "light" : "dark"} mode`}
    >
      {theme === "solarized-dark" ? (
        <SunIcon className="h-4 w-4" />
      ) : (
        <MoonIcon className="h-4 w-4" />
      )}
    </button>
  );
}
