"use client";

import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Plus, X, ClipboardCheck, CalendarClock } from "lucide-react";
import { cn } from "@/lib/utils";

interface FabMenuProps {
  onAddService: () => void;
  onScheduleMaintenance: () => void;
}

export function FabMenu({ onAddService, onScheduleMaintenance }: FabMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close menu when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  const handleAddService = () => {
    setIsOpen(false);
    onAddService();
  };

  const handleScheduleMaintenance = () => {
    setIsOpen(false);
    onScheduleMaintenance();
  };

  return (
    <div ref={menuRef} className="relative">
      {/* Menu options */}
      <div
        className={`absolute bottom-full right-0 mb-2 flex flex-col gap-2 transition-all duration-200 ${
          isOpen
            ? "translate-y-0 opacity-100"
            : "pointer-events-none translate-y-2 opacity-0"
        }`}
      >
        <button
          onClick={handleScheduleMaintenance}
          className="flex items-center gap-3 whitespace-nowrap rounded-lg bg-card px-4 py-3 text-sm font-medium shadow-lg ring-1 ring-border transition-colors hover:bg-accent active:bg-accent/80"
        >
          <CalendarClock className="h-5 w-5 text-primary" />
          <span>Programar próximo</span>
        </button>
        <button
          onClick={handleAddService}
          className="flex items-center gap-3 whitespace-nowrap rounded-lg bg-card px-4 py-3 text-sm font-medium shadow-lg ring-1 ring-border transition-colors hover:bg-accent active:bg-accent/80"
        >
          <ClipboardCheck className="h-5 w-5 text-primary" />
          <span>Registrar servicio</span>
        </button>
      </div>

      {/* FAB button */}
      <Button
        size="sm"
        variant={isOpen ? "outline" : "default"}
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "gap-2 transition-transform duration-200",
          isOpen && "border-primary text-primary"
        )}
      >
        {isOpen ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
        {isOpen ? "Cerrar" : "Agregar"}
      </Button>
    </div>
  );
}
