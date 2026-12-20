import type { ComponentChildren } from "preact";

import type { AntUiStatus, BridgeState } from "../bridge";
import FullscreenToggle from "../components/FullscreenToggle";
import ThemeToggle from "../components/ThemeToggle";
import {
  LAP_DISTANCES,
  PACE_LIMITS,
  SPM_LIMITS,
  type AppSettings,
  type RowerMode,
  type Targets,
} from "../settings";
import { formatPace } from "../utils/format";
import { APP_VERSION } from "../version";
import { Segmented, Stepper, Toggle } from "../widgets/controls";
import {
  AntIcon,
  BluetoothIcon,
  CheckIcon,
  GearIcon,
  PlayIcon,
  SpinnerIcon,
} from "../widgets/icons";

type Props = {
  state: BridgeState;
  settings: AppSettings;
  onSettingsChange: (s: AppSettings) => void;
  onPrepareAnt: () => void;
  onStart: () => void;
  onOpenAntSettings: () => void;
  /** dev-only note, e.g. "simulated SmartRow" */
  simNote?: string | null;
};

const MODE_LABEL: Record<RowerMode, string> = { smartrow: "SmartRow", ftms: "FTMS rower" };

function antText(s: AntUiStatus): { title: string; sub: string; tone: "ok" | "muted" | "error" } {
  switch (s) {
    case "unsupported":
      return { title: "ANT+ unavailable", sub: "this browser has no WebUSB", tone: "muted" };
    case "none":
      return { title: "Pair ANT+ dongle", sub: "optional · once per device", tone: "muted" };
    case "connecting":
      return { title: "Opening dongle…", sub: "pick the ANT stick if asked", tone: "muted" };
    case "ready":
      return { title: "ANT+ ready", sub: "dongle paired · opens on start", tone: "ok" };
    case "connected":
    case "broadcasting":
      return { title: "ANT+ connected", sub: "dongle open", tone: "ok" };
    case "error":
      return { title: "ANT+ error", sub: "tap to try again", tone: "error" };
  }
}

function rowerStatusText(state: BridgeState): string {
  switch (state.rowerStatus) {
    case "requesting-device":
      return "choose your rower…";
    case "connecting-previous":
    case "connecting":
      return "connecting…";
    case "connected":
      return "connected, starting…";
    default:
      return "connecting…";
  }
}

function Row({
  label,
  children,
  hint,
}: {
  label: string;
  children: ComponentChildren;
  hint?: string;
}) {
  return (
    <div className="flex min-h-[44px] items-center justify-between gap-3">
      <div className="flex min-w-0 flex-col">
        <span className="lbl text-[12px]">{label}</span>
        {hint && <span className="text-dim truncate text-[12px]">{hint}</span>}
      </div>
      <div className="flex flex-none items-center gap-2">{children}</div>
    </div>
  );
}

