"use client";

import { useState } from "react";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import { Pencil, Plus } from "lucide-react";
import { DocumentFormDrawer } from "@/components/garage/document-form-drawer";
import { StatusPill } from "@/components/garage/status";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { documentIconKey, type DocumentType, type DocumentWithStatus } from "@/lib/documents";
import { PartIcon } from "@/lib/part-icons";
import type { Car } from "@/lib/types";
import { formatExpiry } from "@/lib/utils/format";
import { vehicleTypeOf, type VehicleTypeId } from "@/lib/vehicle-types";

const DOCUMENT_CARD = "tile-3d space-y-4 rounded-[24px] p-4";
const DOCUMENT_FIELDS = "grid grid-cols-2 gap-x-3 gap-y-3 border-t border-border/60 pt-3";

function DocumentHeading({ type, vehicleType }: { type: DocumentType; vehicleType: VehicleTypeId }) {
  return (
    <div className="flex items-start gap-4">
      <PartIcon iconKey={documentIconKey(type.id, vehicleType)} size="lg" />
      <div className="min-w-0 flex-1 pt-1">
        <h2 className="text-2xl font-bold leading-tight">{type.label}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{type.hint}</p>
      </div>
    </div>
  );
}

function EmptyDocument({ onAdd, loading = false }: { onAdd?: () => void; loading?: boolean }) {
  return (
    <div className="space-y-3">
      <div className="glass rounded-[20px] p-4 text-center text-sm text-muted-foreground">
        {loading ? (
          <div className="flex h-5 items-center justify-center"><Skeleton className="h-3.5 w-48 max-w-full" /></div>
        ) : <p>Todavía no hay datos cargados.</p>}
      </div>
      <Button type="button" size="lg" className="w-full" onClick={onAdd} disabled={loading}>
        <Plus /> Cargar datos
      </Button>
    </div>
  );
}

export function DocumentDetailSkeleton({ type, vehicleType, knownEmpty }: {
  type: DocumentType;
  vehicleType: VehicleTypeId;
  knownEmpty: boolean;
}) {
  return (
    <div className="space-y-5">
      <DocumentHeading type={type} vehicleType={vehicleType} />
      <p role="status" className="sr-only">Cargando datos del documento…</p>
      {knownEmpty ? <EmptyDocument loading /> : (
        <div aria-hidden="true" className={DOCUMENT_CARD}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-semibold">Vencimiento</p>
              <div className="flex h-7 items-center"><Skeleton className="h-5 w-32" /></div>
              <div className="flex h-5 items-center"><Skeleton className="h-3 w-24" /></div>
            </div>
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>
          <dl className={DOCUMENT_FIELDS}>
            {["Emisión", "Número"].map((label) => (
              <div key={label}>
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="flex h-6 items-center"><Skeleton className="h-3.5 w-24 max-w-full" /></dd>
              </div>
            ))}
          </dl>
          <Button type="button" variant="outline" className="w-full" disabled><Pencil /> Editar datos</Button>
        </div>
      )}
    </div>
  );
}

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
      <DocumentHeading type={type} vehicleType={vehicleTypeOf(car)} />

      {documents.length === 0 ? (
        <EmptyDocument onAdd={() => edit(null)} />
      ) : documents.map((document) => {
        const expiry = formatExpiry(document.statusInfo.daysRemaining);
        return (
          <section key={document.id} aria-label="Datos del documento" className={DOCUMENT_CARD}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-semibold">Vencimiento</h3>
                <p className="text-xl font-bold">{formatDate(document.expiry_date) ?? "Sin vencimiento"}</p>
                {expiry && <p className="text-sm text-muted-foreground">{expiry}</p>}
              </div>
              {document.statusInfo.status !== "unknown" && <StatusPill status={document.statusInfo.status} />}
            </div>
            <dl className={DOCUMENT_FIELDS}>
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
