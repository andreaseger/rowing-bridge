interface ModeSwitchProps {
  mode: "smartrow" | "ftms";
  onModeChange: (mode: "smartrow" | "ftms") => void;
  label?: string;
  className?: string;
}

export function ModeSwitch({
  mode,
  onModeChange,
  label = "Mode",
  className = "",
}: ModeSwitchProps) {
  return (
    <div
      className={`mt-2 flex items-center justify-between gap-2 border-t border-[var(--bg-highlight)] pt-2 ${className}`}
    >
      <div className="text-sm text-[var(--text-primary)]">{label}</div>
      <div className="flex items-center gap-2">
        <button
          className={`rounded border px-3 py-1 ${mode === "smartrow" ? "bg-[var(--text-emphasized)] text-gray-900" : ""}`}
          onClick={() => onModeChange("smartrow")}
        >
          SmartRow
        </button>
        <button
          className={`rounded border px-3 py-1 ${mode === "ftms" ? "bg-[var(--text-emphasized)] text-gray-900" : ""}`}
          onClick={() => onModeChange("ftms")}
        >
          FTMS
        </button>
      </div>
    </div>
  );
}

export default ModeSwitch;
