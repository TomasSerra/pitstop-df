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
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>Editar Mantenimiento</DrawerTitle>
          <DrawerDescription>
            Modifica los datos de este mantenimiento
          </DrawerDescription>
        </DrawerHeader>
        <form onSubmit={handleSubmit}>
          <DrawerBody>
            <MaintenanceForm
              data={formData}
              onChange={setFormData}
              idPrefix="edit"
            />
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
