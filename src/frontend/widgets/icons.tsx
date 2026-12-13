type IconProps = { className?: string; color?: string };

const stroke = (color?: string) => ({
  fill: "none",
  stroke: color ?? "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
});

export function BluetoothIcon({ className, color }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...stroke(color)} strokeWidth={2.6}>
      <path d="M6.5 7l11 10-5.5 5V2l5.5 5-11 10" />
    </svg>
  );
}

export function DownloadIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...stroke()}>
      <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
    </svg>
  );
}

export function PlusIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...stroke()}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function CheckIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...stroke()} strokeWidth={3}>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

export function PlayIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor">
      <path d="M7 4.5v15l13-7.5z" />
    </svg>
  );
}

export function MinusIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...stroke()} strokeWidth={2.6}>
      <path d="M6 12h12" />
    </svg>
  );
}

export function PlusSmallIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...stroke()} strokeWidth={2.6}>
      <path d="M12 6v12M6 12h12" />
    </svg>
  );
}

export function SpinnerIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={`spin ${className ?? ""}`} {...stroke()} strokeWidth={3}>
      <path d="M12 3a9 9 0 1 1-9 9" />
    </svg>
  );
}

export function GearIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...stroke()}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </svg>
  );
}

export function SunIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...stroke()}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
    </svg>
  );
}

export function MoonIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...stroke()}>
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z" />
    </svg>
  );
}

/** ANT+ logo mark */
export function AntIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 576 576" className={className} fill="currentColor" aria-hidden="true">
      <path d="M448.473 97.013v50.438h-50.47v36.377h50.47v50.455h36.396v-50.455h50.464v-36.377H484.87V97.013h-36.396M310.499 136.659c0-32.424-26.22-58.732-58.758-58.732-32.37 0-58.686 26.308-58.686 58.732 0 32.405 26.316 58.721 58.686 58.721 2.371 0 4.611-.123 6.982-.41l27.138 70.943c-23.665 12.582-42.86 32.624-54.137 57.087l-73.604-26.937c0-32.424-26.334-58.732-58.713-58.732-32.415 0-58.74 26.308-58.74 58.732 0 32.449 26.325 58.713 58.74 58.713 20.91 0 39.29-10.875 49.702-27.428l73.447 23.901a123.65 123.65 0 0 0-2.257 23.588c0 68.075 55.161 123.236 123.192 123.236 68.074 0 123.174-55.161 123.174-123.236 0-68.032-55.1-123.158-123.174-123.158a124.377 124.377 0 0 0-29.816 3.613l-27.296-71.153c14.584-10.683 24.12-27.962 24.12-47.48" />
    </svg>
  );
}

export function CloseIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...stroke()} strokeWidth={2.4}>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

export function ExpandIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...stroke()}>
      <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
    </svg>
  );
}

export function CollapseIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...stroke()}>
      <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
    </svg>
  );
}
