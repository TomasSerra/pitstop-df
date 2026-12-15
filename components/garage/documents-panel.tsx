import { ChevronRight } from "lucide-react";
import { StatusPill } from "@/components/garage/status";
import { Skeleton } from "@/components/ui/skeleton";
import { documentIconKey, documentTypesOf, type DocumentWithStatus } from "@/lib/documents";
import { PartIcon } from "@/lib/part-icons";
import { HOME_SECTIONS } from "@/lib/sections";
import type { DocumentTypeId } from "@/lib/types";
import type { VehicleTypeId } from "@/lib/vehicle-types";

export function DocumentsPanel({
  vehicleType,
  documents,
  onSelect,
  loading = false,
}: {
  vehicleType: VehicleTypeId;
  documents: DocumentWithStatus[];
  onSelect: (type: DocumentTypeId) => void;
  loading?: boolean;
}) {
  const section = HOME_SECTIONS.documentacion;
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <PartIcon iconKey={section.icon} size="md" />
        <div className="min-w-0">
          <h2 className="text-lg font-bold leading-tight">{section.label}</h2>
          <p className="text-sm text-muted-foreground">{section.description}</p>
        </div>
      </div>

      {loading && <p role="status" className="sr-only">Cargando documentación…</p>}
      <ul aria-busy={loading} className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
        {documentTypesOf(vehicleType).map((type) => {
          const document = documents.find((d) => d.type === type.id);
          return (
            <li key={type.id} className="min-w-0">
              <button
                type="button"
                onClick={() => onSelect(type.id)}
                className="tile-3d flex h-full w-full items-center gap-3 rounded-[22px] p-3 pr-4 text-left transition active:scale-[0.98]"
              >
                <PartIcon iconKey={documentIconKey(type.id, vehicleType)} size="md" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold leading-tight">{type.label}</p>
                  {loading ? (
                    <span className="flex h-5 items-center"><Skeleton className="h-3 w-24 max-w-full" /></span>
                  ) : (
                    <p className="text-sm text-muted-foreground">{document ? type.hint : "Sin cargar"}</p>
                  )}
                </div>
                {loading ? <Skeleton className="h-5 w-14 shrink-0 rounded-full" /> : document && document.statusInfo.status !== "unknown" && (
                  <StatusPill status={document.statusInfo.status} />
                )}
                <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
