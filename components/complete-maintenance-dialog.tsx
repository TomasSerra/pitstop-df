"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useState, useEffect } from "react";
import { useMaintenanceRecords } from "@/lib/hooks/use-maintenance-records";
import { MaintenanceRecord } from "@/lib/types";

interface CompleteMaintenanceFormData {
  service_date: string;
  km_at_service: string;
  notes: string;
}

interface CompleteMaintenanceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  carId: string;
  currentKm: number;
  record: MaintenanceRecord;
  onSuccess?: () => void;
}

/**
 * Dialog to mark a scheduled maintenance as completed.
 * Updates the existing record with service_date, km_at_service,
 * and auto-calculates next_service values based on existing intervals.
 */
export function CompleteMaintenanceDialog({
  open,
  onOpenChange,
  carId,
  currentKm,
  record,
  onSuccess,
}: CompleteMaintenanceDialogProps) {
  const [formData, setFormData] = useState<CompleteMaintenanceFormData>({
    service_date: new Date().toISOString().split("T")[0],
    km_at_service: currentKm.toString(),
    notes: record.notes || "",
  });

  const { updateRecordAsync, isUpdatingRecord } = useMaintenanceRecords(carId);

  // Reset form when dialog opens
  useEffect(() => {
    if (open) {
      setFormData({
        service_date: new Date().toISOString().split("T")[0],
        km_at_service: currentKm.toString(),
        notes: record.notes || "",
      });
    }
  }, [open, currentKm, record.notes]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const kmAtService = parseInt(formData.km_at_service);

      // Calculate next service values using existing intervals from the record
      let nextServiceKm: number | null = null;
      let nextServiceDate: string | null = null;

      if (record.interval_km && kmAtService) {
        nextServiceKm = kmAtService + record.interval_km;
      }

      if (record.interval_days && formData.service_date) {
        const serviceDateObj = new Date(formData.service_date);
        serviceDateObj.setDate(serviceDateObj.getDate() + record.interval_days);
        nextServiceDate = serviceDateObj.toISOString().split("T")[0];
      }

      await updateRecordAsync(record.id, {
        service_date: formData.service_date,
        km_at_service: kmAtService,
        next_service_km: nextServiceKm,
        next_service_date: nextServiceDate,
        notes: formData.notes || null,
      });

      onSuccess?.();
      onOpenChange(false);
    } catch (error) {
      console.error("[complete-maintenance-dialog] Error completing maintenance:", error);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Completar Mantenimiento</DialogTitle>
          <DialogDescription>
            Registra cuándo se realizó &quot;{record.maintenance_type}&quot;
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div className="grid gap-2">
              <Label htmlFor="complete-date">Fecha del Servicio</Label>
              <Input
                id="complete-date"
                type="date"
                required
                value={formData.service_date}
                onChange={(e) =>
                  setFormData({ ...formData, service_date: e.target.value })
                }
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="complete-km">Kilometraje al Servicio</Label>
              <Input
                id="complete-km"
                type="number"
                required
                value={formData.km_at_service}
                onChange={(e) =>
                  setFormData({ ...formData, km_at_service: e.target.value })
                }
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="complete-notes">Notas (opcional)</Label>
              <Textarea
                id="complete-notes"
                placeholder="Detalles adicionales..."
                value={formData.notes}
                onChange={(e) =>
                  setFormData({ ...formData, notes: e.target.value })
                }
              />
            </div>

            {/* Show what will be calculated */}
            {(record.interval_km || record.interval_days) && (
              <div className="rounded-lg bg-muted p-3 text-sm">
                <p className="font-medium mb-1">Próximo servicio calculado:</p>
                <div className="text-muted-foreground space-y-1">
                  {record.interval_km && formData.km_at_service && (
                    <p>
                      A los{" "}
                      {(
                        parseInt(formData.km_at_service) + record.interval_km
                      ).toLocaleString()}{" "}
                      km
                    </p>
                  )}
                  {record.interval_days && formData.service_date && (
                    <p>
                      El{" "}
                      {new Date(
                        new Date(formData.service_date).getTime() +
                          record.interval_days * 24 * 60 * 60 * 1000
                      ).toLocaleDateString("es-ES", {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="mt-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isUpdatingRecord}>
              {isUpdatingRecord ? "Guardando..." : "Completar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
