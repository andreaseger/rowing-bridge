import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";

import type { BridgeController, BridgeState } from "../bridge";
import type { SessionTracker } from "../session/tracker";
import type { LiveView } from "../session/types";

export function useBridgeState(bridge: BridgeController): BridgeState {
  return useSyncExternalStore(bridge.subscribe, bridge.getState);
}

/**
 * Polls the session tracker at `hz` and re-renders only when it changed.
 * Telemetry arrives at ~10 Hz (SmartRow); the UI does not need more than ~4 Hz.
 */
export function useLiveView(getTracker: () => SessionTracker | null, hz = 4): LiveView | null {
  const [view, setView] = useState<LiveView | null>(() => getTracker()?.live() ?? null);
  const getRef = useRef(getTracker);
  getRef.current = getTracker;

  useEffect(() => {
    let lastTracker: SessionTracker | null = null;
    let lastVersion = -1;
    const poll = () => {
      const tracker = getRef.current();
      if (!tracker) return;
      if (tracker === lastTracker && tracker.version === lastVersion) return;
      lastTracker = tracker;
      lastVersion = tracker.version;
      setView(tracker.live());
    };
    poll();
    const id = setInterval(poll, Math.max(50, 1000 / hz));
    return () => clearInterval(id);
  }, [hz]);

  return view;
}

export function useMediaQuery(query: string): boolean {
  const get = () =>
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia(query).matches
      : false;
  const [matches, setMatches] = useState(get);
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mql = window.matchMedia(query);
    const onChange = () => setMatches(mql.matches);
    onChange();
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, [query]);
  return matches;
}

/** Pixel size of an element, updated on resize */
export function useElementSize<T extends Element>(): [
  (el: T | null) => void,
  { width: number; height: number },
] {
  const [el, setEl] = useState<T | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      setSize((s) =>
        Math.round(s.width) === Math.round(r.width) && Math.round(s.height) === Math.round(r.height)
          ? s
          : { width: r.width, height: r.height },
      );
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  return [setEl, size];
}
