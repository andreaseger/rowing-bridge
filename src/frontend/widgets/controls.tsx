import type { ComponentChildren } from "preact";

import { MinusIcon, PlusSmallIcon } from "./icons";

type SegmentedProps<T extends string | number> = {
  value: T;
  options: { value: T; label: ComponentChildren }[];
  onChange: (v: T) => void;
  disabled?: boolean;
  ariaLabel: string;
};

export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  disabled,
  ariaLabel,
}: SegmentedProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className="border-line2 bg-bg inline-flex rounded-lg border p-0.5"
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={disabled}
            onClick={() => onChange(o.value)}
            className={`num min-h-[34px] min-w-[44px] rounded-md px-2.5 text-[15px] font-semibold transition-colors ${
              active ? "bg-raised text-ink shadow-[inset_0_0_0_1px_var(--line2)]" : "text-muted"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

type ToggleProps = {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
};

export function Toggle({ checked, onChange, label, disabled }: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-[26px] w-[46px] flex-none rounded-full transition-colors ${checked ? "bg-teal" : "bg-raised shadow-[inset_0_0_0_1px_var(--line2)]"}`}
    >
      <span
        className={`bg-ink absolute top-[3px] h-5 w-5 rounded-full transition-[left] ${checked ? "left-[23px]" : "left-[3px] opacity-70"}`}
      />
    </button>
  );
}

type StepperProps = {
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step?: number;
  format?: (v: number) => string;
  label: string;
  disabled?: boolean;
};

export function Stepper({
  value,
  onChange,
  min,
  max,
  step = 1,
  format,
  label,
  disabled,
}: StepperProps) {
  const btn =
    "inline-flex h-[34px] w-[34px] items-center justify-center rounded-md text-muted active:bg-raised disabled:opacity-40";
  return (
    <div
      className={`border-line2 bg-bg inline-flex items-center rounded-lg border ${disabled ? "opacity-50" : ""}`}
      aria-label={label}
    >
      <button
        type="button"
        className={btn}
        aria-label={`${label} down`}
        disabled={disabled || value - step < min}
        onClick={() => onChange(Math.max(min, value - step))}
      >
        <MinusIcon className="h-4 w-4" />
      </button>
      <span
        className="num text-ink min-w-[3.2ch] text-center text-[19px]"
        data-testid={`stepper-${label}`}
      >
        {format ? format(value) : value}
      </span>
      <button
        type="button"
        className={btn}
        aria-label={`${label} up`}
        disabled={disabled || value + step > max}
        onClick={() => onChange(Math.min(max, value + step))}
      >
        <PlusSmallIcon className="h-4 w-4" />
      </button>
    </div>
  );
}
