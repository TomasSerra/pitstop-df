"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { Plus } from "lucide-react";
import { DocumentFormDrawer } from "@/components/garage/document-form-drawer";
import { DocumentRow } from "@/components/garage/document-row";
import { Button } from "@/components/ui/button";
import { documentTypesOf, type DocumentWithStatus } from "@/lib/documents";
import { PartIcon } from "@/lib/part-icons";
import { HOME_SECTIONS } from "@/lib/sections";
import type { Car, CarDocument, DocumentTypeId } from "@/lib/types";
import { vehicleTypeOf } from "@/lib/vehicle-types";

type DrawerState = { open: boolean; document: CarDocument | null; type?: DocumentTypeId };

/** Panel of the "Documentación" home section: the vehicle's paperwork and its expiry dates. */
export function DocumentsPanel({ car, documents }: { car: Car; documents: DocumentWithStatus[] }) {
  const [drawer, setDrawer] = useState<DrawerState>({ open: false, document: null });
  const openNew = (type?: DocumentTypeId) => setDrawer({ open: true, document: null, type });
  const section = HOME_SECTIONS.documentacion;
  const vehicleType = vehicleTypeOf(car);

  // Common paperwork not loaded yet, offered as one-tap shortcuts.
  const missing = documentTypesOf(vehicleType).filter((t) => t.id !== "otro" && !documents.some((d) => d.type === t.id));

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <PartIcon iconKey={section.icon} size="md" />
        <div className="min-w-0">
          <h2 className="text-lg font-bold leading-tight">{section.label}</h2>
          <p className="text-sm text-muted-foreground">{section.description}</p>
        </div>
      </div>
      <Button size="lg" className="w-full" onClick={() => openNew()}>
        <Plus /> Agregar documento
      </Button>

      {documents.length > 0 ? (
        <div className="space-y-2">
          <h3 className="px-1 text-sm font-semibold text-muted-foreground">Tus documentos</h3>
          {documents.map((d, i) => (
            <motion.div key={d.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
              <DocumentRow document={d} vehicleType={vehicleType} onClick={() => setDrawer({ open: true, document: d })} />
            </motion.div>
          ))}
        </div>
      ) : (
        <p className="rounded-[22px] bg-white/50 p-4 text-center text-sm text-muted-foreground">
          Cargá la VTV, el registro, el seguro y demás papeles para que te avisemos antes de que venzan.
        </p>
      )}

      {missing.length > 0 && (
        <div className="space-y-2">
          <h3 className="px-1 text-sm font-semibold text-muted-foreground">Sumar</h3>
          <div className="flex flex-wrap gap-2">
            {missing.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => openNew(t.id)}
                className="tile-3d flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold text-foreground/80 transition-all hover:text-foreground active:scale-95"
              >
                <t.icon className="size-4 text-primary" />
                {t.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <DocumentFormDrawer
        open={drawer.open}
        onOpenChange={(open) => setDrawer((s) => ({ ...s, open }))}
        car={car}
        document={drawer.document}
        defaultType={drawer.type}
      />
    </div>
  );
}
