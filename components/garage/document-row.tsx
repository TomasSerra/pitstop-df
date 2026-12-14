import Link from "next/link";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import { ChevronRight } from "lucide-react";
import { StatusPill } from "@/components/garage/status";
import { documentIconKey, documentType, type DocumentWithStatus } from "@/lib/documents";
import { PartIcon } from "@/lib/part-icons";
import { formatExpiry } from "@/lib/utils/format";
import type { VehicleTypeId } from "@/lib/vehicle-types";

const ROW = "tile-3d flex w-full items-center gap-3 rounded-[22px] p-3 pr-4 text-left transition active:scale-[0.98]";

/** A car document with its expiry and status. Renders a link with `href`, a button with `onClick`. */
export function DocumentRow({
  document: d,
  vehicleType,
  onClick,
  href,
}: {
  document: DocumentWithStatus;
  vehicleType: VehicleTypeId;
  onClick?: () => void;
  href?: string;
}) {
  const expiry = d.expiry_date
    ? `${formatExpiry(d.statusInfo.daysRemaining)} · ${format(parseISO(d.expiry_date), "d MMM yyyy", { locale: es })}`
    : "Sin vencimiento";
  const content = (
    <>
      <PartIcon iconKey={documentIconKey(d.type, vehicleType)} size="md" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{documentType(d.type).label}</p>
        <p className="truncate text-sm text-muted-foreground">
          {expiry}
          {d.number && ` · Nº ${d.number}`}
        </p>
      </div>
      {d.statusInfo.status !== "unknown" && <StatusPill status={d.statusInfo.status} />}
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
    </>
  );
  return href ? (
    <Link href={href} className={ROW}>
      {content}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={ROW}>
      {content}
    </button>
  );
}
