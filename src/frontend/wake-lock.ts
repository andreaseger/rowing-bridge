/**
 * Keeps the screen on while enabled. Browsers drop the wake lock whenever the
 * page is hidden (screen off, app switch), so it is re-acquired as soon as the
 * page becomes visible again.
 */
export class WakeLockManager {
  private sentinel: WakeLockSentinel | null = null;
  private wanted = false;
  private readonly onVisibilityChange = (): void => {
    if (this.wanted && document.visibilityState === "visible" && !this.sentinel) {
      void this.acquire();
    }
  };

  constructor(private readonly onChange?: (active: boolean) => void) {}

  get supported(): boolean {
    return typeof navigator !== "undefined" && "wakeLock" in navigator;
  }

  get active(): boolean {
    return this.sentinel != null;
  }

  async enable(): Promise<void> {
    if (!this.supported) return;
    if (!this.wanted) {
      this.wanted = true;
      document.addEventListener("visibilitychange", this.onVisibilityChange);
    }
    await this.acquire();
  }

  async disable(): Promise<void> {
    this.wanted = false;
    if (typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", this.onVisibilityChange);
    }
    const s = this.sentinel;
    this.sentinel = null;
    if (s) {
      try {
        await s.release();
      } catch {}
    }
    this.onChange?.(false);
  }

  private async acquire(): Promise<void> {
    if (this.sentinel || document.visibilityState !== "visible") return;
    try {
      const s = await navigator.wakeLock.request("screen");
      // a concurrent acquire (enable + visibilitychange) may have won the race
      if (!this.wanted || this.sentinel) {
        await s.release();
        return;
      }
      this.sentinel = s;
      s.addEventListener("release", () => {
        if (this.sentinel === s) {
          this.sentinel = null;
          this.onChange?.(false);
        }
      });
      this.onChange?.(true);
    } catch (error) {
      console.warn("Wake lock request failed:", error);
    }
  }
}
