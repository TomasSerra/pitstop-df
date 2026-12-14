"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const FEEDBACK_MS = 1500;

/**
 * Copies `value` and confirms in place: the icon turns into a check for a moment.
 * `label` names what is copied ("número de chasis"), for screen readers.
 */
export function CopyButton({
  value,
  label,
  variant = "icon",
  className,
}: {
  value: string;
  label: string;
  /** "pill" also shows the "Copiar" text. */
  variant?: "icon" | "pill";
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      timer.current = setTimeout(() => setCopied(false), FEEDBACK_MS);
    } catch {
      setCopied(false);
      toast.error("No se pudo copiar");
    }
  };

  const iconClass =
    "col-start-1 row-start-1 size-4 transition-[opacity,scale] duration-200 ease-out motion-reduce:transition-opacity";

  return (
    <>
      <button
        type="button"
        onClick={copy}
        aria-label={`Copiar ${label}`}
        className={cn(
          "inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-full bg-primary/10 text-sm font-semibold text-primary transition-colors hover:bg-primary/15 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
          variant === "pill" && "px-4",
          copied && "bg-status-ok/15 text-[oklch(0.45_0.12_155)] hover:bg-status-ok/15",
          className
        )}
      >
        <span aria-hidden="true" className="grid">
          <Copy className={cn(iconClass, copied && "scale-50 opacity-0")} />
          <Check strokeWidth={3} className={cn(iconClass, !copied && "scale-50 opacity-0")} />
        </span>
        {variant === "pill" && (
          // Both texts share the cell so the button keeps its width.
          <span className="grid">
            <span className={cn("col-start-1 row-start-1", copied && "invisible")}>Copiar</span>
            <span aria-hidden="true" className={cn("col-start-1 row-start-1", !copied && "invisible")}>
              Copiado
            </span>
          </span>
        )}
      </button>
      {/* Outside the button: live regions inside one are not announced reliably. */}
      <span role="status" className="sr-only">
        {copied ? "Copiado" : ""}
      </span>
    </>
  );
}
