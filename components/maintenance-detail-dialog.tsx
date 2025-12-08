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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useState } from "react";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import { Pencil, Trash2, Calendar, Gauge, Clock, FileText, CheckCircle, Plus, MoreVertical, X } from "lucide-react";
import { useMaintenanceRecords } from "@/lib/hooks/use-maintenance-records";
import { MaintenanceRecord } from "@/lib/types";
import { EditMaintenanceDialog } from "@/components/edit-maintenance-dialog";
import { EditScheduleMaintenanceDialog } from "@/components/edit-schedule-maintenance-dialog";
import { CompleteMaintenanceDialog } from "@/components/complete-maintenance-dialog";
import { AddMaintenanceDialog } from "@/components/add-maintenance-dialog";

interface MaintenanceDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  carId: string;
  currentKm: number;
  record: MaintenanceRecord;
  onDeleted?: () => void;
}

export function MaintenanceDetailDialog({
  open,
  onOpenChange,
  carId,
  currentKm,
  record,
  onDeleted,
}: MaintenanceDetailDialogProps) {
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [showDeleteAlert, setShowDeleteAlert] = useState(false);
  const [showCompleteDialog, setShowCompleteDialog] = useState(false);
  const [showCreateNewDialog, setShowCreateNewDialog] = useState(false);

  const { deleteRecord, isDeletingRecord } = useMaintenanceRecords(carId);

  // Determine if this is a scheduled maintenance (no service_date means it was scheduled, not recorded)
  const isScheduledMaintenance = record.service_date === null;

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
        <DialogContent className="max-w-md [&>button]:hidden">
          {/* Custom header with X on left, menu on right */}
          <div className="flex items-center justify-between">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => onOpenChange(false)}
            >
              <X className="h-4 w-4" />
              <span className="sr-only">Cerrar</span>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8">
                  <MoreVertical className="h-4 w-4" />
                  <span className="sr-only">Más opciones</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setShowEditDialog(true)}>
                  <Pencil className="h-4 w-4 mr-2" />
                  Editar
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onClick={() => setShowDeleteAlert(true)}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Eliminar
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <DialogHeader className="text-left">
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

          <DialogFooter>
            {isScheduledMaintenance ? (
              <Button
                type="button"
                size="default"
                className="w-full"
                onClick={() => setShowCompleteDialog(true)}
              >
                <CheckCircle className="h-4 w-4 mr-2" />
                Completado
              </Button>
            ) : (
              <Button
                type="button"
                size="default"
                className="w-full"
                onClick={() => setShowCreateNewDialog(true)}
              >
                <Plus className="h-4 w-4 mr-2" />
                Crear nuevo
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog - use appropriate dialog based on record type */}
      {isScheduledMaintenance ? (
        <EditScheduleMaintenanceDialog
          open={showEditDialog}
          onOpenChange={setShowEditDialog}
          carId={carId}
          record={record}
          onSuccess={() => {
            setShowEditDialog(false);
          }}
        />
      ) : (
        <EditMaintenanceDialog
          open={showEditDialog}
          onOpenChange={setShowEditDialog}
          carId={carId}
          record={record}
          onSuccess={() => {
            setShowEditDialog(false);
          }}
        />
      )}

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

      {/* Complete Maintenance Dialog - for scheduled -> completed */}
      <CompleteMaintenanceDialog
        open={showCompleteDialog}
        onOpenChange={setShowCompleteDialog}
        carId={carId}
        currentKm={currentKm}
        record={record}
        onSuccess={() => {
          setShowCompleteDialog(false);
          onOpenChange(false);
        }}
      />

      {/* Add Maintenance Dialog with pre-fill - for "create new" from completed */}
      <AddMaintenanceDialog
        open={showCreateNewDialog}
        onOpenChange={setShowCreateNewDialog}
        carId={carId}
        currentKm={currentKm}
        prefillData={{
          maintenance_type: record.maintenance_type,
          interval_km: record.interval_km,
          interval_days: record.interval_days,
          parent_id: record.id,
        }}
        onSuccess={() => {
          setShowCreateNewDialog(false);
          onOpenChange(false);
        }}
      />
    </>
  );
}
