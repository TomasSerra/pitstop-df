import { addDays, addMonths, addWeeks, addYears } from "date-fns";
import type { ChangeInterval, ChangeIntervalUnit } from "@/lib/types";

export const CHANGE_INTERVAL_LABELS = {
  day: { one: "día", other: "días" },
  week: { one: "semana", other: "semanas" },
  month: { one: "mes", other: "meses" },
  year: { one: "año", other: "años" },
} satisfies Record<ChangeIntervalUnit, { one: string; other: string }>;

const shiftDate = { day: addDays, week: addWeeks, month: addMonths, year: addYears };

export function shiftByChangeInterval(date: Date, interval: ChangeInterval, direction: 1 | -1 = 1): Date {
  return shiftDate[interval.unit](date, direction * interval.amount);
}

export function formatChangeInterval({ amount, unit }: ChangeInterval): string {
  const labels = CHANGE_INTERVAL_LABELS[unit];
  return `${amount} ${amount === 1 ? labels.one : labels.other}`;
}
