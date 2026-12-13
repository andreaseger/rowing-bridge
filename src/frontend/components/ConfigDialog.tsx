import type { ComponentChildren } from "preact";
import { useEffect, useRef } from "react";

import { CloseIcon } from "../widgets/icons";

interface ConfigDialogProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children?: ComponentChildren;
}

/** Modal dialog: closes on Escape and on a click outside */
export default function ConfigDialog({ isOpen, onClose, title, children }: ConfigDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const onDown = (event: MouseEvent) => {
      if (dialogRef.current && !dialogRef.current.contains(event.target as Node)) onClose();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-3">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal
        aria-label={title}
        className="panel relative max-h-[calc(100dvh-24px)] w-full max-w-lg overflow-auto p-4"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="icon-btn absolute top-3 right-3"
        >
          <CloseIcon />
        </button>
        {title && <h2 className="kicker mb-3 text-[14px]">{title}</h2>}
        {children}
      </div>
    </div>
  );
}
