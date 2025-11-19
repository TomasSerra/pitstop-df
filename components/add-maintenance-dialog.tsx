"use client";

import { createClient } from "@/lib/supabase/client";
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
import { useState } from "react";

interface AddMaintenanceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  carId: string;
  currentKm: number;
  onSuccess: () => void;
}

export function AddMaintenanceDialog({
  open,
  onOpenChange,
  carId,
  currentKm,
  onSuccess,
}: AddMaintenanceDialogProps) {
  const [maintenanceType, setMaintenanceType] = useState("");
  const [serviceDate, setServiceDate] = useState("");
  const [kmAtService, setKmAtService] = useState(currentKm.toString());
  const [intervalKm, setIntervalKm] = useState("");
  const [intervalDays, setIntervalDays] = useState("");
  const [notes, setNotes] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    const supabase = createClient();

    try {
      const kmAtServiceNum = parseInt(kmAtService);
      const intervalKmNum = intervalKm ? parseInt(intervalKm) : null;
      const intervalDaysNum = intervalDays ? parseInt(intervalDays) : null;

      let nextServiceKm = null;
      let nextServiceDate = null;

      if (intervalKmNum) {
        nextServiceKm = kmAtServiceNum + intervalKmNum;
      }

      if (intervalDaysNum && serviceDate) {
        const serviceDateObj = new Date(serviceDate);
        serviceDateObj.setDate(serviceDateObj.getDate() + intervalDaysNum);
        nextServiceDate = serviceDateObj.toISOString().split("T")[0];
      }

      const { error } = await supabase.from("maintenance_records").insert({
        car_id: carId,
        maintenance_type: maintenanceType,
        service_date: serviceDate,
        km_at_service: kmAtServiceNum,
        next_service_km: nextServiceKm,
        next_service_date: nextServiceDate,
        interval_km: intervalKmNum,
        interval_days: intervalDaysNum,
        notes: notes || null,
      });

      if (error) throw error;

      // Reset form
      setMaintenanceType("");
      setServiceDate("");
      setKmAtService(currentKm.toString());
      setIntervalKm("");
      setIntervalDays("");
      setNotes("");
      
      onSuccess();
      onOpenChange(false);
    } catch (error) {
      console.error("[v0] Error adding maintenance:", error);
    } finally {
      setIsLoading(false);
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
          <div className="space-y-4">
            <div className="grid gap-2">
              <Label htmlFor="type">Tipo de Mantenimiento</Label>
              <Input
                id="type"
                placeholder="ej: Cambio de Aceite"
                required
                value={maintenanceType}
                onChange={(e) => setMaintenanceType(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="date">Fecha del Servicio</Label>
              <Input
                id="date"
                type="date"
                required
                value={serviceDate}
                onChange={(e) => setServiceDate(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="km">Kilometraje al Servicio</Label>
              <Input
                id="km"
                type="number"
                required
                value={kmAtService}
                onChange={(e) => setKmAtService(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="interval-km">Intervalo (km)</Label>
                <Input
                  id="interval-km"
                  type="number"
                  placeholder="ej: 5000"
                  value={intervalKm}
                  onChange={(e) => setIntervalKm(e.target.value)}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="interval-days">Intervalo (días)</Label>
                <Input
                  id="interval-days"
                  type="number"
                  placeholder="ej: 90"
                  value={intervalDays}
                  onChange={(e) => setIntervalDays(e.target.value)}
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="notes">Notas (opcional)</Label>
              <Textarea
                id="notes"
                placeholder="Detalles adicionales..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter className="mt-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? "Guardando..." : "Guardar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
