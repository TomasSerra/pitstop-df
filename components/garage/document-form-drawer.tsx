"use client";

import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DateInput } from "@/components/ui/date-input";
import {
  Drawer,
  DrawerBody,
  DrawerCancel,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { suggestExpiry, type DocumentType } from "@/lib/documents";
import { useDocumentMutations } from "@/lib/hooks/use-documents";
import type { Car, CarDocument, DocumentData } from "@/lib/types";

type FormState = { [Key in keyof DocumentData]: string };

function initial(document: CarDocument | null): FormState {
  return {
    number: document?.number ?? "",
    issue_date: document?.issue_date ?? "",
    expiry_date: document?.expiry_date ?? "",
    notes: document?.notes ?? "",
  };
}

export function DocumentFormDrawer({
  open,
  onOpenChange,
  car,
  type,
  document,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  car: Car;
  type: DocumentType;
  document: CarDocument | null;
}) {
  const { saveDocument, deleteDocument, isSaving } = useDocumentMutations(car);
  const [form, setForm] = useState<FormState>(() => initial(document));
  const [expiryTouched, setExpiryTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setForm(initial(document));
    setExpiryTouched(!!document?.expiry_date);
    setError(null);
  }, [open, document]);

  const change = (key: keyof FormState, value: string) => {
    setError(null);
    setForm((current) => ({
      ...current,
      [key]: value,
      ...(key === "issue_date" && !expiryTouched && type.validity_months
        ? { expiry_date: suggestExpiry(type.id, value || null) ?? "" }
        : {}),
    }));
  };

  const hasData = !!(form.number.trim() || form.issue_date || form.expiry_date || form.notes.trim());

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving || !hasData) return;
    if (form.issue_date && form.expiry_date && form.expiry_date < form.issue_date) {
      setError("El vencimiento no puede ser anterior a la emisión.");
      return;
    }

    try {
      await saveDocument({
        id: document?.id,
        type: type.id,
        data: {
          number: form.number.trim() || null,
          issue_date: form.issue_date || null,
          expiry_date: form.expiry_date || null,
          notes: form.notes.trim() || null,
        },
      });
      toast.success("Datos guardados");
      onOpenChange(false);
    } catch {
      setError("No se pudo guardar. Intentá de nuevo.");
    }
  };

  const handleDelete = async () => {
    if (!document || isSaving || !window.confirm(`¿Borrar los datos de ${type.label}?`)) return;
    try {
      await deleteDocument(document.id);
      toast.success("Datos borrados");
      onOpenChange(false);
    } catch {
      setError("No se pudieron borrar los datos.");
    }
  };

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader className="text-left">
          <DrawerTitle>{type.label}</DrawerTitle>
          <DrawerDescription>{document ? "Editar datos" : "Cargar datos"}</DrawerDescription>
        </DrawerHeader>
        <DrawerBody>
          <form id="document-form" onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-2">
              <Label htmlFor="doc-number">Número (opcional)</Label>
              <Input id="doc-number" placeholder="Póliza, oblea, licencia…" value={form.number} onChange={(e) => change("number", e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-2">
                <Label htmlFor="doc-issue">Emisión</Label>
                <DateInput id="doc-issue" value={form.issue_date} onChange={(e) => change("issue_date", e.target.value)} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="doc-expiry">Vencimiento</Label>
                <DateInput
                  id="doc-expiry"
                  value={form.expiry_date}
                  min={form.issue_date || undefined}
                  onChange={(e) => {
                    setExpiryTouched(true);
                    change("expiry_date", e.target.value);
                  }}
                />
              </div>
            </div>
            {!!type.validity_months && !expiryTouched && (
              <p className="-mt-2 text-xs text-muted-foreground">
                El vencimiento se sugiere según la fecha de emisión. Podés cambiarlo.
              </p>
            )}
            <div className="grid gap-2">
              <Label htmlFor="doc-notes">Notas (opcional)</Label>
              <Textarea id="doc-notes" placeholder="Compañía, planta de VTV, categoría…" value={form.notes} onChange={(e) => change("notes", e.target.value)} />
            </div>
            {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
          </form>
        </DrawerBody>
        <DrawerFooter className="flex-row">
          {document && (
            <Button type="button" variant="outline" size="icon-lg" onClick={handleDelete} disabled={isSaving} aria-label="Borrar datos" className="lg:mr-auto">
              <Trash2 className="text-primary" />
            </Button>
          )}
          <DrawerCancel />
          <Button type="submit" form="document-form" size="lg" className="flex-1 lg:flex-none" disabled={isSaving || !hasData}>
            {isSaving ? "Guardando…" : "Guardar"}
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
