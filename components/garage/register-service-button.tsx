"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { ServiceFormDrawer } from "@/components/garage/service-form-drawer";
import { useCar } from "@/lib/hooks/use-car";
import { cn } from "@/lib/utils";

/** Navigation action: register a change for any part. */
export function RegisterServiceButton({ variant = "mobile" }: { variant?: "mobile" | "desktop" }) {
  const desktop = variant === "desktop";
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { currentCar } = useCar();

  return (
    <>
      <button
        type="button"
        disabled={!currentCar}
        onClick={() => setOpen(true)}
        aria-label="Registrar mantenimiento"
        className={cn(
          "btn-red flex items-center justify-center transition active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50",
          desktop
            ? "size-11 gap-2 whitespace-nowrap rounded-xl text-sm font-semibold xl:w-auto xl:px-4"
            : "size-12 rounded-full",
        )}
      >
        <Plus aria-hidden="true" className={desktop ? "size-5" : "size-7"} strokeWidth={2.5} />
        {desktop && <span className="hidden xl:inline">Registrar mantenimiento</span>}
      </button>
      {currentCar && (
        <ServiceFormDrawer
          open={open}
          onOpenChange={setOpen}
          car={currentCar}
          pickSection
          onSaved={(id, section) => {
            const params = new URLSearchParams({ c: id });
            if (section) params.set("s", section);
            router.push(`/?${params}`, { scroll: false });
          }}
        />
      )}
    </>
  );
}
