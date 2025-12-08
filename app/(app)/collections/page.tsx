"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Plus, Trash2 } from "lucide-react";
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
import { useRouter } from "next/navigation";
import { EmptyStateCard } from "@/components/empty-state-card";
import { LoadingSkeletonCards } from "@/components/loading-skeleton-cards";
import {
  CollectionItemCard,
  CollectionItemEditFormData,
} from "@/components/collection-item-card";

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
  const [expandedSections, setExpandedSections] = useState<Set<string>>(
    new Set()
  );
  const [editingItem, setEditingItem] = useState<string | null>(null);
  const [editFormData, setEditFormData] = useState<CollectionItemEditFormData>(
    {}
  );
  const [newCollection, setNewCollection] = useState("");
  const [showAddCollection, setShowAddCollection] = useState(false);
  const [deleteDialog, setDeleteDialog] = useState<{
    type: "collection" | "item";
    id: string;
    collectionId?: string;
  } | null>(null);

  // Set initial selected tab when collections load
  if (!selectedTab && collections.length > 0) {
    setSelectedTab(collections[0].id);
  }

  const router = useRouter();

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

  const handleToggleCompleted = async (
    itemId: string,
    collectionId: string,
    currentStatus: boolean
  ) => {
    await updateItem(itemId, collectionId, { is_completed: !currentStatus });
  };

  const handleDelete = async () => {
    if (!deleteDialog) return;

    if (deleteDialog.type === "collection") {
      await deleteCollection(deleteDialog.id);
      // Select first remaining collection if current one was deleted
      if (selectedTab === deleteDialog.id && collections.length > 1) {
        const remainingCollections = collections.filter(
          (c: { id: string }) => c.id !== deleteDialog.id
        );
        if (remainingCollections.length > 0) {
          setSelectedTab(remainingCollections[0].id);
        } else {
          setSelectedTab(null);
        }
      }
    } else if (deleteDialog.type === "item" && deleteDialog.collectionId) {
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
      <EmptyStateCard
        title="No tienes autos registrados"
        description="Ve a Perfil para agregar tu primer auto"
        action={{
          label: "Agregar auto",
          onClick: () => router.push("/profile"),
        }}
      />
    );
  }

  const selectedCollection = collections.find(
    (c: { id: string }) => c.id === selectedTab
  );

  return (
    <div className="p-4">
      <h2 className="mb-4 text-xl font-semibold">Colecciones</h2>

      {isLoading ? (
        <LoadingSkeletonCards count={1} height="h-20" />
      ) : (
        <>
          <div className="mb-4 flex gap-2 overflow-x-auto pb-2">
            {collections.map(
              (collection: Collection & { items: MaintenanceItem[] }) => (
                <Button
                  key={collection.id}
                  variant={
                    selectedTab === collection.id ? "default" : "outline"
                  }
                  size="sm"
                  onClick={() => setSelectedTab(collection.id)}
                  className="shrink-0"
                >
                  {collection.name}
                </Button>
              )
            )}
            <Button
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
                onClick={() =>
                  setDeleteDialog({
                    type: "collection",
                    id: selectedCollection.id,
                  })
                }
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
                      {selectedCollection.items.map((item: MaintenanceItem) => (
                        <CollectionItemCard
                          key={item.id}
                          item={item}
                          isExpanded={expandedSections.has(item.id)}
                          isEditing={editingItem === item.id}
                          editFormData={editFormData}
                          onToggleExpand={() => toggleSection(item.id)}
                          onStartEdit={() => handleStartEdit(item)}
                          onCancelEdit={handleCancelEdit}
                          onEditFormChange={setEditFormData}
                          onSaveEdit={() =>
                            handleSaveEdit(item.id, selectedCollection.id)
                          }
                          onDelete={() =>
                            setDeleteDialog({
                              type: "item",
                              id: item.id,
                              collectionId: selectedCollection.id,
                            })
                          }
                          onToggleCompleted={() =>
                            handleToggleCompleted(
                              item.id,
                              selectedCollection.id,
                              item.is_completed
                            )
                          }
                        />
                      ))}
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
              <EmptyStateCard
                title="No hay colecciones. Agrega una para comenzar."
                fullHeight={false}
              />
            </Card>
          )}
        </>
      )}

      <AlertDialog
        open={!!deleteDialog}
        onOpenChange={() => setDeleteDialog(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Estás seguro?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteDialog?.type === "collection"
                ? "Esta acción eliminará la colección y todas sus secciones."
                : "Esta acción eliminará esta sección."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground"
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
