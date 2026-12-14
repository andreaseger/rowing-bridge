import type { ComponentChildren } from "preact";

type PanelProps = {
  className?: string;
  style?: Record<string, string | number>;
  children?: ComponentChildren;
  testId?: string;
  area?: string;
};

/** Rounded panel that sizes its type to its own box (CSS container) */
export function Panel({ className = "", style, children, testId, area }: PanelProps) {
  return (
    <section
      className={`panel widget ${className}`}
      style={{ ...(area ? { gridArea: area } : {}), ...style }}
      data-testid={testId}
    >
      {children}
    </section>
  );
}

export function Label({
  children,
  className = "",
}: {
  children?: ComponentChildren;
  className?: string;
}) {
  return (
    <span className={`lbl text-[clamp(11px,min(7cqh,4.2cqw),17px)] ${className}`}>{children}</span>
  );
}
