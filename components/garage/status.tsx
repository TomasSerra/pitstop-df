import type { ComponentStatus, ComponentStatusInfo } from "@/lib/utils/component-status";
import { cn } from "@/lib/utils";
import { formatAgo, formatKm } from "@/lib/utils/format";

export const STATUS_LABEL: Record<ComponentStatus, string> = {
  ok: "Al día",
  critical: "Próximo",
  overdue: "Vencido",
  unknown: "Sin plan",
};

const STATUS_STYLES: Record<ComponentStatus, { dot: string; pill: string; bar: string }> = {
  ok: { dot: "bg-status-ok", pill: "bg-status-ok/12 text-[oklch(0.45_0.12_155)]", bar: "bg-status-ok" },
  critical: {
    dot: "bg-status-critical",
    pill: "bg-status-critical/15 text-[oklch(0.5_0.13_60)]",
    bar: "bg-status-critical",
  },
  overdue: { dot: "bg-status-overdue", pill: "bg-primary/12 text-primary", bar: "bg-primary" },
  unknown: { dot: "bg-muted-foreground/40", pill: "bg-muted text-muted-foreground", bar: "bg-muted-foreground/40" },
};

export function StatusDot({ status, className }: { status: ComponentStatus; className?: string }) {
  return (
    <span
      aria-label={STATUS_LABEL[status]}
      className={cn("inline-block size-2.5 rounded-full ring-2 ring-white", STATUS_STYLES[status].dot, className)}
    />
  );
}

export function StatusPill({ status, className }: { status: ComponentStatus; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold",
        STATUS_STYLES[status].pill,
        className
      )}
    >
      <span className={cn("size-1.5 rounded-full", STATUS_STYLES[status].dot)} />
      {STATUS_LABEL[status]}
    </span>
  );
}

export function ProgressBar({ info, className }: { info: ComponentStatusInfo; className?: string }) {
  if (info.progress === null) return null;
  const pct = Math.min(100, Math.round(info.progress * 100));
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-muted", className)} aria-hidden>
      <div
        className={cn("h-full rounded-full transition-[width] duration-700", STATUS_STYLES[info.status].bar)}
        style={{ width: `${Math.max(4, pct)}%` }}
      />
    </div>
  );
}

/** "Hace 18.000 km · 6 meses" */
export function formatSince(info: ComponentStatusInfo): string | null {
  const parts: string[] = [];
  if (info.kmSince !== null) parts.push(`Hace ${formatKm(info.kmSince)}`);
  if (info.daysSince !== null) {
    const ago = formatAgo(info.daysSince)!;
    parts.push(parts.length ? ago.replace(/^Hace /, "").replace(/^Hoy$/, "hoy") : ago);
  }
  return parts.length ? parts.join(" · ") : null;
}
