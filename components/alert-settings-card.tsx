"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Settings } from "lucide-react";

interface AlertSettingsCardProps {
  criticalKm: string;
  criticalDays: string;
  onKmChange: (value: string) => void;
  onDaysChange: (value: string) => void;
  onSave: () => void;
  isSaving: boolean;
  hasChanges: boolean;
}

export function AlertSettingsCard({
  criticalKm,
  criticalDays,
  onKmChange,
  onDaysChange,
  onSave,
  isSaving,
  hasChanges,
}: AlertSettingsCardProps) {
  return (
    <Card className="mt-6">
      <CardHeader>
        <div className="flex items-center gap-2">
          <Settings className="h-5 w-5 text-muted-foreground" />
          <CardTitle className="text-lg">Configuración</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Define los umbrales para alertas de mantenimiento. Los mantenimientos
          dentro de estos valores se mostrarán como próximos.
        </p>
        <div className="grid grid-cols-2 gap-4">
          <div className="grid gap-2">
            <Label htmlFor="critical-km">Kms críticos</Label>
            <Input
              id="critical-km"
              type="number"
              placeholder="5000"
              value={criticalKm}
              onChange={(e) => onKmChange(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Alertar cuando falten estos km
            </p>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="critical-days">Días críticos</Label>
            <Input
              id="critical-days"
              type="number"
              placeholder="60"
              value={criticalDays}
              onChange={(e) => onDaysChange(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Alertar cuando falten estos días
            </p>
          </div>
        </div>
        <Button
          onClick={onSave}
          disabled={!hasChanges || isSaving}
          className="w-full"
        >
          {isSaving ? "Guardando..." : "Guardar Configuración"}
        </Button>
      </CardContent>
    </Card>
  );
}
