"use client";

import { useEffect, useState } from "react";
import { Check, Share } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import type { Car } from "@/lib/types";
import { cn } from "@/lib/utils";
import { buildShareText, shareItems, type ShareItem } from "@/lib/vehicle-details";
import { vehicleTypeOf } from "@/lib/vehicle-types";

/** Pick which of the vehicle's data to send (e.g. to a parts store) and share it as text. */
export function ShareVehicleDrawer({
  open,
  onOpenChange,
  car,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  car: Car;
}) {
  const [items, setItems] = useState<ShareItem[]>([]);
  const [canShare, setCanShare] = useState(false);

  useEffect(() => {
    if (!open) return;
    setItems(shareItems(car, vehicleTypeOf(car)));
    setCanShare(typeof navigator.share === "function");
    // Only when it opens, to keep what the user picked.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const text = buildShareText(items.filter((i) => i.selected));
  const toggle = (id: string) =>
    setItems((list) => list.map((i) => (i.id === id ? { ...i, selected: !i.selected } : i)));

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Datos copiados");
      onOpenChange(false);
    } catch {
      toast.error("No se pudo copiar");
    }
  };

  const share = async () => {
    try {
      await navigator.share({ text });
      onOpenChange(false);
    } catch (err) {
      // The user closed the system's share sheet.
      if (err instanceof DOMException && err.name === "AbortError") return;
      toast.error("No se pudo compartir");
    }
  };

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader className="text-left">
          <DrawerTitle className="text-xl font-bold">Compartir ficha</DrawerTitle>
          <DrawerDescription>Elegí qué datos incluir en el mensaje.</DrawerDescription>
        </DrawerHeader>
        <DrawerBody className="space-y-5">
          <div role="group" aria-label="Datos a incluir" className="flex flex-wrap gap-2">
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={item.selected}
                onClick={() => toggle(item.id)}
                className={cn(
                  "inline-flex h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  item.selected
                    ? "border-primary/40 bg-primary/10 text-primary"
                    : "border-input bg-white/70 text-muted-foreground hover:bg-white"
                )}
              >
                {item.selected && <Check aria-hidden="true" strokeWidth={3} className="size-3.5" />}
                {item.label}
              </button>
            ))}
          </div>
          <div className="tile-3d rounded-[24px] p-5">
            <p className="text-xs font-medium text-muted-foreground">Vista previa</p>
            <p className="mt-2 min-h-6 leading-relaxed break-words whitespace-pre-line">
              {text || <span className="text-muted-foreground">Elegí al menos un dato.</span>}
            </p>
          </div>
        </DrawerBody>
        <DrawerFooter>
          {canShare && (
            <Button type="button" size="lg" onClick={share} disabled={!text} className="lg:order-last">
              <Share /> Compartir
            </Button>
          )}
          <Button type="button" size="lg" variant={canShare ? "outline" : "default"} onClick={copy} disabled={!text}>
            Copiar texto
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
