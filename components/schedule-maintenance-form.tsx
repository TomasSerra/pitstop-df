"use client";

import { Input } from "@/components/ui/input";
import { DateInput } from "@/components/ui/date-input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MaintenanceRecord } from "@/lib/types";

export interface ScheduleMaintenanceFormData {
  maintenance_type: string;
  next_service_km: string;
  next_service_date: string;
  interval_km: string;
  interval_days: string;
  notes: string;
}

interface ScheduleMaintenanceFormProps {
  data: ScheduleMaintenanceFormData;
  onChange: (data: ScheduleMaintenanceFormData) => void;
  idPrefix?: string;
}

/**
 * Form for scheduling upcoming maintenance without knowing last service date
 */
export function ScheduleMaintenanceForm({
  data,
  onChange,
  idPrefix = "",
}: ScheduleMaintenanceFormProps) {
  const prefix = idPrefix ? `${idPrefix}-` : "";

  return (
    <div className="space-y-4">
      <div className="grid gap-2">
        <Label htmlFor={`${prefix}type`}>Tipo de Mantenimiento</Label>
        <Input
          id={`${prefix}type`}
          placeholder="ej: Cambio de Aceite"
          required
          value={data.maintenance_type}
          onChange={(e) =>
            onChange({ ...data, maintenance_type: e.target.value })
          }
        />
      </div>

      <div className="space-y-2">
        <Label className="text-muted-foreground">Próximo Servicio</Label>
        <div className="grid grid-cols-2 gap-4">
          <div className="grid gap-2">
            <Label htmlFor={`${prefix}next-km`}>Kilometraje</Label>
            <Input
              id={`${prefix}next-km`}
              type="number"
              placeholder="ej: 50000"
              value={data.next_service_km}
              onChange={(e) =>
                onChange({ ...data, next_service_km: e.target.value })
              }
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor={`${prefix}next-date`}>Fecha</Label>
            <DateInput
              id={`${prefix}next-date`}
              value={data.next_service_date}
              onChange={(e) =>
                onChange({ ...data, next_service_date: e.target.value })
              }
            />
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          Ingresa al menos uno: kilometraje o fecha
        </p>
      </div>

      <div className="space-y-2">
        <Label className="text-muted-foreground">Intervalo (opcional)</Label>
        <div className="grid grid-cols-2 gap-4">
          <div className="grid gap-2">
            <Label htmlFor={`${prefix}interval-km`}>Cada (km)</Label>
            <Input
              id={`${prefix}interval-km`}
              type="number"
              placeholder="ej: 5000"
              value={data.interval_km}
              onChange={(e) =>
                onChange({ ...data, interval_km: e.target.value })
              }
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor={`${prefix}interval-days`}>Cada (días)</Label>
            <Input
              id={`${prefix}interval-days`}
              type="number"
              placeholder="ej: 90"
              value={data.interval_days}
              onChange={(e) =>
                onChange({ ...data, interval_days: e.target.value })
              }
            />
          </div>
        </div>
      </div>

      <div className="grid gap-2">
        <Label htmlFor={`${prefix}notes`}>Notas (opcional)</Label>
        <Textarea
          id={`${prefix}notes`}
          placeholder="Detalles adicionales..."
          value={data.notes}
          onChange={(e) => onChange({ ...data, notes: e.target.value })}
        />
      </div>
    </div>
  );
}

/**
 * Create empty form data for scheduling
 */
export function createEmptyScheduleFormData(): ScheduleMaintenanceFormData {
  return {
    maintenance_type: "",
    next_service_km: "",
    next_service_date: "",
    interval_km: "",
    interval_days: "",
    notes: "",
  };
}

/**
 * Convert MaintenanceRecord to schedule form data (for editing scheduled maintenance)
 */
export function recordToScheduleFormData(record: MaintenanceRecord): ScheduleMaintenanceFormData {
  return {
    maintenance_type: record.maintenance_type,
    next_service_km: record.next_service_km?.toString() || "",
    next_service_date: record.next_service_date || "",
    interval_km: record.interval_km?.toString() || "",
    interval_days: record.interval_days?.toString() || "",
    notes: record.notes || "",
  };
}

/**
 * Parse schedule form data to record format
 */
export function parseScheduleFormData(data: ScheduleMaintenanceFormData) {
  const nextServiceKm = data.next_service_km
    ? parseInt(data.next_service_km)
    : null;
  const nextServiceDate = data.next_service_date || null;
  const intervalKmNum = data.interval_km ? parseInt(data.interval_km) : null;
  const intervalDaysNum = data.interval_days
    ? parseInt(data.interval_days)
    : null;

  return {
    maintenance_type: data.maintenance_type,
    service_date: null,
    km_at_service: null,
    next_service_km: nextServiceKm,
    next_service_date: nextServiceDate,
    interval_km: intervalKmNum,
    interval_days: intervalDaysNum,
    notes: data.notes || null,
    parent_id: null,
  };
}

/**
 * Validate schedule form data
 */
export function validateScheduleFormData(
  data: ScheduleMaintenanceFormData
): string | null {
  if (!data.maintenance_type.trim()) {
    return "El tipo de mantenimiento es requerido";
  }
  if (!data.next_service_km && !data.next_service_date) {
    return "Ingresa al menos el kilometraje o la fecha del próximo servicio";
  }
  return null;
}
