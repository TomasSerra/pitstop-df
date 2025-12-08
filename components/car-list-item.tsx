"use client";

import { Button } from "@/components/ui/button";
import { CarIcon, Edit } from "lucide-react";
import { Car } from "@/lib/types";

interface CarListItemProps {
  car: Car;
  isSelected: boolean;
  onEdit: () => void;
  onSelect: () => void;
}

export function CarListItem({
  car,
  isSelected,
  onEdit,
  onSelect,
}: CarListItemProps) {
  return (
    <div
      className={`rounded-lg border p-4 transition-colors ${
        isSelected
          ? "border-primary bg-primary/5"
          : "border-border hover:bg-accent"
      }`}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <CarIcon className="h-5 w-5 text-muted-foreground" />
            <h3 className="font-semibold">{car.name}</h3>
            {isSelected && (
              <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-medium text-primary-foreground">
                Actual
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {car.brand} {car.model} - {car.year}
          </p>
          <p className="mt-1 text-sm font-medium">
            {car.current_km.toLocaleString()} km
          </p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={onEdit}>
            <Edit className="h-4 w-4" />
          </Button>
          {!isSelected && (
            <Button size="sm" onClick={onSelect}>
              Seleccionar
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