export function SetupScreen({
  state,
  settings,
  onSettingsChange,
  onPrepareAnt,
  onStart,
  onOpenAntSettings,
  simNote,
}: Props) {
  const busy = state.phase === "connecting";
  const ant = antText(state.antStatus);
  const t = settings.targets;
  const setTargets = (targets: Targets) => onSettingsChange({ ...settings, targets });
  const antIconColor =
    ant.tone === "ok" ? "var(--green)" : ant.tone === "error" ? "var(--red)" : "var(--muted)";

  return (
    <div
      className="setup-bg mx-auto grid min-h-dvh max-w-[1100px] grid-cols-1 gap-3 p-3 sm:h-dvh sm:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]"
      data-testid="setup-screen"
    >
      {/* connect */}
      <section className="panel flex min-h-0 flex-col gap-3 p-4">
        <header className="flex items-baseline gap-2">
          <span className="kicker text-[14px]">Rowing Bridge</span>
          <span className="num text-dim text-[12px]" data-testid="app-version">
            v{APP_VERSION}
          </span>
        </header>
        <p className="text-muted -mt-2 text-[13px] leading-snug">
          Rower → ANT+ FE for your Garmin watch. Prop the phone up; the screen stays on.
        </p>

        <button
          type="button"
          onClick={onPrepareAnt}
          disabled={busy || state.antStatus === "unsupported" || state.antStatus === "connecting"}
          className="border-line2 bg-raised flex min-h-[64px] items-center gap-3 rounded-[10px] border px-3 text-left disabled:opacity-60"
          data-testid="ant-button"
          data-status={state.antStatus}
        >
          <span
            className="bg-bg flex h-10 w-10 flex-none items-center justify-center rounded-full"
            style={{ color: antIconColor }}
          >
            {state.antStatus === "connecting" ? (
              <SpinnerIcon className="h-5 w-5" />
            ) : ant.tone === "ok" ? (
              <CheckIcon className="h-5 w-5" />
            ) : (
              <AntIcon className="h-6 w-6" />
            )}
          </span>
          <span className="flex min-w-0 flex-col">
            <span
              className="text-[16px] font-semibold"
              style={{ color: ant.tone === "error" ? "var(--red)" : undefined }}
            >
              {ant.title}
            </span>
            <span className="text-muted truncate text-[12.5px]">{ant.sub}</span>
          </span>
          <span className="text-dim ml-auto text-[11px] font-semibold tracking-wider">1</span>
        </button>

        <button
          type="button"
          onClick={onStart}
          disabled={busy}
          className="btn-primary flex max-h-[120px] min-h-[84px] flex-1 items-center gap-3 rounded-[12px] px-4 text-left disabled:opacity-80"
          style={{ background: "var(--teal)", color: "var(--on-accent)" }}
          data-testid="start-button"
        >
          <span className="flex h-12 w-12 flex-none items-center justify-center rounded-full bg-[rgba(0,0,0,0.14)]">
            {busy ? <SpinnerIcon className="h-6 w-6" /> : <PlayIcon className="ml-0.5 h-6 w-6" />}
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="text-[22px] leading-tight font-bold">
              {busy ? "Connecting…" : "Start rowing"}
            </span>
            <span className="flex items-center gap-1 text-[13px] font-semibold opacity-80">
              <BluetoothIcon className="h-3.5 w-3.5" />
              {busy ? rowerStatusText(state) : MODE_LABEL[settings.mode]}
              {!busy && settings.recordingEnabled ? " · recording" : ""}
            </span>
          </span>
          <span className="ml-auto text-[11px] font-semibold tracking-wider opacity-60">2</span>
        </button>

        {(state.error || state.antMessage) && (
          <p className="text-red text-[13px] leading-snug" role="alert" data-testid="setup-error">
            {state.error ?? state.antMessage}
          </p>
        )}
        {simNote && <p className="text-gold text-[12px]">{simNote}</p>}
      </section>

      {/* settings */}
      <section className="panel flex min-h-0 flex-col gap-0.5 overflow-auto px-4 py-2">
        <div className="flex items-center justify-between">
          <span className="kicker text-muted text-[12px]">Session</span>
          <span className="flex gap-2">
            <button
              type="button"
              className="icon-btn"
              onClick={onOpenAntSettings}
              aria-label="ANT+ settings"
              title="ANT+ settings"
            >
              <GearIcon />
            </button>
            <FullscreenToggle />
            <ThemeToggle />
          </span>
        </div>
        <Row label="Rower">
          <Segmented
            ariaLabel="Rower mode"
            value={settings.mode}
            disabled={busy}
            onChange={(mode) => onSettingsChange({ ...settings, mode })}
            options={[
              { value: "smartrow", label: "SmartRow" },
              { value: "ftms", label: "FTMS" },
            ]}
          />
        </Row>
        <Row label="Lap ring">
          <Segmented
            ariaLabel="Lap distance"
            value={settings.lapDistanceMeters}
            onChange={(lapDistanceMeters) => onSettingsChange({ ...settings, lapDistanceMeters })}
            options={LAP_DISTANCES.map((d) => ({
              value: d,
              label: d >= 1000 ? `${d / 1000}k` : String(d),
            }))}
          />
        </Row>
        <Row label="Record raw data" hint="JSON download after the session">
          <Toggle
            label="Record raw data"
            checked={settings.recordingEnabled}
            onChange={(recordingEnabled) => onSettingsChange({ ...settings, recordingEnabled })}
          />
        </Row>
        <div className="border-line my-1 border-t" />
        <Row label="Target rate" hint="spm range">
          <Stepper
            label="min spm"
            value={t.spm.min}
            min={SPM_LIMITS.min}
            max={t.spm.max}
            disabled={!t.spm.enabled}
            onChange={(min) => setTargets({ ...t, spm: { ...t.spm, min } })}
          />
          <span className="text-muted">–</span>
          <Stepper
            label="max spm"
            value={t.spm.max}
            min={t.spm.min}
            max={SPM_LIMITS.max}
            disabled={!t.spm.enabled}
            onChange={(max) => setTargets({ ...t, spm: { ...t.spm, max } })}
          />
          <Toggle
            label="Stroke rate target"
            checked={t.spm.enabled}
            onChange={(enabled) => setTargets({ ...t, spm: { ...t.spm, enabled } })}
          />
        </Row>
        <Row label="Target pace" hint="per 500 m">
          <Stepper
            label="pace"
            value={t.pace.seconds}
            min={PACE_LIMITS.min}
            max={PACE_LIMITS.max}
            format={(v) => formatPace(v, 0)}
            disabled={!t.pace.enabled}
            onChange={(seconds) => setTargets({ ...t, pace: { ...t.pace, seconds } })}
          />
          <Toggle
            label="Pace target"
            checked={t.pace.enabled}
            onChange={(enabled) => setTargets({ ...t, pace: { ...t.pace, enabled } })}
          />
        </Row>
      </section>
    </div>
  );
}
