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
import { useState, useEffect } from "react";
import { useMaintenanceRecords } from "@/lib/hooks/use-maintenance-records";
import { MaintenanceRecord } from "@/lib/types";
import {
  ScheduleMaintenanceForm,
  ScheduleMaintenanceFormData,
  recordToScheduleFormData,
  parseScheduleFormData,
  validateScheduleFormData,
} from "@/components/schedule-maintenance-form";

interface EditScheduleMaintenanceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  carId: string;
  record: MaintenanceRecord;
  onSuccess?: () => void;
}

export function EditScheduleMaintenanceDialog({
  open,
  onOpenChange,
  carId,
  record,
  onSuccess,
}: EditScheduleMaintenanceDialogProps) {
  const [formData, setFormData] = useState<ScheduleMaintenanceFormData>(() =>
    recordToScheduleFormData(record)
  );
  const [error, setError] = useState<string | null>(null);

  const { updateRecordAsync, isUpdatingRecord } = useMaintenanceRecords(carId);

  // Update form when record changes or dialog opens
  useEffect(() => {
    if (open) {
      setFormData(recordToScheduleFormData(record));
      setError(null);
    }
  }, [open, record]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const validationError = validateScheduleFormData(formData);
    if (validationError) {
      setError(validationError);
      return;
    }

    try {
      const parsedData = parseScheduleFormData(formData);
      await updateRecordAsync(record.id, parsedData);

      onSuccess?.();
      onOpenChange(false);
    } catch (err) {
      console.error(
        "[edit-schedule-maintenance-dialog] Error updating maintenance:",
        err
      );
      setError("Error al actualizar el mantenimiento");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Editar Mantenimiento Programado</DialogTitle>
          <DialogDescription>
            Modifica los datos del próximo mantenimiento
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <ScheduleMaintenanceForm
            data={formData}
            onChange={setFormData}
            idPrefix="edit-schedule"
          />
          {error && (
            <p className="mt-4 text-sm text-destructive">{error}</p>
          )}
          <DialogFooter className="mt-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isUpdatingRecord}>
              {isUpdatingRecord ? "Guardando..." : "Guardar Cambios"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
