"use client";

import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerBody,
} from "@/components/ui/drawer";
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
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>Editar Mantenimiento Programado</DrawerTitle>
          <DrawerDescription>
            Modifica los datos del próximo mantenimiento
          </DrawerDescription>
        </DrawerHeader>
        <form onSubmit={handleSubmit}>
          <DrawerBody>
            <ScheduleMaintenanceForm
              data={formData}
              onChange={setFormData}
              idPrefix="edit-schedule"
            />
            {error && (
              <p className="mt-4 text-sm text-destructive">{error}</p>
            )}
          </DrawerBody>
          <DrawerFooter>
            <Button type="submit" className="w-full" disabled={isUpdatingRecord}>
              {isUpdatingRecord ? "Guardando..." : "Guardar Cambios"}
            </Button>
          </DrawerFooter>
        </form>
      </DrawerContent>
    </Drawer>
  );
}
