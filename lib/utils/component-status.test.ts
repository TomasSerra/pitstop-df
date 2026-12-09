import { describe, expect, it } from "vitest";
import {
  computeNextDue,
  deriveServiceFields,
  getComponentStatus,
  recalculateComponentDue,
  worstStatus,
} from "./component-status";
import type { ServiceRecord } from "@/lib/types";

const today = new Date(2026, 11, 9); // 2026-12-09
const settings = { critical_km: 1000, critical_days: 30 };

const base = {
  last_service_date: "2026-06-09",
  last_service_km: 50000,
  next_due_km: 60000,
  next_due_date: "2027-06-09",
  interval_km: 10000,
  interval_days: 365,
};

const svc = (id: string, date: string, km: number | null): ServiceRecord => ({
  id,
  component_id: "c",
  section: "motor",
  date,
  km,
  brand: null,
  model: null,
  cost: null,
  notes: null,
});

describe("getComponentStatus", () => {
  it("is ok when far from both limits", () => {
    const s = getComponentStatus(base, 55000, settings, today);
    expect(s.status).toBe("ok");
    expect(s.kmSince).toBe(5000);
    expect(s.daysSince).toBe(183);
    expect(s.kmRemaining).toBe(5000);
    expect(s.progress).toBeCloseTo(0.5, 1);
  });

  it("is critical within the km threshold", () => {
    expect(getComponentStatus(base, 59500, settings, today).status).toBe("critical");
  });

  it("is critical within the days threshold", () => {
    const s = getComponentStatus({ ...base, next_due_date: "2026-12-30" }, 51000, settings, today);
    expect(s.status).toBe("critical");
    expect(s.daysRemaining).toBe(21);
  });

  it("is overdue by km or by date", () => {
    expect(getComponentStatus(base, 60000, settings, today).status).toBe("overdue");
    expect(getComponentStatus({ ...base, next_due_date: "2026-12-01" }, 51000, settings, today).status).toBe("overdue");
  });

  it("is unknown without due values", () => {
    const s = getComponentStatus(
      { ...base, next_due_km: null, next_due_date: null, interval_km: null, interval_days: null },
      55000,
      settings,
      today
    );
    expect(s.status).toBe("unknown");
    expect(s.progress).toBeNull();
    expect(s.kmSince).toBe(5000);
  });

  it("uses the calendar interval for progress toward a manual due date", () => {
    const s = getComponentStatus(
      {
        ...base,
        last_service_date: null,
        next_due_km: null,
        next_due_date: "2026-12-31",
        interval_days: null,
        interval_time: { amount: 1, unit: "month" },
      },
      50000,
      settings,
      today
    );
    expect(s.progress).toBeCloseTo(9 / 31);
  });
});

describe("computeNextDue / deriveServiceFields", () => {
  it("adds intervals to the last service", () => {
    expect(computeNextDue("2026-01-31", 1000, 500, 30)).toEqual({
      next_due_km: 1500,
      next_due_date: "2026-03-02",
    });
    expect(computeNextDue(null, null, 500, 30)).toEqual({ next_due_km: null, next_due_date: null });
  });

  it.each([
    ["2026-01-31", 2, "week", "2026-02-14"],
    ["2026-01-31", 1, "month", "2026-02-28"],
    ["2024-02-29", 1, "year", "2025-02-28"],
  ] as const)("from %s, adds %i %s and is due on %s", (date, amount, unit, due) => {
    const fields = deriveServiceFields(
      {
        interval_km: 500,
        interval_days: null,
        interval_time: { amount, unit },
        next_due_km: null,
        next_due_date: null,
      },
      [svc("1", date, 1000)]
    );
    expect(fields.next_due_date).toBe(due);
    expect(fields.next_due_km).toBe(1500);
  });

  it("uses the latest service after adding one", () => {
    const fields = deriveServiceFields(
      { interval_km: 10000, interval_days: null, next_due_km: null, next_due_date: null },
      [svc("1", "2025-01-01", 40000), svc("2", "2026-01-01", 50000), svc("3", "2024-01-01", 30000)]
    );
    expect(fields).toEqual({
      last_service_date: "2026-01-01",
      last_service_km: 50000,
      next_due_km: 60000,
      next_due_date: null,
    });
  });

  it("falls back to the previous service after deleting the latest", () => {
    const fields = deriveServiceFields(
      { interval_km: 10000, interval_days: 365, next_due_km: 60000, next_due_date: "2027-01-01" },
      [svc("1", "2025-01-01", 40000)]
    );
    expect(fields.last_service_km).toBe(40000);
    expect(fields.next_due_km).toBe(50000);
    expect(fields.next_due_date).toBe("2026-01-01");
  });

  it("keeps explicit due values when no history is left", () => {
    const fields = deriveServiceFields(
      { interval_km: 10000, interval_days: null, next_due_km: 70000, next_due_date: "2027-01-01" },
      []
    );
    expect(fields).toEqual({
      last_service_date: null,
      last_service_km: null,
      next_due_km: 70000,
      next_due_date: "2027-01-01",
    });
  });
});

describe("recalculateComponentDue", () => {
  it("keeps migrated reminders during edits without interval changes", () => {
    const component = { ...base, next_due_date: "2027-08-01", next_due_km: 64000 };
    expect(recalculateComponentDue(component, {})).toEqual({});
    expect(recalculateComponentDue(component, { interval_days: 365, interval_km: 10000 })).toEqual({});
  });

  it("recalculates only the affected computed reminder", () => {
    expect(recalculateComponentDue(base, { interval_km: 12000 })).toEqual({ next_due_km: 62000 });
    expect(recalculateComponentDue(base, { interval_days: null })).toEqual({ next_due_date: null });
  });

  it("preserves explicit reminders when an interval changes", () => {
    const component = { ...base, next_due_date: "2027-08-01" };
    expect(recalculateComponentDue(component, { interval_days: 90, interval_km: 12000 })).toEqual({
      next_due_km: 62000,
    });
  });
});

describe("worstStatus", () => {
  it("picks the most urgent", () => {
    expect(worstStatus(["ok", "critical", "unknown"])).toBe("critical");
    expect(worstStatus([])).toBe("unknown");
  });
});
