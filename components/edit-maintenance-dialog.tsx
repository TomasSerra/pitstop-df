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
  MaintenanceForm,
  MaintenanceFormData,
  recordToFormData,
  parseFormData,
} from "@/components/maintenance-form";

interface EditMaintenanceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  carId: string;
  record: MaintenanceRecord;
  onSuccess?: () => void;
}

export function EditMaintenanceDialog({
  open,
  onOpenChange,
  carId,
  record,
  onSuccess,
}: EditMaintenanceDialogProps) {
  const [formData, setFormData] = useState<MaintenanceFormData>(() =>
    recordToFormData(record)
  );

  const { updateRecordAsync, isUpdatingRecord } = useMaintenanceRecords(carId);

  // Update form when record changes or dialog opens
  useEffect(() => {
    if (open) {
      setFormData(recordToFormData(record));
    }
  }, [open, record]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const parsedData = parseFormData(formData);
      await updateRecordAsync(record.id, parsedData);

      onSuccess?.();
      onOpenChange(false);
    } catch (error) {
      console.error(
        "[edit-maintenance-dialog] Error updating maintenance:",
        error
      );
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Editar Mantenimiento</DialogTitle>
          <DialogDescription>
            Modifica los datos de este mantenimiento
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <MaintenanceForm
            data={formData}
            onChange={setFormData}
            idPrefix="edit"
          />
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
