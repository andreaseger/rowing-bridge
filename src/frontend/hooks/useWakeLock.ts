// hooks/useWakeLock.ts
import { useState, useEffect, useCallback, useRef } from "react";

// Define wake lock state interface
interface WakeLockState {
  isSupported: boolean;
  isActive: boolean;
  error: string | null;
}

export const useWakeLock = () => {
  const [state, setState] = useState<WakeLockState>({
    isSupported: "wakeLock" in navigator,
    isActive: false,
    error: null,
  });

  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const isMountedRef = useRef(true);

  // Request wake lock
  const requestWakeLock = useCallback(async (): Promise<void> => {
    if (!("wakeLock" in navigator) || !isMountedRef.current) {
      setState((prev) => ({ ...prev, error: "Wake Lock not supported" }));
      return;
    }

    try {
      wakeLockRef.current = await navigator.wakeLock.request("screen");
      setState({
        isSupported: true,
        isActive: true,
        error: null,
      });

      // Listen for automatic release (user or browser initiated)
      wakeLockRef.current.addEventListener("release", () => {
        if (isMountedRef.current) {
          setState((prev) => ({ ...prev, isActive: false }));
          wakeLockRef.current = null;
        }
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Failed to acquire wake lock";
      console.error("Wake Lock request failed:", error);
      setState((prev) => ({ ...prev, isActive: false, error: errorMessage }));
    }
  }, []);

  // Release wake lock
  const releaseWakeLock = useCallback(async (): Promise<void> => {
    if (!wakeLockRef.current || !isMountedRef.current) return;

    try {
      await wakeLockRef.current.release();
      setState((prev) => ({ ...prev, isActive: false }));
      wakeLockRef.current = null;
    } catch (error) {
      console.error("Failed to release wake lock:", error);
    }
  }, []);

  // Auto-release on visibility change (optional behavior)
  const toggleWakeLockWithVisibility = useCallback(
    (shouldActivateOnVisible = true) => {
      const handleVisibilityChange = () => {
        if (document.visibilityState === "visible" && shouldActivateOnVisible) {
          requestWakeLock();
        } else if (document.visibilityState === "hidden") {
          releaseWakeLock();
        }
      };

      document.addEventListener("visibilitychange", handleVisibilityChange);

      // Cleanup function
      return () => {
        document.removeEventListener("visibilitychange", handleVisibilityChange);
      };
    },
    [requestWakeLock, releaseWakeLock],
  );

  // Cleanup on unmount
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      // Release wake lock on unmount
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(console.error);
        wakeLockRef.current = null;
      }
    };
  }, []);

  // Auto-release if component unmounts unexpectedly
  useEffect(() => {
    return () => {
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(console.error);
      }
    };
  }, []);

  return {
    ...state,
    requestWakeLock,
    releaseWakeLock,
    toggleWakeLockWithVisibility,
  };
};
