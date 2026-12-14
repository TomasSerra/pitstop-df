"use client";

import { useState } from "react";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import { Pencil, Plus } from "lucide-react";
import { DocumentFormDrawer } from "@/components/garage/document-form-drawer";
import { StatusPill } from "@/components/garage/status";
import { Button } from "@/components/ui/button";
import { documentIconKey, type DocumentType, type DocumentWithStatus } from "@/lib/documents";
import { PartIcon } from "@/lib/part-icons";
import type { Car } from "@/lib/types";
import { formatExpiry } from "@/lib/utils/format";
import { vehicleTypeOf } from "@/lib/vehicle-types";

function formatDate(date: string | null) {
  return date ? format(parseISO(date), "d MMM yyyy", { locale: es }) : null;
}

export function DocumentDetail({
  car,
  type,
  documents,
}: {
  car: Car;
  type: DocumentType;
  documents: DocumentWithStatus[];
}) {
  const [open, setOpen] = useState(false);
  const [editingDocument, setEditingDocument] = useState<DocumentWithStatus | null>(null);
  const edit = (document: DocumentWithStatus | null) => {
    setEditingDocument(document);
    setOpen(true);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-4">
        <PartIcon iconKey={documentIconKey(type.id, vehicleTypeOf(car))} size="lg" />
        <div className="min-w-0 flex-1 pt-1">
          <h2 className="text-2xl font-bold leading-tight">{type.label}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{type.hint}</p>
        </div>
      </div>

      {documents.length === 0 ? (
        <div className="space-y-3">
          <p className="glass rounded-[20px] p-4 text-center text-sm text-muted-foreground">
            Todavía no hay datos cargados.
          </p>
          <Button type="button" size="lg" className="w-full" onClick={() => edit(null)}>
            <Plus /> Cargar datos
          </Button>
        </div>
      ) : documents.map((document) => {
        const expiry = formatExpiry(document.statusInfo.daysRemaining);
        return (
          <section key={document.id} aria-label="Datos del documento" className="tile-3d space-y-4 rounded-[24px] p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-semibold">Vencimiento</h3>
                <p className="text-xl font-bold">{formatDate(document.expiry_date) ?? "Sin vencimiento"}</p>
                {expiry && <p className="text-sm text-muted-foreground">{expiry}</p>}
              </div>
              {document.statusInfo.status !== "unknown" && <StatusPill status={document.statusInfo.status} />}
            </div>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-3 border-t border-border/60 pt-3">
              <div>
                <dt className="text-sm text-muted-foreground">Emisión</dt>
                <dd className="font-medium">{formatDate(document.issue_date) ?? "Sin cargar"}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Número</dt>
                <dd className="break-words font-medium">{document.number ?? "Sin cargar"}</dd>
              </div>
              {document.name !== type.label && (
                <div className="col-span-2">
                  <dt className="text-sm text-muted-foreground">Referencia anterior</dt>
                  <dd className="break-words font-medium">{document.name}</dd>
                </div>
              )}
              {document.notes && (
                <div className="col-span-2">
                  <dt className="text-sm text-muted-foreground">Notas</dt>
                  <dd className="whitespace-pre-wrap break-words font-medium">{document.notes}</dd>
                </div>
              )}
            </dl>
            <Button type="button" variant="outline" className="w-full" onClick={() => edit(document)}>
              <Pencil /> Editar datos
            </Button>
          </section>
        );
      })}

      <DocumentFormDrawer
        open={open}
        onOpenChange={setOpen}
        car={car}
        type={type}
        document={editingDocument}
      />
    </div>
  );
}
