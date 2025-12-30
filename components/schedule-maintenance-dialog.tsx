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
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>Programar Mantenimiento</DrawerTitle>
          <DrawerDescription>
            Registra un próximo mantenimiento sin conocer la fecha del último
            servicio
          </DrawerDescription>
        </DrawerHeader>
        <form onSubmit={handleSubmit}>
          <DrawerBody>
            <ScheduleMaintenanceForm
              data={formData}
              onChange={setFormData}
              idPrefix="schedule"
            />
            {error && (
              <p className="mt-4 text-sm text-destructive">{error}</p>
            )}
          </DrawerBody>
          <DrawerFooter>
            <Button type="submit" className="w-full" disabled={isAddingRecord}>
              {isAddingRecord ? "Guardando..." : "Programar"}
            </Button>
          </DrawerFooter>
        </form>
      </DrawerContent>
    </Drawer>
  );
}
