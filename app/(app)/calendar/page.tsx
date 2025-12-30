"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCar } from "@/lib/hooks/use-car";
import { useMaintenanceRecords } from "@/lib/hooks/use-maintenance-records";
import { useState, useMemo } from "react";
import { MaintenanceRecord } from "@/lib/types";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerBody,
} from "@/components/ui/drawer";
import { MaintenanceDetailDialog } from "@/components/maintenance-detail-dialog";
import { EmptyStateCard } from "@/components/empty-state-card";
import { CalendarDayCell } from "@/components/calendar-day-cell";
import { StatusLegend } from "@/components/status-legend";
import { DateMaintenanceList } from "@/components/date-maintenance-list";
import { MaintenanceSortSelect } from "@/components/maintenance-sort-select";
import { MaintenanceRecordCard } from "@/components/maintenance-record-card";
import {
  sortMaintenanceRecords,
  SortOption,
  SortDirection,
} from "@/lib/utils/maintenance-sort";
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameDay,
  addMonths,
  subMonths,
  isSameMonth,
  parseISO,
} from "date-fns";
import { es } from "date-fns/locale";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/firebase/auth-context";
import { LoadingSkeletonCards } from "@/components/loading-skeleton-cards";

interface DateWithMaintenance {
  date: Date;
  completed: MaintenanceRecord[];
  upcoming: MaintenanceRecord[];
}

export default function CalendarPage() {
  const { loading: authLoading } = useAuth();
  const { currentCar, isLoading: isCarLoading } = useCar();
  const { records: maintenance, isLoading } = useMaintenanceRecords(
    currentCar?.id
  );
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<DateWithMaintenance | null>(
    null
  );
  const [selectedMaintenance, setSelectedMaintenance] =
    useState<MaintenanceRecord | null>(null);
  const [sortBy, setSortBy] = useState<SortOption>("last_date");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
  const router = useRouter();

  const getDaysInMonth = () => {
    const start = startOfMonth(currentMonth);
    const end = endOfMonth(currentMonth);
    return eachDayOfInterval({ start, end });
  };

  const getMaintenanceForDate = (date: Date): DateWithMaintenance => {
    const completed = maintenance.filter((m: MaintenanceRecord) => {
      if (!m.service_date) return false;
      return isSameDay(parseISO(m.service_date), date);
    });

    const upcoming = maintenance.filter((m: MaintenanceRecord) => {
      if (!m.next_service_date) return false;
      return isSameDay(parseISO(m.next_service_date), date);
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
        const nextDate = m.next_service_date
          ? parseISO(m.next_service_date)
          : null;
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

  const sortedRecords = useMemo(() => {
    if (!currentCar || !maintenance) return [];
    return sortMaintenanceRecords(
      maintenance,
      sortBy,
      currentCar.current_km,
      sortDirection
    );
  }, [maintenance, sortBy, sortDirection, currentCar]);

  if (authLoading || isCarLoading) {
    return (
      <div className="p-4">
        <LoadingSkeletonCards count={5} height="h-20" />
      </div>
    );
  }

  if (!currentCar) {
    return (
      <EmptyStateCard
        title="No tienes autos registrados"
        description="Ve a Perfil para agregar tu primer auto"
        action={{
          label: "Agregar auto",
          onClick: () => router.push("/profile"),
        }}
      />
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
              const isCurrentMonthDay = isSameMonth(day, currentMonth);

              return (
                <CalendarDayCell
                  key={day.toISOString()}
                  date={day}
                  status={status}
                  isToday={isToday}
                  isCurrentMonth={isCurrentMonthDay}
                  hasMaintenance={hasMaintenance}
                  onClick={() => {
                    if (hasMaintenance) {
                      setSelectedDate(getMaintenanceForDate(day));
                    }
                  }}
                />
              );
            })}
          </div>

          <StatusLegend />
        </CardContent>
      </Card>

      <div className="mt-8">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Historial</h2>
          <MaintenanceSortSelect
            value={sortBy}
            direction={sortDirection}
            onChange={setSortBy}
            onDirectionChange={setSortDirection}
          />
        </div>
        <div className="space-y-0">
          {sortedRecords.length === 0 ? (
            <p className="text-center text-muted-foreground py-4">
              No hay mantenimientos registrados
            </p>
          ) : (
            sortedRecords.map((record) => (
              <MaintenanceRecordCard
                key={record.id}
                maintenance={record}
                onClick={() => setSelectedMaintenance(record)}
              />
            ))
          )}
        </div>
      </div>

      <Drawer open={!!selectedDate} onOpenChange={() => setSelectedDate(null)}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>
              {selectedDate &&
                format(selectedDate.date, "d 'de' MMMM, yyyy", {
                  locale: es,
                })}
            </DrawerTitle>
            <DrawerDescription>Mantenimientos en esta fecha</DrawerDescription>
          </DrawerHeader>

          {selectedDate && (
            <DrawerBody>
              <DateMaintenanceList
                completed={selectedDate.completed}
                upcoming={selectedDate.upcoming}
                onSelectMaintenance={setSelectedMaintenance}
              />
            </DrawerBody>
          )}
        </DrawerContent>
      </Drawer>

      {selectedMaintenance && currentCar && (
        <MaintenanceDetailDialog
          open={!!selectedMaintenance}
          onOpenChange={(open) => !open && setSelectedMaintenance(null)}
          carId={currentCar.id}
          currentKm={currentCar.current_km}
          record={selectedMaintenance}
          onDeleted={() => setSelectedMaintenance(null)}
        />
      )}
    </div>
  );
}
