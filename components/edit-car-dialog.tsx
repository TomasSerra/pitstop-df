"use client";

import {
  doc,
  updateDoc,
  deleteDoc,
  collection,
  getDocs,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase/config";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import { Car } from "@/lib/types";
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

interface EditCarDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  car: Car;
  userId: string;
  onSuccess: () => void;
}

export function EditCarDialog({ open, onOpenChange, car, userId, onSuccess }: EditCarDialogProps) {
  const [name, setName] = useState(car.name);
  const [brand, setBrand] = useState(car.brand);
  const [model, setModel] = useState(car.model);
  const [year, setYear] = useState(car.year.toString());
  const [currentKm, setCurrentKm] = useState(car.current_km.toString());
  const [isLoading, setIsLoading] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const carRef = doc(db, "users", userId, "cars", car.id);
      await updateDoc(carRef, {
        name: name.trim(),
        brand: brand.trim(),
        model: model.trim(),
        year: parseInt(year),
        current_km: parseInt(currentKm),
        updated_at: serverTimestamp(),
      });

      onSuccess();
    } catch (err) {
      console.error("[v0] Error updating car:", err);
      setError(err instanceof Error ? err.message : "Error al actualizar el auto");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async () => {
    try {
      // Cascade delete: First delete all maintenances for this car
      const maintenancesRef = collection(db, "users", userId, "cars", car.id, "maintenances");
      const maintenancesSnapshot = await getDocs(maintenancesRef);
      const maintenanceDeletePromises = maintenancesSnapshot.docs.map(d =>
        deleteDoc(doc(db, "users", userId, "cars", car.id, "maintenances", d.id))
      );
      await Promise.all(maintenanceDeletePromises);

      // Delete all collections and their items for this car
      const collectionsRef = collection(db, "users", userId, "cars", car.id, "collections");
      const collectionsSnapshot = await getDocs(collectionsRef);

      for (const collDoc of collectionsSnapshot.docs) {
        // Delete items in this collection
        const itemsRef = collection(db, "users", userId, "cars", car.id, "collections", collDoc.id, "items");
        const itemsSnapshot = await getDocs(itemsRef);
        const itemDeletePromises = itemsSnapshot.docs.map(d =>
          deleteDoc(doc(db, "users", userId, "cars", car.id, "collections", collDoc.id, "items", d.id))
        );
        await Promise.all(itemDeletePromises);

        // Delete the collection
        await deleteDoc(doc(db, "users", userId, "cars", car.id, "collections", collDoc.id));
      }

      // Finally delete the car
      await deleteDoc(doc(db, "users", userId, "cars", car.id));

      onSuccess();
    } catch (err) {
      console.error("[v0] Error deleting car:", err);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Editar Auto</DialogTitle>
            <DialogDescription>
              Actualiza la información de tu auto
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <div className="space-y-4">
              <div className="grid gap-2">
                <Label htmlFor="edit-name">Nombre</Label>
                <Input
                  id="edit-name"
                  placeholder="Mi auto"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-brand">Marca</Label>
                <Input
                  id="edit-brand"
                  placeholder="Toyota"
                  required
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-model">Modelo</Label>
                <Input
                  id="edit-model"
                  placeholder="Corolla"
                  required
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="edit-year">Año</Label>
                  <Input
                    id="edit-year"
                    type="number"
                    placeholder="2020"
                    required
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="edit-km">Kilometraje</Label>
                  <Input
                    id="edit-km"
                    type="number"
                    placeholder="50000"
                    required
                    value={currentKm}
                    onChange={(e) => setCurrentKm(e.target.value)}
                  />
                </div>
              </div>
              {error && <p className="text-sm text-destructive">{error}</p>}
            </div>
            <DialogFooter className="mt-6 flex-col gap-2 sm:flex-col">
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                  className="flex-1"
                >
                  Cancelar
                </Button>
                <Button type="submit" disabled={isLoading} className="flex-1">
                  {isLoading ? "Guardando..." : "Guardar"}
                </Button>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowDeleteDialog(true)}
                className="w-full text-destructive"
              >
                Eliminar Auto
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Estás seguro?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. Se eliminará el auto y todos sus mantenimientos, colecciones y registros.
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
