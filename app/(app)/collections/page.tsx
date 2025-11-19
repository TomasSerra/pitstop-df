"use client";

import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ChevronDown, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { useCar } from "@/lib/hooks/use-car";
import { useEffect, useState } from "react";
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
  const [collections, setCollections] = useState<(Collection & { items: MaintenanceItem[] })[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedTab, setSelectedTab] = useState<string | null>(null);
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set());
  const [editingItem, setEditingItem] = useState<string | null>(null);
  const [newCollection, setNewCollection] = useState("");
  const [showAddCollection, setShowAddCollection] = useState(false);
  const [deleteDialog, setDeleteDialog] = useState<{ type: 'collection' | 'item'; id: string } | null>(null);

  useEffect(() => {
    if (currentCar) {
      loadCollections();
    }
  }, [currentCar]);

  const loadCollections = async () => {
    if (!currentCar) return;

    const supabase = createClient();
    setIsLoading(true);

    try {
      const { data: collectionsData, error: collectionsError } = await supabase
        .from("collections")
        .select("*")
        .eq("car_id", currentCar.id)
        .order("created_at", { ascending: true });

      if (collectionsError) throw collectionsError;

      const collectionsWithItems = await Promise.all(
        (collectionsData || []).map(async (collection) => {
          const { data: items } = await supabase
            .from("maintenance_items")
            .select("*")
            .eq("collection_id", collection.id)
            .order("created_at", { ascending: true });

          return {
            ...collection,
            items: items || [],
          };
        })
      );

      setCollections(collectionsWithItems);
      
      if (collectionsWithItems.length > 0 && !selectedTab) {
        setSelectedTab(collectionsWithItems[0].id);
      }
    } catch (error) {
      console.error("[v0] Error loading collections:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const addCollection = async () => {
    if (!currentCar || !newCollection.trim()) return;

    const supabase = createClient();
    
    try {
      const { error } = await supabase.from("collections").insert({
        car_id: currentCar.id,
        name: newCollection.trim(),
      });

      if (error) throw error;

      setNewCollection("");
      setShowAddCollection(false);
      loadCollections();
    } catch (error) {
      console.error("[v0] Error adding collection:", error);
    }
  };

  const deleteCollection = async (collectionId: string) => {
    const supabase = createClient();
    
    try {
      const { error } = await supabase
        .from("collections")
        .delete()
        .eq("id", collectionId);

      if (error) throw error;

      if (selectedTab === collectionId) {
        setSelectedTab(null);
      }
      
      loadCollections();
    } catch (error) {
      console.error("[v0] Error deleting collection:", error);
    }
  };

  const addItem = async (collectionId: string) => {
    const supabase = createClient();
    
    try {
      const { error } = await supabase.from("maintenance_items").insert({
        collection_id: collectionId,
        title: "Título",
        type: "",
        brand: "",
        is_completed: false,
      });

      if (error) throw error;
      loadCollections();
    } catch (error) {
      console.error("[v0] Error adding item:", error);
    }
  };

  const updateItem = async (itemId: string, updates: Partial<MaintenanceItem>) => {
    const supabase = createClient();
    
    try {
      const { error } = await supabase
        .from("maintenance_items")
        .update(updates)
        .eq("id", itemId);

      if (error) throw error;
      loadCollections();
    } catch (error) {
      console.error("[v0] Error updating item:", error);
    }
  };

  const deleteItem = async (itemId: string) => {
    const supabase = createClient();
    
    try {
      const { error } = await supabase
        .from("maintenance_items")
        .delete()
        .eq("id", itemId);

      if (error) throw error;
      loadCollections();
    } catch (error) {
      console.error("[v0] Error deleting item:", error);
    }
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

  const selectedCollection = collections.find((c) => c.id === selectedTab);

  return (
    <div className="p-4">
      <h2 className="mb-4 text-xl font-semibold">Colecciones</h2>

      <div className="mb-4 flex gap-2 overflow-x-auto pb-2">
        {collections.map((collection) => (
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
                  if (e.key === "Enter") addCollection();
                }}
              />
              <Button onClick={addCollection}>Agregar</Button>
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

      {selectedCollection && (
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
                onClick={() => addItem(selectedCollection.id)}
                className="mb-4 w-full gap-2"
              >
                <Plus className="h-4 w-4" />
                Agregar Sección
              </Button>

              <div className="space-y-3">
                {selectedCollection.items.map((item) => {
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
                          <span className="font-medium">{item.title}</span>
                        </button>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setEditingItem(isEditing ? null : item.id)}
                          >
                            <Pencil className="h-4 w-4 text-muted-foreground" />
                          </button>
                          <button
                            onClick={() => setDeleteDialog({ type: 'item', id: item.id })}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="mt-3 space-y-2 pl-7">
                          {isEditing ? (
                            <>
                              <Input
                                placeholder="Título"
                                value={item.title}
                                onChange={(e) =>
                                  updateItem(item.id, { title: e.target.value })
                                }
                              />
                              <Input
                                placeholder="Type"
                                value={item.type || ""}
                                onChange={(e) =>
                                  updateItem(item.id, { type: e.target.value })
                                }
                              />
                              <Input
                                placeholder="Brand"
                                value={item.brand || ""}
                                onChange={(e) =>
                                  updateItem(item.id, { brand: e.target.value })
                                }
                              />
                              <Button
                                size="sm"
                                variant={item.is_completed ? "default" : "outline"}
                                onClick={() =>
                                  updateItem(item.id, {
                                    is_completed: !item.is_completed,
                                  })
                                }
                              >
                                {item.is_completed ? "Done" : "Marcar Done"}
                              </Button>
                            </>
                          ) : (
                            <>
                              {item.type && (
                                <p className="text-sm">
                                  <span className="font-medium">Type:</span> {item.type}
                                </p>
                              )}
                              {item.brand && (
                                <p className="text-sm">
                                  <span className="font-medium">Brand:</span> {item.brand}
                                </p>
                              )}
                              {item.is_completed && (
                                <span className="inline-flex items-center rounded-full bg-primary px-2.5 py-0.5 text-xs font-medium text-primary-foreground">
                                  Done
                                </span>
                              )}
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {!selectedCollection && collections.length === 0 && (
        <Card>
          <CardContent className="p-8 text-center">
            <p className="text-muted-foreground">
              No tienes colecciones. Crea una para empezar.
            </p>
          </CardContent>
        </Card>
      )}

      <AlertDialog
        open={!!deleteDialog}
        onOpenChange={() => setDeleteDialog(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Estás seguro?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. Se eliminará permanentemente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deleteDialog?.type === 'collection') {
                  deleteCollection(deleteDialog.id);
                } else if (deleteDialog?.type === 'item') {
                  deleteItem(deleteDialog.id);
                }
                setDeleteDialog(null);
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
