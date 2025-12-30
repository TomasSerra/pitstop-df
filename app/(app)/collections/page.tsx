"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Plus,
  Trash2,
  MoreVertical,
  Pencil,
  Notebook,
  ShoppingBag,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import {
  Drawer,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerBody,
} from "@/components/ui/drawer";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/firebase/auth-context";
import { EmptyStateCard } from "@/components/empty-state-card";
import { LoadingSkeletonCards } from "@/components/loading-skeleton-cards";
import {
  CollectionItemCard,
  CollectionItemEditFormData,
} from "@/components/collection-item-card";
import { WishlistTabContent } from "@/components/wishlist-tab-content";
import { SectionProperty } from "@/lib/types";

export default function CollectionsPage() {
  const { loading: authLoading } = useAuth();
  const { currentCar, isLoading: isCarLoading } = useCar();
  const {
    collections,
    isLoading,
    addCollection,
    deleteCollection,
    updateCollection,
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
  const [showEditCollection, setShowEditCollection] = useState(false);
  const [deleteDialog, setDeleteDialog] = useState<{
    type: "collection" | "item";
    id: string;
    collectionId?: string;
  } | null>(null);

  // Estado para el drawer de nueva sección
  const [showAddItem, setShowAddItem] = useState(false);
  const [newItemFormData, setNewItemFormData] = useState<CollectionItemEditFormData>({
    title: "",
    properties: [{ key: "", value: "" }],
  });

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

  const handleEditCollection = async () => {
    if (!selectedCollection || !newCollection.trim()) return;

    await updateCollection(selectedCollection.id, {
      name: newCollection.trim(),
    });

    setNewCollection("");
    setShowEditCollection(false);
  };

  const handleOpenEditCollection = () => {
    if (selectedCollection) {
      setNewCollection(selectedCollection.name);
      setShowEditCollection(true);
    }
  };

  const handleOpenAddItem = () => {
    setNewItemFormData({
      title: "",
      properties: [{ key: "", value: "" }],
    });
    setShowAddItem(true);
  };

  const handleSaveNewItem = async () => {
    if (!selectedCollection || !newItemFormData.title?.trim()) {
      return;
    }

    const validProperties = (newItemFormData.properties || []).filter(
      (p) => p.key.trim() && p.value.trim()
    );

    if (validProperties.length === 0) {
      return;
    }

    await addItem(selectedCollection.id, {
      title: newItemFormData.title.trim(),
      properties: validProperties,
    });

    setShowAddItem(false);
    setNewItemFormData({ title: "", properties: [{ key: "", value: "" }] });
  };

  const handleNewItemPropertyChange = (
    index: number,
    field: "key" | "value",
    newValue: string
  ) => {
    const currentProperties = newItemFormData.properties || [];
    const updatedProperties = [...currentProperties];
    updatedProperties[index] = {
      ...updatedProperties[index],
      [field]: newValue,
    };
    setNewItemFormData({ ...newItemFormData, properties: updatedProperties });
  };

  const handleAddNewItemRow = () => {
    const currentProperties = newItemFormData.properties || [];
    setNewItemFormData({
      ...newItemFormData,
      properties: [...currentProperties, { key: "", value: "" }],
    });
  };

  const handleRemoveNewItemRow = (index: number) => {
    const currentProperties = newItemFormData.properties || [];
    if (currentProperties.length <= 1) return;
    const updatedProperties = currentProperties.filter((_, i) => i !== index);
    setNewItemFormData({ ...newItemFormData, properties: updatedProperties });
  };

  const handleStartEdit = (item: MaintenanceItem) => {
    setEditingItem(item.id);
    setEditFormData({
      title: item.title,
      properties: item.properties || [],
    });
    // Expandir el item al empezar a editar
    setExpandedSections((prev) => new Set([...prev, item.id]));
  };

  const handleSaveEdit = async (itemId: string, collectionId: string) => {
    // Validar título
    if (!editFormData.title?.trim()) return;

    // Validar que haya al menos una propiedad completa
    const validProperties = (editFormData.properties || []).filter(
      (p) => p.key.trim() && p.value.trim()
    );

    if (validProperties.length === 0) {
      return;
    }

    await updateItem(itemId, collectionId, {
      title: editFormData.title.trim(),
      properties: validProperties,
    });
    setEditingItem(null);
    setEditFormData({});
  };

  const handleCancelEdit = () => {
    setEditingItem(null);
    setEditFormData({});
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
    // No permitir toggle si el item está siendo editado
    if (editingItem === itemId) return;

    const newExpanded = new Set(expandedSections);
    if (newExpanded.has(itemId)) {
      newExpanded.delete(itemId);
    } else {
      newExpanded.add(itemId);
    }
    setExpandedSections(newExpanded);
  };

  if (authLoading || isCarLoading) {
    return (
      <div className="p-4">
        <LoadingSkeletonCards count={5} height="h-20" />
      </div>
    );
  }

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
    <div className="p-4 pr-0">
      <Tabs defaultValue="collections" className="w-full">
        <TabsList className="grid grid-cols-2 mb-4 mr-4">
          <TabsTrigger value="collections" className="gap-2">
            <Notebook className="h-4 w-4" />
            Colecciones
          </TabsTrigger>
          <TabsTrigger value="wishlist" className="gap-2">
            <ShoppingBag className="h-4 w-4" />
            Wishlist
          </TabsTrigger>
        </TabsList>

        <TabsContent value="collections">
          <div className="flex items-center justify-between mb-2 pr-4">
            <h2 className="text-xl font-semibold">Colecciones</h2>
            {selectedCollection && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-8 w-8">
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={handleOpenEditCollection}>
                    <Pencil className="h-4 w-4 mr-2" />
                    Editar
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onClick={() =>
                      setDeleteDialog({
                        type: "collection",
                        id: selectedCollection.id,
                      })
                    }
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Eliminar
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>

          {isLoading ? (
            <LoadingSkeletonCards count={1} height="h-20" />
          ) : (
            <>
              <div className="mb-4 flex gap-2 pr-4">
                <Button
                  size="sm"
                  onClick={() => setShowAddCollection(true)}
                  className="shrink-0 gap-2 mt-2"
                >
                  <Plus className="h-4 w-4" />
                  Agregar
                </Button>
                <div className="flex gap-2 overflow-x-auto py-2 pr-4 -mr-4">
                  {collections.map(
                    (collection: Collection & { items: MaintenanceItem[] }) => (
                      <Button
                        key={collection.id}
                        variant="outline"
                        size="sm"
                        onClick={() => setSelectedTab(collection.id)}
                        className={`shrink-0 ${
                          selectedTab === collection.id
                            ? "border-primary bg-primary/10"
                            : ""
                        }`}
                      >
                        {collection.name}
                      </Button>
                    )
                  )}
                </div>
              </div>

              {selectedCollection ? (
                <div className="space-y-4 pr-4">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleOpenAddItem}
                    className="mb-4 w-full gap-2"
                  >
                    <Plus className="h-4 w-4" />
                    Agregar Sección
                  </Button>

                  <div className="space-y-3">
                    {selectedCollection.items.length > 0 ? (
                      selectedCollection.items.map((item: MaintenanceItem) => (
                        <CollectionItemCard
                          key={item.id}
                          item={item}
                          isExpanded={expandedSections.has(item.id)}
                          isEditing={editingItem === item.id}
                          editFormData={
                            editingItem === item.id ? editFormData : {}
                          }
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
                        />
                      ))
                    ) : (
                      <p className="text-center text-sm text-muted-foreground">
                        No hay secciones. Agrega una para comenzar.
                      </p>
                    )}
                  </div>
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
        </TabsContent>

        <TabsContent value="wishlist">
          {currentCar ? (
            <WishlistTabContent carId={currentCar.id} />
          ) : (
            <EmptyStateCard
              title="No tienes autos registrados"
              description="Ve a Perfil para agregar tu primer auto"
              action={{
                label: "Agregar auto",
                onClick: () => router.push("/profile"),
              }}
            />
          )}
        </TabsContent>
      </Tabs>

      <Drawer
        open={showAddCollection}
        onOpenChange={(open) => {
          setShowAddCollection(open);
          if (!open) setNewCollection("");
        }}
      >
        <DrawerContent className="min-h-[40dvh]">
          <DrawerHeader>
            <DrawerTitle>Nueva Colección</DrawerTitle>
          </DrawerHeader>
          <DrawerBody>
            <Input
              placeholder="Nombre de colección"
              value={newCollection}
              onChange={(e) => setNewCollection(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleAddCollection();
              }}
            />
          </DrawerBody>
          <DrawerFooter>
            <Button className="w-full" onClick={handleAddCollection}>Agregar</Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      <Drawer
        open={showEditCollection}
        onOpenChange={(open) => {
          setShowEditCollection(open);
          if (!open) setNewCollection("");
        }}
      >
        <DrawerContent className="min-h-[40dvh]">
          <DrawerHeader>
            <DrawerTitle>Editar Colección</DrawerTitle>
          </DrawerHeader>
          <DrawerBody>
            <Input
              placeholder="Nombre de colección"
              value={newCollection}
              onChange={(e) => setNewCollection(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleEditCollection();
              }}
            />
          </DrawerBody>
          <DrawerFooter>
            <Button className="w-full" onClick={handleEditCollection}>Guardar</Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      <Drawer
        open={showAddItem}
        onOpenChange={(open) => {
          setShowAddItem(open);
          if (!open) setNewItemFormData({ title: "", properties: [{ key: "", value: "" }] });
        }}
      >
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Nueva Sección</DrawerTitle>
          </DrawerHeader>
          <DrawerBody className="space-y-4">
            <div className="grid gap-2">
              <Label htmlFor="section-title">Nombre</Label>
              <Input
                id="section-title"
                placeholder="Nombre de la sección"
                value={newItemFormData.title || ""}
                onChange={(e) => setNewItemFormData({ ...newItemFormData, title: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Propiedades</Label>
              {(newItemFormData.properties || []).map((prop, index) => (
                <div key={index} className="flex gap-2">
                  <Input
                    placeholder="Campo"
                    value={prop.key}
                    onChange={(e) => handleNewItemPropertyChange(index, "key", e.target.value)}
                    className="flex-1"
                  />
                  <Input
                    placeholder="Valor"
                    value={prop.value}
                    onChange={(e) => handleNewItemPropertyChange(index, "value", e.target.value)}
                    className="flex-1"
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleRemoveNewItemRow(index)}
                    disabled={(newItemFormData.properties || []).length <= 1}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              <Button
                variant="outline"
                size="sm"
                onClick={handleAddNewItemRow}
                className="w-full gap-2"
              >
                <Plus className="h-4 w-4" />
                Agregar fila
              </Button>
            </div>
          </DrawerBody>
          <DrawerFooter>
            <Button className="w-full" onClick={handleSaveNewItem}>
              Agregar
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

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
