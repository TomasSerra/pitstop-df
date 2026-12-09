import { differenceInCalendarDays, format, isValid, parseISO } from "date-fns";
import type {
  CarComponent,
  ChangeInterval,
  MaintenanceStatus,
  ServiceRecord,
  UserSettings,
} from "@/lib/types";
import { DEFAULT_USER_SETTINGS } from "@/lib/types";
import { shiftByChangeInterval } from "@/lib/utils/change-interval";

export type ComponentStatus = MaintenanceStatus | "unknown";

export interface ComponentStatusInfo {
  status: ComponentStatus;
  /** km driven since the last change (null when unknown) */
  kmSince: number | null;
  /** days since the last change (null when unknown) */
  daysSince: number | null;
  /** km left until the next change (negative = overdue) */
  kmRemaining: number | null;
  /** days left until the next change (negative = overdue) */
  daysRemaining: number | null;
  /** 0..1 (can exceed 1 when overdue) — how much of the interval has been used */
  progress: number | null;
}

export function toISODate(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

export function todayISO(): string {
  return toISODate(new Date());
}

/** Next due values from a last service + intervals. */
export function computeNextDue(
  lastDate: string | null,
  lastKm: number | null,
  intervalKm: number | null,
  intervalDays: number | null,
  intervalTime?: ChangeInterval | null
): { next_due_km: number | null; next_due_date: string | null } {
  const interval = intervalTime ?? (intervalDays ? { amount: intervalDays, unit: "day" } as const : null);
  const dueDate = lastDate && interval ? shiftByChangeInterval(parseISO(lastDate), interval) : null;

  return {
    next_due_km: lastKm !== null && intervalKm ? lastKm + intervalKm : null,
    next_due_date: dueDate && isValid(dueDate) ? toISODate(dueDate) : null,
  };
}

type DueFields = Pick<CarComponent, "next_due_km" | "next_due_date">;
type ComponentIntervals = Pick<CarComponent, "interval_km" | "interval_days" | "interval_time">;

/** Update only computed reminders affected by the interval changes. */
export function recalculateComponentDue(
  component: DueFields & ComponentIntervals & Pick<CarComponent, "last_service_date" | "last_service_km">,
  changes: Partial<ComponentIntervals>
): Partial<DueFields> {
  const dueFor = ({ interval_km, interval_days, interval_time }: ComponentIntervals) =>
    computeNextDue(component.last_service_date, component.last_service_km, interval_km, interval_days, interval_time);
  const before = dueFor(component);
  const after = dueFor({ ...component, ...changes });
  const due: Partial<DueFields> = {};

  if (before.next_due_km !== after.next_due_km && component.next_due_km === before.next_due_km) {
    due.next_due_km = after.next_due_km;
  }
  if (before.next_due_date !== after.next_due_date && component.next_due_date === before.next_due_date) {
    due.next_due_date = after.next_due_date;
  }
  return due;
}

/** Most recent service: latest date, then highest km as a tie-breaker. */
export function latestService(services: ServiceRecord[]): ServiceRecord | null {
  let latest: ServiceRecord | null = null;
  for (const s of services) {
    if (!latest) {
      latest = s;
      continue;
    }
    if (s.date > latest.date || (s.date === latest.date && (s.km ?? -1) > (latest.km ?? -1))) {
      latest = s;
    }
  }
  return latest;
}

/**
 * Denormalized fields of a component derived from its services and intervals.
 * When there are no services we keep whatever explicit due values the
 * component already had (e.g. a scheduled maintenance from the old app).
 */
export function deriveServiceFields(
  component: Pick<
    CarComponent,
    "interval_km" | "interval_days" | "interval_time" | "next_due_km" | "next_due_date"
  >,
  services: ServiceRecord[]
): Pick<
  CarComponent,
  "last_service_date" | "last_service_km" | "next_due_km" | "next_due_date"
> {
  const last = latestService(services);
  if (!last) {
    return {
      last_service_date: null,
      last_service_km: null,
      next_due_km: component.next_due_km,
      next_due_date: component.next_due_date,
    };
  }
  return {
    last_service_date: last.date,
    last_service_km: last.km,
    ...computeNextDue(last.date, last.km, component.interval_km, component.interval_days, component.interval_time),
  };
}

export function getComponentStatus(
  component: Pick<
    CarComponent,
    | "last_service_date"
    | "last_service_km"
    | "next_due_km"
    | "next_due_date"
    | "interval_km"
    | "interval_days"
    | "interval_time"
  >,
  currentKm: number,
  settings: UserSettings = DEFAULT_USER_SETTINGS,
  today: Date = new Date()
): ComponentStatusInfo {
  const kmSince =
    component.last_service_km !== null ? Math.max(0, currentKm - component.last_service_km) : null;
  const daysSince = component.last_service_date
    ? Math.max(0, differenceInCalendarDays(today, parseISO(component.last_service_date)))
    : null;
  const kmRemaining = component.next_due_km !== null ? component.next_due_km - currentKm : null;
  const daysRemaining = component.next_due_date
    ? differenceInCalendarDays(parseISO(component.next_due_date), today)
    : null;

  let status: ComponentStatus = "unknown";
  if (kmRemaining !== null || daysRemaining !== null) {
    if ((kmRemaining !== null && kmRemaining <= 0) || (daysRemaining !== null && daysRemaining < 0)) {
      status = "overdue";
    } else if (
      (kmRemaining !== null && kmRemaining <= settings.critical_km) ||
      (daysRemaining !== null && daysRemaining <= settings.critical_days)
    ) {
      status = "critical";
    } else {
      status = "ok";
    }
  }

  // Progress through the interval, using whichever dimension is further along.
  const ratios: number[] = [];
  const kmSpan =
    component.next_due_km !== null && component.last_service_km !== null
      ? component.next_due_km - component.last_service_km
      : component.interval_km;
  if (kmSpan && kmSpan > 0 && kmRemaining !== null) {
    ratios.push((kmSpan - kmRemaining) / kmSpan);
  }
  const dueDate = component.next_due_date ? parseISO(component.next_due_date) : null;
  const startDate = component.last_service_date
    ? parseISO(component.last_service_date)
    : dueDate && component.interval_time
      ? shiftByChangeInterval(dueDate, component.interval_time, -1)
      : null;
  const daySpan = dueDate && startDate
    ? differenceInCalendarDays(dueDate, startDate)
    : component.interval_days;
  if (daySpan && daySpan > 0 && daysRemaining !== null) {
    ratios.push((daySpan - daysRemaining) / daySpan);
  }
  const progress = ratios.length ? Math.max(0, Math.max(...ratios)) : null;

  return { status, kmSince, daysSince, kmRemaining, daysRemaining, progress };
}

const STATUS_RANK: Record<ComponentStatus, number> = {
  overdue: 0,
  critical: 1,
  ok: 2,
  unknown: 3,
};

/** Sort comparator: most urgent first. */
export function compareUrgency(a: ComponentStatusInfo, b: ComponentStatusInfo): number {
  if (STATUS_RANK[a.status] !== STATUS_RANK[b.status]) {
    return STATUS_RANK[a.status] - STATUS_RANK[b.status];
  }
  return (b.progress ?? -1) - (a.progress ?? -1);
}

/** Worst status among several components (for section badges). */
export function worstStatus(statuses: ComponentStatus[]): ComponentStatus {
  return statuses.reduce<ComponentStatus>(
    (worst, s) => (STATUS_RANK[s] < STATUS_RANK[worst] ? s : worst),
    "unknown"
  );
}
