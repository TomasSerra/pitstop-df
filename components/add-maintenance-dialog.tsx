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
  MaintenanceForm,
  MaintenanceFormData,
  createEmptyFormData,
  parseFormData,
} from "@/components/maintenance-form";

interface AddMaintenanceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  carId: string;
  currentKm: number;
  onSuccess?: () => void;
}

export function AddMaintenanceDialog({
  open,
  onOpenChange,
  carId,
  currentKm,
  onSuccess,
}: AddMaintenanceDialogProps) {
  const [formData, setFormData] = useState<MaintenanceFormData>(() =>
    createEmptyFormData(currentKm)
  );

  const { addRecordAsync, isAddingRecord } = useMaintenanceRecords(carId);

  // Reset form when dialog opens with current km
  useEffect(() => {
    if (open) {
      setFormData(createEmptyFormData(currentKm));
    }
  }, [open, currentKm]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const parsedData = parseFormData(formData);
      await addRecordAsync(parsedData);

      onSuccess?.();
      onOpenChange(false);
    } catch (error) {
      console.error("[add-maintenance-dialog] Error adding maintenance:", error);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Agregar Mantenimiento</DialogTitle>
          <DialogDescription>
            Registra un mantenimiento realizado en tu auto
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <MaintenanceForm
            data={formData}
            onChange={setFormData}
            idPrefix="add"
          />
          <DialogFooter className="mt-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isAddingRecord}>
              {isAddingRecord ? "Guardando..." : "Guardar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
