"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ChevronDown, ChevronRight, Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useCar } from "@/lib/hooks/use-car";
import { useCollections } from "@/lib/hooks/use-collections";
import { useState } from "react";
import { Collection, MaintenanceItem } from "@/lib/types";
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

export default function CollectionsPage() {
  const { currentCar } = useCar();
  const {
    collections,
    isLoading,
    addCollection,
    deleteCollection,
    addItem,
    updateItem,
    deleteItem,
  } = useCollections(currentCar?.id);

  const [selectedTab, setSelectedTab] = useState<string | null>(null);
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set());
  const [editingItem, setEditingItem] = useState<string | null>(null);
  const [editFormData, setEditFormData] = useState<Partial<MaintenanceItem>>({});
  const [newCollection, setNewCollection] = useState("");
  const [showAddCollection, setShowAddCollection] = useState(false);
  const [deleteDialog, setDeleteDialog] = useState<{ type: 'collection' | 'item'; id: string, collectionId?: string } | null>(null);

  // Set initial selected tab when collections load
  if (!selectedTab && collections.length > 0) {
    setSelectedTab(collections[0].id);
  }

  const handleAddCollection = async () => {
    if (!currentCar || !newCollection.trim()) return;

    await addCollection(newCollection.trim());

    setNewCollection("");
    setShowAddCollection(false);
  };

  const handleAddItem = async (collectionId: string) => {
    await addItem(collectionId, {
      title: "Nueva Sección",
      type: null,
      brand: null,
      is_completed: false,
    });
  };

  const handleStartEdit = (item: MaintenanceItem) => {
    setEditingItem(item.id);
    setEditFormData({
      title: item.title,
      type: item.type,
      brand: item.brand,
      is_completed: item.is_completed,
    });
  };

  const handleSaveEdit = async (itemId: string, collectionId: string) => {
    if (!editFormData.title?.trim()) return;

    await updateItem(itemId, collectionId, editFormData);
    setEditingItem(null);
    setEditFormData({});
  };

  const handleCancelEdit = () => {
    setEditingItem(null);
    setEditFormData({});
  };

  const handleToggleCompleted = async (itemId: string, collectionId: string, currentStatus: boolean) => {
    await updateItem(itemId, collectionId, { is_completed: !currentStatus });
  };

  const handleDelete = async () => {
    if (!deleteDialog) return;

    if (deleteDialog.type === 'collection') {
      await deleteCollection(deleteDialog.id);
      // Select first remaining collection if current one was deleted
      if (selectedTab === deleteDialog.id && collections.length > 1) {
        const remainingCollections = collections.filter((c: { id: string }) => c.id !== deleteDialog.id);
        if (remainingCollections.length > 0) {
          setSelectedTab(remainingCollections[0].id);
        } else {
          setSelectedTab(null);
        }
      }
    } else if (deleteDialog.type === 'item' && deleteDialog.collectionId) {
      await deleteItem(deleteDialog.id, deleteDialog.collectionId);
    }

    setDeleteDialog(null);
  };

  const toggleSection = (itemId: string) => {
    const newExpanded = new Set(expandedSections);
    if (newExpanded.has(itemId)) {
      newExpanded.delete(itemId);
    } else {
      newExpanded.add(itemId);
    }
    setExpandedSections(newExpanded);
  };

  if (!currentCar) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center p-4">
        <div className="text-center">
          <p className="text-muted-foreground">No tienes autos registrados</p>
        </div>
      </div>
    );
  }

  const selectedCollection = collections.find((c: { id: string }) => c.id === selectedTab);

  return (
    <div className="p-4">
      <h2 className="mb-4 text-xl font-semibold">Colecciones</h2>

      {isLoading ? (
        <div className="space-y-4">
          <Card>
            <CardContent className="p-4">
              <div className="h-20 animate-pulse rounded bg-muted" />
            </CardContent>
          </Card>
        </div>
      ) : (
        <>
          <div className="mb-4 flex gap-2 overflow-x-auto pb-2">
            {collections.map((collection: Collection & { items: MaintenanceItem[] }) => (
              <Button
                key={collection.id}
                variant={selectedTab === collection.id ? "default" : "outline"}
                size="sm"
                onClick={() => setSelectedTab(collection.id)}
                className="shrink-0"
              >
                {collection.name}
              </Button>
            ))}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowAddCollection(true)}
              className="shrink-0 gap-2"
            >
              <Plus className="h-4 w-4" />
              Agregar
            </Button>
          </div>

          {showAddCollection && (
            <Card className="mb-4">
              <CardContent className="p-4">
                <div className="flex gap-2">
                  <Input
                    placeholder="Nombre de colección"
                    value={newCollection}
                    onChange={(e) => setNewCollection(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleAddCollection();
                    }}
                  />
                  <Button onClick={handleAddCollection}>Agregar</Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setShowAddCollection(false);
                      setNewCollection("");
                    }}
                  >
                    Cancelar
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {selectedCollection ? (
            <div className="space-y-4">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDeleteDialog({ type: 'collection', id: selectedCollection.id })}
                className="gap-2 text-destructive"
              >
                <Trash2 className="h-4 w-4" />
                Eliminar Colección
              </Button>

              <Card>
                <CardContent className="p-4">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleAddItem(selectedCollection.id)}
                    className="mb-4 w-full gap-2"
                  >
                    <Plus className="h-4 w-4" />
                    Agregar Sección
                  </Button>

                  {selectedCollection.items.length > 0 ? (
                    <div className="space-y-3">
                      {selectedCollection.items.map((item: MaintenanceItem) => {
                        const isExpanded = expandedSections.has(item.id);
                        const isEditing = editingItem === item.id;

                        return (
                          <div key={item.id} className="rounded-lg border border-border p-3">
                            <div className="flex items-center justify-between">
                              <button
                                onClick={() => toggleSection(item.id)}
                                className="flex flex-1 items-center gap-2"
                              >
                                {isExpanded ? (
                                  <ChevronDown className="h-5 w-5" />
                                ) : (
                                  <ChevronRight className="h-5 w-5" />
                                )}
                                <span className={`font-medium ${item.is_completed ? 'line-through text-muted-foreground' : ''}`}>
                                  {item.title}
                                </span>
                              </button>
                              <div className="flex items-center gap-2">
                                <button
                                  onClick={() => handleStartEdit(item)}
                                  disabled={isEditing}
                                >
                                  <Pencil className="h-4 w-4 text-muted-foreground" />
                                </button>
                                <button
                                  onClick={() => setDeleteDialog({
                                    type: 'item',
                                    id: item.id,
                                    collectionId: selectedCollection.id
                                  })}
                                >
                                  <Trash2 className="h-4 w-4 text-destructive" />
                                </button>
                              </div>
                            </div>

                            {isExpanded && (
                              <div className="mt-3 space-y-2 pl-7">
                                {isEditing ? (
                                  <div className="space-y-3">
                                    <Input
                                      placeholder="Título"
                                      value={editFormData.title || ''}
                                      onChange={(e) =>
                                        setEditFormData({ ...editFormData, title: e.target.value })
                                      }
                                    />
                                    <Input
                                      placeholder="Tipo"
                                      value={editFormData.type || ''}
                                      onChange={(e) =>
                                        setEditFormData({ ...editFormData, type: e.target.value })
                                      }
                                    />
                                    <Input
                                      placeholder="Marca"
                                      value={editFormData.brand || ''}
                                      onChange={(e) =>
                                        setEditFormData({ ...editFormData, brand: e.target.value })
                                      }
                                    />
                                    <div className="flex gap-2">
                                      <Button
                                        size="sm"
                                        onClick={() => handleSaveEdit(item.id, selectedCollection.id)}
                                        className="gap-1"
                                      >
                                        <Check className="h-4 w-4" />
                                        Guardar
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={handleCancelEdit}
                                        className="gap-1"
                                      >
                                        <X className="h-4 w-4" />
                                        Cancelar
                                      </Button>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="space-y-1 text-sm">
                                    {item.type && (
                                      <p>
                                        <span className="text-muted-foreground">Tipo:</span> {item.type}
                                      </p>
                                    )}
                                    {item.brand && (
                                      <p>
                                        <span className="text-muted-foreground">Marca:</span> {item.brand}
                                      </p>
                                    )}
                                    <Button
                                      size="sm"
                                      variant={item.is_completed ? "default" : "outline"}
                                      onClick={() => handleToggleCompleted(item.id, selectedCollection.id, item.is_completed)}
                                      className="mt-2"
                                    >
                                      {item.is_completed ? "Completado" : "Marcar como completado"}
                                    </Button>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-center text-sm text-muted-foreground">
                      No hay secciones. Agrega una para comenzar.
                    </p>
                  )}
                </CardContent>
              </Card>
            </div>
          ) : (
            <Card>
              <CardContent className="p-8 text-center">
                <p className="text-muted-foreground">
                  No hay colecciones. Agrega una para comenzar.
                </p>
              </CardContent>
            </Card>
          )}
        </>
      )}

      <AlertDialog open={!!deleteDialog} onOpenChange={() => setDeleteDialog(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Estás seguro?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteDialog?.type === 'collection'
                ? 'Esta acción eliminará la colección y todas sus secciones.'
                : 'Esta acción eliminará esta sección.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground">
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
