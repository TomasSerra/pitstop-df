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
import {
  ScheduleMaintenanceForm,
  ScheduleMaintenanceFormData,
  createEmptyScheduleFormData,
  parseScheduleFormData,
  validateScheduleFormData,
} from "@/components/schedule-maintenance-form";

interface ScheduleMaintenanceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  carId: string;
  onSuccess?: () => void;
}

export function ScheduleMaintenanceDialog({
  open,
  onOpenChange,
  carId,
  onSuccess,
}: ScheduleMaintenanceDialogProps) {
  const [formData, setFormData] = useState<ScheduleMaintenanceFormData>(() =>
    createEmptyScheduleFormData()
  );
  const [error, setError] = useState<string | null>(null);

  const { addRecordAsync, isAddingRecord } = useMaintenanceRecords(carId);

  // Reset form when dialog opens
  useEffect(() => {
    if (open) {
      setFormData(createEmptyScheduleFormData());
      setError(null);
    }
  }, [open]);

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
      await addRecordAsync(parsedData);

      onSuccess?.();
      onOpenChange(false);
    } catch (err) {
      console.error(
        "[schedule-maintenance-dialog] Error scheduling maintenance:",
        err
      );
      setError("Error al programar el mantenimiento");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Programar Mantenimiento</DialogTitle>
          <DialogDescription>
            Registra un próximo mantenimiento sin conocer la fecha del último
            servicio
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <ScheduleMaintenanceForm
            data={formData}
            onChange={setFormData}
            idPrefix="schedule"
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
            <Button type="submit" disabled={isAddingRecord}>
              {isAddingRecord ? "Guardando..." : "Programar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
