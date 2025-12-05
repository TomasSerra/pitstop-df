"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useState } from "react";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import { Pencil, Trash2, Calendar, Gauge, Clock, FileText } from "lucide-react";
import { useMaintenanceRecords } from "@/lib/hooks/use-maintenance-records";
import { MaintenanceRecord } from "@/lib/types";
import { EditMaintenanceDialog } from "@/components/edit-maintenance-dialog";

interface MaintenanceDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  carId: string;
  record: MaintenanceRecord;
  onDeleted?: () => void;
}

export function MaintenanceDetailDialog({
  open,
  onOpenChange,
  carId,
  record,
  onDeleted,
}: MaintenanceDetailDialogProps) {
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [showDeleteAlert, setShowDeleteAlert] = useState(false);

  const { deleteRecord, isDeletingRecord } = useMaintenanceRecords(carId);

  const handleDelete = () => {
    deleteRecord(record.id);
    setShowDeleteAlert(false);
    onOpenChange(false);
    onDeleted?.();
  };

  const formatDate = (dateString: string) => {
    return format(parseISO(dateString), "d 'de' MMMM, yyyy", { locale: es });
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl">
              {record.maintenance_type}
            </DialogTitle>
            <DialogDescription>
              Detalle del mantenimiento registrado
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {/* Service Date */}
            {record.service_date && (
              <div className="flex items-start gap-3">
                <Calendar className="h-5 w-5 text-muted-foreground mt-0.5" />
                <div>
                  <p className="text-sm font-medium">Fecha del servicio</p>
                  <p className="text-sm text-muted-foreground">
                    {formatDate(record.service_date)}
                  </p>
                </div>
              </div>
            )}

            {/* KM at Service */}
            {record.km_at_service !== null && (
              <div className="flex items-start gap-3">
                <Gauge className="h-5 w-5 text-muted-foreground mt-0.5" />
                <div>
                  <p className="text-sm font-medium">Kilometraje al servicio</p>
                  <p className="text-sm text-muted-foreground">
                    {record.km_at_service.toLocaleString()} km
                  </p>
                </div>
              </div>
            )}

            {/* Intervals */}
            {(record.interval_km || record.interval_days) && (
              <div className="flex items-start gap-3">
                <Clock className="h-5 w-5 text-muted-foreground mt-0.5" />
                <div>
                  <p className="text-sm font-medium">Intervalo de servicio</p>
                  <p className="text-sm text-muted-foreground">
                    {record.interval_km &&
                      `Cada ${record.interval_km.toLocaleString()} km`}
                    {record.interval_km && record.interval_days && " · "}
                    {record.interval_days &&
                      `Cada ${record.interval_days} días`}
                  </p>
                </div>
              </div>
            )}

            {/* Next Service */}
            {(record.next_service_km || record.next_service_date) && (
              <div className="rounded-lg bg-muted p-3">
                <p className="text-sm font-medium mb-2">Próximo servicio</p>
                <div className="space-y-1 text-sm text-muted-foreground">
                  {record.next_service_km && (
                    <p>A los {record.next_service_km.toLocaleString()} km</p>
                  )}
                  {record.next_service_date && (
                    <p>El {formatDate(record.next_service_date)}</p>
                  )}
                </div>
              </div>
            )}

            {/* Notes */}
            {record.notes && (
              <div className="flex items-start gap-3">
                <FileText className="h-5 w-5 text-muted-foreground mt-0.5" />
                <div>
                  <p className="text-sm font-medium">Notas</p>
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                    {record.notes}
                  </p>
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="flex-col justify-between sm:justify-between gap-2">
            <Button
              type="button"
              size="default"
              variant={"outline"}
              className="flex-1"
              onClick={() => setShowEditDialog(true)}
            >
              <Pencil className="h-4 w-4 mr-2" />
              Editar
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="default"
              className="flex-1"
              onClick={() => setShowDeleteAlert(true)}
              disabled={isDeletingRecord}
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Eliminar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <EditMaintenanceDialog
        open={showEditDialog}
        onOpenChange={setShowEditDialog}
        carId={carId}
        record={record}
        onSuccess={() => {
          setShowEditDialog(false);
        }}
      />

      {/* Delete Confirmation */}
      <AlertDialog open={showDeleteAlert} onOpenChange={setShowDeleteAlert}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar mantenimiento?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. Se eliminará permanentemente el
              registro de &quot;{record.maintenance_type}&quot;.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
