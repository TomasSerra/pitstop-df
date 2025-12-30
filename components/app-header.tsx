"use client";

import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useCar } from "@/lib/hooks/use-car";
import { Car } from "@/lib/types";

export function AppHeader() {
  const { currentCar, cars, setCurrentCar, isLoading } = useCar();

  if (isLoading) {
    return (
      <header className="z-40 liquid-glass pt-[env(safe-area-inset-top)] fixed top-0 left-0 right-0 transform-gpu">
        <div className="mx-auto flex h-16 max-w-lg items-center justify-between px-4">
          <h1 className="text-2xl font-bold text-primary">PitStop</h1>
          <div className="h-9 w-32 animate-pulse rounded-xl bg-muted" />
        </div>
      </header>
    );
  }

  return (
    <header className="z-40 liquid-glass pt-[env(safe-area-inset-top)] fixed top-0 left-0 right-0 transform-gpu">
      <div className="mx-auto flex h-16 max-w-lg items-center justify-between px-4">
        <h1 className="text-2xl font-bold text-primary">PitStop</h1>

        {currentCar && cars.length > 0 ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="gap-2">
                {currentCar.name}
                <ChevronDown className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="rounded-4xl">
              {cars.map((car: Car) => (
                <DropdownMenuItem
                  key={car.id}
                  onClick={() => setCurrentCar(car.id)}
                  className={currentCar.id === car.id ? "bg-accent" : ""}
                >
                  <div className="flex flex-col">
                    <span className="font-medium">{car.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {car.brand} {car.model} {car.year}
                    </span>
                  </div>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <span className="text-sm text-muted-foreground">Sin auto</span>
        )}
      </div>
    </header>
  );
}
