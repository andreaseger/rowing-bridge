import { useEffect, useState } from "react";

import { CollapseIcon, ExpandIcon } from "../widgets/icons";

function isFullscreen(): boolean {
  return (
    document.fullscreenElement != null ||
    window.matchMedia?.("(display-mode: fullscreen)").matches === true
  );
}

/**
 * Fallback for running in a browser tab or an install that predates the
 * fullscreen manifest. Kept as its own button: requesting fullscreen consumes
 * the tap's user activation, which the Bluetooth/USB choosers also need.
 */
export default function FullscreenToggle({ className = "" }: { className?: string }) {
  const [active, setActive] = useState(isFullscreen);
  const supported = typeof document !== "undefined" && document.fullscreenEnabled;

  useEffect(() => {
    const update = () => setActive(isFullscreen());
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);

  if (!supported) return null;

  const toggle = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    } else {
      void document.documentElement.requestFullscreen({ navigationUI: "hide" }).catch(() => {});
    }
  };

  const label = active ? "Exit full screen" : "Full screen";
  return (
    <button
      type="button"
      onClick={toggle}
      className={`icon-btn ${className}`}
      aria-label={label}
      title={label}
    >
      {active ? <CollapseIcon /> : <ExpandIcon />}
    </button>
  );
}
