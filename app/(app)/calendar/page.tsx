"use client";

import { createClient } from "@/lib/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useCar } from "@/lib/hooks/use-car";
import { useEffect, useState } from "react";
import { MaintenanceRecord } from "@/lib/types";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, addMonths, subMonths, isSameMonth } from "date-fns";
import { es } from "date-fns/locale";

interface DateWithMaintenance {
  date: Date;
  completed: MaintenanceRecord[];
  upcoming: MaintenanceRecord[];
}

export default function CalendarPage() {
  const { currentCar } = useCar();
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [maintenance, setMaintenance] = useState<MaintenanceRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState<DateWithMaintenance | null>(null);

  useEffect(() => {
    if (currentCar) {
      loadMaintenance();
    }
  }, [currentCar]);

  const loadMaintenance = async () => {
    if (!currentCar) return;

    const supabase = createClient();
    setIsLoading(true);

    try {
      const { data, error } = await supabase
        .from("maintenance_records")
        .select("*")
        .eq("car_id", currentCar.id);

      if (error) throw error;
      setMaintenance(data || []);
    } catch (error) {
      console.error("[v0] Error loading maintenance:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const getDaysInMonth = () => {
    const start = startOfMonth(currentMonth);
    const end = endOfMonth(currentMonth);
    return eachDayOfInterval({ start, end });
  };

  const getMaintenanceForDate = (date: Date): DateWithMaintenance => {
    const completed = maintenance.filter((m) =>
      isSameDay(new Date(m.service_date), date)
    );

    const upcoming = maintenance.filter((m) => {
      if (!m.next_service_date) return false;
      return isSameDay(new Date(m.next_service_date), date);
    });

    return { date, completed, upcoming };
  };

  const hasMaintenanceOnDate = (date: Date) => {
    const data = getMaintenanceForDate(date);
    return data.completed.length > 0 || data.upcoming.length > 0;
  };

  const getDateStatus = (date: Date) => {
    const data = getMaintenanceForDate(date);
    
    if (data.upcoming.length > 0) {
      const today = new Date();
      const hasOverdue = data.upcoming.some((m) => {
        const nextDate = m.next_service_date ? new Date(m.next_service_date) : null;
        return nextDate && nextDate < today;
      });
      
      if (hasOverdue) return "overdue";
      return "upcoming";
    }
    
    if (data.completed.length > 0) {
      return "completed";
    }
    
    return null;
  };

  const days = getDaysInMonth();
  const firstDayOfWeek = startOfMonth(currentMonth).getDay();
  const emptyDays = Array.from({ length: firstDayOfWeek }, (_, i) => i);

  if (!currentCar) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center p-4">
        <div className="text-center">
          <p className="text-muted-foreground">No tienes autos registrados</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl font-semibold capitalize">
          {format(currentMonth, "MMMM yyyy", { locale: es })}
        </h2>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCurrentMonth(new Date())}
          >
            Hoy
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="mb-2 grid grid-cols-7 gap-1">
            {["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"].map((day) => (
              <div
                key={day}
                className="py-2 text-center text-xs font-medium text-muted-foreground"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {emptyDays.map((i) => (
              <div key={`empty-${i}`} className="aspect-square" />
            ))}

            {days.map((day) => {
              const hasMaintenance = hasMaintenanceOnDate(day);
              const status = getDateStatus(day);
              const isToday = isSameDay(day, new Date());
              const isCurrentMonth = isSameMonth(day, currentMonth);

              return (
                <button
                  key={day.toISOString()}
                  onClick={() => {
                    if (hasMaintenance) {
                      setSelectedDate(getMaintenanceForDate(day));
                    }
                  }}
                  className={`
                    relative aspect-square rounded-lg p-1 text-sm transition-colors
                    ${!isCurrentMonth ? "text-muted-foreground/50" : ""}
                    ${isToday ? "ring-2 ring-primary" : ""}
                    ${hasMaintenance ? "cursor-pointer hover:bg-accent" : ""}
                  `}
                >
                  <span className="block">{format(day, "d")}</span>
                  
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
            })}
          </div>

          <div className="mt-4 flex gap-4 border-t border-border pt-4 text-xs">
            <div className="flex items-center gap-1.5">
              <div className="h-2 w-2 rounded-full bg-green-500" />
              <span className="text-muted-foreground">Completado</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="h-2 w-2 rounded-full bg-blue-500" />
              <span className="text-muted-foreground">Próximo</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="h-2 w-2 rounded-full bg-destructive" />
              <span className="text-muted-foreground">Vencido</span>
            </div>
          </div>
        </CardContent>
      </Card>

      <Dialog open={!!selectedDate} onOpenChange={() => setSelectedDate(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {selectedDate &&
                format(selectedDate.date, "d 'de' MMMM, yyyy", {
                  locale: es,
                })}
            </DialogTitle>
            <DialogDescription>
              Mantenimientos en esta fecha
            </DialogDescription>
          </DialogHeader>

          {selectedDate && (
            <div className="space-y-4">
              {selectedDate.completed.length > 0 && (
                <div>
                  <h3 className="mb-2 text-sm font-semibold text-green-600">
                    Completados
                  </h3>
                  <div className="space-y-2">
                    {selectedDate.completed.map((m) => (
                      <div
                        key={m.id}
                        className="rounded-lg border border-border p-3"
                      >
                        <p className="font-medium">{m.maintenance_type}</p>
                        <p className="text-sm text-muted-foreground">
                          {m.km_at_service.toLocaleString()} km
                        </p>
                        {m.notes && (
                          <p className="mt-1 text-sm text-muted-foreground">
                            {m.notes}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedDate.upcoming.length > 0 && (
                <div>
                  <h3 className="mb-2 text-sm font-semibold text-blue-600">
                    Próximos
                  </h3>
                  <div className="space-y-2">
                    {selectedDate.upcoming.map((m) => {
                      const isOverdue =
                        m.next_service_date &&
                        new Date(m.next_service_date) < new Date();

                      return (
                        <div
                          key={m.id}
                          className={`rounded-lg border p-3 ${
                            isOverdue
                              ? "border-destructive bg-destructive/5"
                              : "border-border"
                          }`}
                        >
                          <p className="font-medium">{m.maintenance_type}</p>
                          {m.next_service_km && (
                            <p className="text-sm text-muted-foreground">
                              {m.next_service_km.toLocaleString()} km
                            </p>
                          )}
                          {isOverdue && (
                            <p className="mt-1 text-sm font-medium text-destructive">
                              Vencido
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
