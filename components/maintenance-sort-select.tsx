"use client";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ChevronDown, ArrowUp, ArrowDown } from "lucide-react";
import {
  SortOption,
  SortDirection,
  SORT_OPTIONS,
  supportsDirection,
} from "@/lib/utils/maintenance-sort";

interface MaintenanceSortSelectProps {
  value: SortOption;
  direction: SortDirection;
  onChange: (value: SortOption) => void;
  onDirectionChange: (direction: SortDirection) => void;
}

export function MaintenanceSortSelect({
  value,
  direction,
  onChange,
  onDirectionChange,
}: MaintenanceSortSelectProps) {
  const currentLabel =
    SORT_OPTIONS.find((opt) => opt.value === value)?.label ?? "Ordenar";

  const showDirectionToggle = supportsDirection(value);

  const toggleDirection = () => {
    onDirectionChange(direction === "asc" ? "desc" : "asc");
  };

  return (
    <div className="flex items-center gap-1">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" className="gap-1">
            {currentLabel}
            <ChevronDown className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          {SORT_OPTIONS.map((option) => (
            <DropdownMenuItem
              key={option.value}
              onClick={() => onChange(option.value)}
              className={value === option.value ? "bg-accent" : ""}
            >
              {option.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      {showDirectionToggle && (
        <Button
          variant="outline"
          size="sm"
          onClick={toggleDirection}
          className="px-2"
        >
          {direction === "asc" ? (
            <ArrowUp className="h-4 w-4" />
          ) : (
            <ArrowDown className="h-4 w-4" />
          )}
        </Button>
      )}
    </div>
  );
}
