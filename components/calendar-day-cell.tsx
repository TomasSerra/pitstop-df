"use client";

import { format } from "date-fns";

type DateStatus = "completed" | "upcoming" | "overdue" | null;

interface CalendarDayCellProps {
  date: Date;
  status: DateStatus;
  isToday: boolean;
  isCurrentMonth: boolean;
  hasMaintenance: boolean;
  onClick: () => void;
}

export function CalendarDayCell({
  date,
  status,
  isToday,
  isCurrentMonth,
  hasMaintenance,
  onClick,
}: CalendarDayCellProps) {
  return (
    <button
      onClick={onClick}
      className={`
        relative aspect-square rounded-lg p-1 text-sm transition-colors
        ${!isCurrentMonth ? "text-muted-foreground/50" : ""}
        ${isToday ? "ring-2 ring-primary" : ""}
        ${hasMaintenance ? "cursor-pointer hover:bg-accent active:bg-accent/80" : ""}
      `}
    >
      <span className="block">{format(date, "d")}</span>

      {hasMaintenance && (
        <div className="absolute bottom-1 left-1/2 flex -translate-x-1/2 gap-0.5">
          {status === "completed" && (
            <div className="h-1.5 w-1.5 rounded-full bg-green-500" />
          )}
          {status === "upcoming" && (
            <div className="h-1.5 w-1.5 rounded-full bg-blue-500" />
          )}
          {status === "overdue" && (
            <div className="h-1.5 w-1.5 rounded-full bg-destructive" />
          )}
        </div>
      )}
    </button>
  );
}
