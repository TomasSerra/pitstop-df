"use client";

import { Input } from "@/components/ui/input";
import { DateInput } from "@/components/ui/date-input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MaintenanceRecord } from "@/lib/types";

export interface MaintenanceFormData {
  maintenance_type: string;
  service_date: string;
  km_at_service: string;
  interval_km: string;
  interval_days: string;
  notes: string;
}

interface MaintenanceFormProps {
  data: MaintenanceFormData;
  onChange: (data: MaintenanceFormData) => void;
  idPrefix?: string;
}

/**
 * Reusable maintenance form fields
 * Used by both AddMaintenanceDialog and EditMaintenanceDialog
 */
export function MaintenanceForm({ data, onChange, idPrefix = "" }: MaintenanceFormProps) {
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
          onChange={(e) => onChange({ ...data, maintenance_type: e.target.value })}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor={`${prefix}date`}>Fecha del Servicio</Label>
        <DateInput
          id={`${prefix}date`}
          required
          value={data.service_date}
          onChange={(e) => onChange({ ...data, service_date: e.target.value })}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor={`${prefix}km`}>Kilometraje al Servicio</Label>
        <Input
          id={`${prefix}km`}
          type="number"
          required
          value={data.km_at_service}
          onChange={(e) => onChange({ ...data, km_at_service: e.target.value })}
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="grid gap-2">
          <Label htmlFor={`${prefix}interval-km`}>Intervalo (km)</Label>
          <Input
            id={`${prefix}interval-km`}
            type="number"
            placeholder="ej: 5000"
            value={data.interval_km}
            onChange={(e) => onChange({ ...data, interval_km: e.target.value })}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor={`${prefix}interval-days`}>Intervalo (días)</Label>
          <Input
            id={`${prefix}interval-days`}
            type="number"
            placeholder="ej: 90"
            value={data.interval_days}
            onChange={(e) => onChange({ ...data, interval_days: e.target.value })}
          />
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
 * Convert MaintenanceRecord to form data
 */
export function recordToFormData(record: MaintenanceRecord, currentKm?: number): MaintenanceFormData {
  return {
    maintenance_type: record.maintenance_type,
    service_date: record.service_date || "",
    km_at_service: record.km_at_service?.toString() || "",
    interval_km: record.interval_km?.toString() || "",
    interval_days: record.interval_days?.toString() || "",
    notes: record.notes || "",
  };
}

export interface PrefillFormData {
  maintenance_type?: string;
  interval_km?: number | null;
  interval_days?: number | null;
}

/**
 * Create empty form data with current km and optional prefill
 */
export function createEmptyFormData(currentKm: number, prefill?: PrefillFormData): MaintenanceFormData {
  return {
    maintenance_type: prefill?.maintenance_type || "",
    service_date: "",
    km_at_service: currentKm.toString(),
    interval_km: prefill?.interval_km?.toString() || "",
    interval_days: prefill?.interval_days?.toString() || "",
    notes: "",
  };
}

/**
 * Parse form data and calculate next service values
 */
export function parseFormData(data: MaintenanceFormData) {
  const kmAtServiceNum = data.km_at_service ? parseInt(data.km_at_service) : null;
  const intervalKmNum = data.interval_km ? parseInt(data.interval_km) : null;
  const intervalDaysNum = data.interval_days ? parseInt(data.interval_days) : null;

  let nextServiceKm = null;
  let nextServiceDate = null;

  if (intervalKmNum && kmAtServiceNum !== null) {
    nextServiceKm = kmAtServiceNum + intervalKmNum;
  }

  if (intervalDaysNum && data.service_date) {
    const serviceDateObj = new Date(data.service_date);
    serviceDateObj.setDate(serviceDateObj.getDate() + intervalDaysNum);
    nextServiceDate = serviceDateObj.toISOString().split("T")[0];
  }

  return {
    maintenance_type: data.maintenance_type,
    service_date: data.service_date || null,
    km_at_service: kmAtServiceNum,
    next_service_km: nextServiceKm,
    next_service_date: nextServiceDate,
    interval_km: intervalKmNum,
    interval_days: intervalDaysNum,
    notes: data.notes || null,
    parent_id: null,
  };
}
