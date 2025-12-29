"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Plus, Trash2, MoreVertical, Pencil } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useWishlist } from "@/lib/hooks/use-wishlist";
import { useState } from "react";
import { WishlistSection, WishlistProduct } from "@/lib/types";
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
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyStateCard } from "@/components/empty-state-card";
import { LoadingSkeletonCards } from "@/components/loading-skeleton-cards";
import {
  WishlistProductCard,
  WishlistProductEditFormData,
} from "@/components/wishlist-product-card";

interface PendingNewProduct {
  sectionId: string;
  formData: WishlistProductEditFormData;
}

interface WishlistTabContentProps {
  carId: string;
}

export function WishlistTabContent({ carId }: WishlistTabContentProps) {
  const {
    sections,
    isLoading,
    addSectionAsync,
    isAddingSection,
    deleteSection,
    updateSection,
    addProduct,
    updateProduct,
    deleteProduct,
  } = useWishlist(carId);

  const [selectedTab, setSelectedTab] = useState<string | null>(null);
  const [expandedProducts, setExpandedProducts] = useState<Set<string>>(
    new Set()
  );
  const [editingProduct, setEditingProduct] = useState<string | null>(null);
  const [editFormData, setEditFormData] = useState<WishlistProductEditFormData>(
    {}
  );
  const [newSectionName, setNewSectionName] = useState("");
  const [showAddSection, setShowAddSection] = useState(false);
  const [showEditSection, setShowEditSection] = useState(false);
  const [deleteDialog, setDeleteDialog] = useState<{
    type: "section" | "product";
    id: string;
    sectionId?: string;
  } | null>(null);

  const [pendingNewProduct, setPendingNewProduct] =
    useState<PendingNewProduct | null>(null);

  // Set initial selected tab when sections load
  if (!selectedTab && sections.length > 0) {
    setSelectedTab(sections[0].id);
  }

  const handleAddSection = async () => {
    if (!newSectionName.trim()) return;

    await addSectionAsync(newSectionName.trim());

    setNewSectionName("");
    setShowAddSection(false);
  };

  const handleEditSection = async () => {
    if (!selectedSection || !newSectionName.trim()) return;

    await updateSection(selectedSection.id, { name: newSectionName.trim() });

    setNewSectionName("");
    setShowEditSection(false);
  };

  const handleOpenEditSection = () => {
    if (selectedSection) {
      setNewSectionName(selectedSection.name);
      setShowEditSection(true);
    }
  };

  const handleStartNewProduct = (sectionId: string) => {
    setPendingNewProduct({
      sectionId,
      formData: {
        title: "",
        description: "",
        link: "",
        price: "",
      },
    });
  };

  const handleSaveNewProduct = async () => {
    if (!pendingNewProduct) return;

    const { sectionId, formData } = pendingNewProduct;

    if (!formData.title?.trim()) {
      return;
    }

    const priceValue = formData.price?.trim()
      ? parseFloat(formData.price)
      : null;

    await addProduct(sectionId, {
      title: formData.title.trim(),
      description: formData.description?.trim() || null,
      link: formData.link?.trim() || null,
      price: priceValue,
    });

    setPendingNewProduct(null);
  };

  const handleCancelNewProduct = () => {
    setPendingNewProduct(null);
  };

  const handleStartEdit = (product: WishlistProduct) => {
    setEditingProduct(product.id);
    setEditFormData({
      title: product.title,
      description: product.description || "",
      link: product.link || "",
      price: product.price?.toString() || "",
    });
    setExpandedProducts((prev) => new Set([...prev, product.id]));
  };

  const handleSaveEdit = async (productId: string, sectionId: string) => {
    if (!editFormData.title?.trim()) return;

    const priceValue = editFormData.price?.trim()
      ? parseFloat(editFormData.price)
      : null;

    await updateProduct(productId, sectionId, {
      title: editFormData.title.trim(),
      description: editFormData.description?.trim() || null,
      link: editFormData.link?.trim() || null,
      price: priceValue,
    });
    setEditingProduct(null);
    setEditFormData({});
  };

  const handleCancelEdit = () => {
    setEditingProduct(null);
    setEditFormData({});
  };

  const handleDelete = async () => {
    if (!deleteDialog) return;

    if (deleteDialog.type === "section") {
      await deleteSection(deleteDialog.id);
      if (selectedTab === deleteDialog.id && sections.length > 1) {
        const remainingSections = sections.filter(
          (s: { id: string }) => s.id !== deleteDialog.id
        );
        if (remainingSections.length > 0) {
          setSelectedTab(remainingSections[0].id);
        } else {
          setSelectedTab(null);
        }
      }
    } else if (deleteDialog.type === "product" && deleteDialog.sectionId) {
      await deleteProduct(deleteDialog.id, deleteDialog.sectionId);
    }

    setDeleteDialog(null);
  };

  const toggleProduct = (productId: string) => {
    if (editingProduct === productId) return;

    const newExpanded = new Set(expandedProducts);
    if (newExpanded.has(productId)) {
      newExpanded.delete(productId);
    } else {
      newExpanded.add(productId);
    }
    setExpandedProducts(newExpanded);
  };

  const selectedSection = sections.find(
    (s: { id: string }) => s.id === selectedTab
  );

  const hasPendingProductForSelectedSection = Boolean(
    pendingNewProduct && pendingNewProduct.sectionId === selectedSection?.id
  );

  return (
    <>
      <div className="flex items-center justify-between mb-2 pr-4">
        <h2 className="text-xl font-semibold">Wishlist</h2>
        {selectedSection && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={handleOpenEditSection}>
                <Pencil className="h-4 w-4 mr-2" />
                Editar
              </DropdownMenuItem>
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onClick={() =>
                  setDeleteDialog({
                    type: "section",
                    id: selectedSection.id,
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
              onClick={() => setShowAddSection(true)}
              className="shrink-0 gap-2 mt-2"
            >
              <Plus className="h-4 w-4" />
              Agregar
            </Button>
            <div className="flex gap-2 overflow-x-auto py-2 pr-4 -mr-4">
              {sections.map(
                (
                  section: WishlistSection & { products: WishlistProduct[] }
                ) => (
                  <Button
                    key={section.id}
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedTab(section.id)}
                    className={`shrink-0 ${
                      selectedTab === section.id
                        ? "border-primary bg-primary/10"
                        : ""
                    }`}
                  >
                    {section.name}
                  </Button>
                )
              )}
            </div>
          </div>

          {selectedSection ? (
            <div className="space-y-4 pr-4">
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleStartNewProduct(selectedSection.id)}
                className="mb-4 w-full gap-2"
                disabled={hasPendingProductForSelectedSection}
              >
                <Plus className="h-4 w-4" />
                Agregar Producto
              </Button>

              <div className="space-y-3">
                {pendingNewProduct &&
                  pendingNewProduct.sectionId === selectedSection.id && (
                    <WishlistProductCard
                      product={null}
                      isExpanded={true}
                      isEditing={false}
                      editFormData={pendingNewProduct.formData}
                      onToggleExpand={() => {}}
                      onStartEdit={() => {}}
                      onCancelEdit={handleCancelNewProduct}
                      onEditFormChange={(data) =>
                        setPendingNewProduct({
                          ...pendingNewProduct,
                          formData: data,
                        })
                      }
                      onSaveEdit={handleSaveNewProduct}
                      onDelete={handleCancelNewProduct}
                      isNewItem={true}
                    />
                  )}

                {selectedSection.products.length > 0 ? (
                  selectedSection.products.map((product: WishlistProduct) => (
                    <WishlistProductCard
                      key={product.id}
                      product={product}
                      isExpanded={expandedProducts.has(product.id)}
                      isEditing={editingProduct === product.id}
                      editFormData={
                        editingProduct === product.id ? editFormData : {}
                      }
                      onToggleExpand={() => toggleProduct(product.id)}
                      onStartEdit={() => handleStartEdit(product)}
                      onCancelEdit={handleCancelEdit}
                      onEditFormChange={setEditFormData}
                      onSaveEdit={() =>
                        handleSaveEdit(product.id, selectedSection.id)
                      }
                      onDelete={() =>
                        setDeleteDialog({
                          type: "product",
                          id: product.id,
                          sectionId: selectedSection.id,
                        })
                      }
                    />
                  ))
                ) : !hasPendingProductForSelectedSection ? (
                  <p className="text-center text-sm text-muted-foreground">
                    No hay productos. Agrega uno para comenzar.
                  </p>
                ) : null}
              </div>
            </div>
          ) : (
            <Card>
              <EmptyStateCard
                title="No hay secciones. Agrega una para comenzar."
                fullHeight={false}
              />
            </Card>
          )}
        </>
      )}

      <Dialog
        open={showAddSection}
        onOpenChange={(open) => {
          if (isAddingSection) return;
          setShowAddSection(open);
          if (!open) setNewSectionName("");
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nueva Seccion</DialogTitle>
          </DialogHeader>
          <Input
            placeholder="Nombre de la seccion"
            value={newSectionName}
            onChange={(e) => setNewSectionName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !isAddingSection) handleAddSection();
            }}
            disabled={isAddingSection}
            autoFocus
          />
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowAddSection(false);
                setNewSectionName("");
              }}
              disabled={isAddingSection}
            >
              Cancelar
            </Button>
            <Button onClick={handleAddSection} disabled={isAddingSection}>
              {isAddingSection ? "Agregando..." : "Agregar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={showEditSection}
        onOpenChange={(open) => {
          setShowEditSection(open);
          if (!open) setNewSectionName("");
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar Seccion</DialogTitle>
          </DialogHeader>
          <Input
            placeholder="Nombre de la seccion"
            value={newSectionName}
            onChange={(e) => setNewSectionName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleEditSection();
            }}
            autoFocus
          />
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowEditSection(false);
                setNewSectionName("");
              }}
            >
              Cancelar
            </Button>
            <Button onClick={handleEditSection}>Guardar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={!!deleteDialog}
        onOpenChange={() => setDeleteDialog(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Estas seguro?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteDialog?.type === "section"
                ? "Esta accion eliminara la seccion y todos sus productos."
                : "Esta accion eliminara este producto."}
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
    </>
  );
}
