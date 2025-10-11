import React, { useState } from "react";

export function Collapsible({
  title,
  defaultOpen = false,
  className = "mt-2 border-t border-[var(--bg-highlight)] pt-4",
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState<boolean>(defaultOpen);
  return (
    <div className={className}>
      <button
        type="button"
        className="flex w-full items-center justify-between gap-2 text-left"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <span className="text-sm font-medium">{title}</span>
        <span className="text-xs opacity-70">{open ? "Hide" : "Show"}</span>
      </button>
      {open ? <div className="mt-2">{children}</div> : null}
    </div>
  );
}

export default Collapsible;
