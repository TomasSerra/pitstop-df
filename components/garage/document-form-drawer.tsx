"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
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
import { DOCUMENT_TYPE_LIST, DOCUMENT_TYPES, documentTypesOf, suggestExpiry } from "@/lib/documents";
import { vehicleTypeOf } from "@/lib/vehicle-types";
import { useDocumentMutations } from "@/lib/hooks/use-documents";
import type { Car, CarDocument, DocumentTypeId } from "@/lib/types";
import { cn } from "@/lib/utils";

interface FormState {
  type: DocumentTypeId;
  name: string;
  number: string;
  issue_date: string;
  expiry_date: string;
  notes: string;
}

function initial(document: CarDocument | null | undefined, type?: DocumentTypeId): FormState {
  if (document) {
    return {
      type: document.type,
      name: document.name,
      number: document.number ?? "",
      issue_date: document.issue_date ?? "",
      expiry_date: document.expiry_date ?? "",
      notes: document.notes ?? "",
    };
  }
  const t = type ?? "vtv";
  return { type: t, name: DOCUMENT_TYPES[t].label, number: "", issue_date: "", expiry_date: "", notes: "" };
}

/** Add, edit or delete a car document (VTV, registro, seguro…). */
export function DocumentFormDrawer({
  open,
  onOpenChange,
  car,
  document,
  defaultType,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  car: Car;
  document?: CarDocument | null;
  defaultType?: DocumentTypeId;
}) {
  const { addDocument, updateDocument, deleteDocument, isSaving } = useDocumentMutations(car);
  const [form, setForm] = useState<FormState>(() => initial(document, defaultType));
  /** The expiry was typed by the user: stop auto-suggesting it. */
  const [expiryTouched, setExpiryTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setForm(initial(document, defaultType));
      setExpiryTouched(!!document?.expiry_date);
      setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, document?.id]);

  const pickType = (type: DocumentTypeId) =>
    setForm((f) => {
      // Keep a custom name; replace it only when it still is a type label.
      const isDefaultName = !f.name.trim() || DOCUMENT_TYPE_LIST.some((t) => t.label === f.name);
      const expiry = expiryTouched ? f.expiry_date : suggestExpiry(type, f.issue_date || null) ?? f.expiry_date;
      return { ...f, type, name: isDefaultName ? DOCUMENT_TYPES[type].label : f.name, expiry_date: expiry };
    });

  const setIssue = (issue_date: string) =>
    setForm((f) => ({
      ...f,
      issue_date,
      expiry_date: expiryTouched ? f.expiry_date : suggestExpiry(f.type, issue_date || null) ?? f.expiry_date,
    }));

  const set = (key: "name" | "number" | "notes") => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.issue_date && form.expiry_date && form.expiry_date < form.issue_date) {
      return setError("El vencimiento no puede ser anterior a la emisión.");
    }
    const payload = {
      type: form.type,
      name: form.name.trim() || DOCUMENT_TYPES[form.type].label,
      number: form.number.trim() || null,
      issue_date: form.issue_date || null,
      expiry_date: form.expiry_date || null,
      notes: form.notes.trim() || null,
    };
    try {
      if (document) {
        await updateDocument(document.id, payload);
        toast.success("Documento actualizado");
      } else {
        await addDocument(payload);
        toast.success(`${payload.name} agregado`);
      }
      onOpenChange(false);
    } catch (err) {
      console.error(err);
      setError("No se pudo guardar. Intentá de nuevo.");
    }
  };

  const handleDelete = async () => {
    if (!document) return;
    if (!window.confirm(`¿Eliminar ${document.name}?`)) return;
    try {
      await deleteDocument(document.id);
      toast.success("Documento eliminado");
      onOpenChange(false);
    } catch {
      setError("No se pudo eliminar.");
    }
  };

  const type = DOCUMENT_TYPES[form.type];

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader className="text-left">
          <DrawerTitle>{document ? "Editar documento" : "Agregar documento"}</DrawerTitle>
          <DrawerDescription>{type.hint}</DrawerDescription>
        </DrawerHeader>
        <DrawerBody>
          <form id="document-form" onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-2">
              <Label>Tipo</Label>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Tipo de documento">
                {documentTypesOf(vehicleTypeOf(car)).map((t) => {
                  const active = form.type === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => pickType(t.id)}
                      className={cn(
                        "flex items-center gap-1.5 rounded-full border py-1.5 pl-2.5 pr-3 text-sm font-medium transition-all",
                        active
                          ? "border-primary bg-primary text-white shadow-[0_6px_14px_-6px_rgba(224,22,43,0.6)]"
                          : "border-border bg-white/70 text-foreground hover:bg-white"
                      )}
                    >
                      <t.icon className="size-4" />
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="doc-name">Nombre</Label>
              <Input id="doc-name" placeholder={type.label} value={form.name} onChange={set("name")} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="doc-number">Número (opcional)</Label>
              <Input id="doc-number" placeholder="Póliza, oblea, licencia…" value={form.number} onChange={set("number")} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-2">
                <Label htmlFor="doc-issue">Emisión</Label>
                <DateInput id="doc-issue" value={form.issue_date} onChange={(e) => setIssue(e.target.value)} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="doc-expiry">Vencimiento</Label>
                <DateInput
                  id="doc-expiry"
                  value={form.expiry_date}
                  min={form.issue_date || undefined}
                  onChange={(e) => {
                    setExpiryTouched(true);
                    setForm((f) => ({ ...f, expiry_date: e.target.value }));
                  }}
                />
              </div>
            </div>
            {type.validity_months && !expiryTouched && (
              <p className="-mt-2 text-xs text-muted-foreground">
                Sugerimos el vencimiento a {type.validity_months % 12 === 0
                  ? `${type.validity_months / 12} ${type.validity_months === 12 ? "año" : "años"}`
                  : `${type.validity_months} meses`}{" "}
                de la emisión. Podés cambiarlo.
              </p>
            )}
            <div className="grid gap-2">
              <Label htmlFor="doc-notes">Notas (opcional)</Label>
              <Textarea id="doc-notes" placeholder="Compañía, planta de VTV, categoría…" value={form.notes} onChange={set("notes")} />
            </div>
            {error && <p className="text-sm font-medium text-destructive">{error}</p>}
          </form>
        </DrawerBody>
        <DrawerFooter className="flex-row">
          {document && (
            <Button type="button" variant="outline" size="icon-lg" onClick={handleDelete} aria-label="Eliminar documento" className="lg:mr-auto">
              <Trash2 className="text-primary" />
            </Button>
          )}
          <DrawerCancel />
          <Button type="submit" form="document-form" size="lg" className="flex-1 lg:flex-none" disabled={isSaving}>
            {isSaving ? "Guardando…" : document ? "Guardar" : "Agregar"}
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
