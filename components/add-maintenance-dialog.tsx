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
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>
            {prefillData ? `Nuevo: ${prefillData.maintenance_type}` : "Agregar Mantenimiento"}
          </DrawerTitle>
          <DrawerDescription>
            {prefillData
              ? "Registra el nuevo servicio con los mismos intervalos"
              : "Registra un mantenimiento realizado en tu auto"}
          </DrawerDescription>
        </DrawerHeader>
        <form onSubmit={handleSubmit}>
          <DrawerBody>
            <MaintenanceForm
              data={formData}
              onChange={setFormData}
              idPrefix="add"
            />
          </DrawerBody>
          <DrawerFooter>
            <Button type="submit" className="w-full" disabled={isAddingRecord}>
              {isAddingRecord ? "Guardando..." : "Guardar"}
            </Button>
          </DrawerFooter>
        </form>
      </DrawerContent>
    </Drawer>
  );
}
