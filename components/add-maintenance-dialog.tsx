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

export interface MaintenancePrefillData {
  maintenance_type: string;
  interval_km: number | null;
  interval_days: number | null;
  parent_id: string;
}

interface AddMaintenanceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  carId: string;
  currentKm: number;
  onSuccess?: () => void;
  prefillData?: MaintenancePrefillData;
}

export function AddMaintenanceDialog({
  open,
  onOpenChange,
  carId,
  currentKm,
  onSuccess,
  prefillData,
}: AddMaintenanceDialogProps) {
  const [formData, setFormData] = useState<MaintenanceFormData>(() =>
    createEmptyFormData(currentKm, prefillData)
  );

  const { addRecordAsync, isAddingRecord } = useMaintenanceRecords(carId);

  // Reset form when dialog opens with current km and prefill data
  useEffect(() => {
    if (open) {
      setFormData(createEmptyFormData(currentKm, prefillData));
    }
  }, [open, currentKm, prefillData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const parsedData = parseFormData(formData);
      await addRecordAsync({
        ...parsedData,
        parent_id: prefillData?.parent_id || null,
      });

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
          <DialogTitle>
            {prefillData ? `Nuevo: ${prefillData.maintenance_type}` : "Agregar Mantenimiento"}
          </DialogTitle>
          <DialogDescription>
            {prefillData
              ? "Registra el nuevo servicio con los mismos intervalos"
              : "Registra un mantenimiento realizado en tu auto"}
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
