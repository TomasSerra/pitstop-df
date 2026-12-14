"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  ChevronDown,
  ChevronRight,
  Check,
  Pencil,
  Trash2,
  X,
  MoreVertical,
  ExternalLink,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { WishlistProduct } from "@/lib/types";
import { getFaviconUrl } from "@/lib/utils";

export interface WishlistProductEditFormData {
  title?: string;
  description?: string;
  link?: string;
  price?: string;
}

interface WishlistProductCardProps {
  product: WishlistProduct | null;
  isExpanded: boolean;
  isEditing: boolean;
  editFormData: WishlistProductEditFormData;
  onToggleExpand: () => void;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onEditFormChange: (data: WishlistProductEditFormData) => void;
  onSaveEdit: () => void;
  onDelete: () => void;
  isNewItem?: boolean;
}

export function WishlistProductCard({
  product,
  isExpanded,
  isEditing,
  editFormData,
  onToggleExpand,
  onStartEdit,
  onCancelEdit,
  onEditFormChange,
  onSaveEdit,
  onDelete,
  isNewItem = false,
}: WishlistProductCardProps) {
  const isEditMode = isEditing || isNewItem;
  const canCollapse = !isEditMode;

  const handleToggleExpand = () => {
    if (canCollapse) {
      onToggleExpand();
    }
  };

  const displayTitle = isEditMode
    ? editFormData.title || ""
    : product?.title || "";
  const displayDescription = isEditMode
    ? editFormData.description || ""
    : product?.description || "";
  const displayLink = isEditMode
    ? editFormData.link || ""
    : product?.link || "";
  const displayPrice = isEditMode
    ? editFormData.price || ""
    : product?.price?.toString() || "";

  const faviconUrl = displayLink ? getFaviconUrl(displayLink) : null;

  const getDomainFromUrl = (url: string): string | null => {
    try {
      const urlObj = new URL(url);
      return urlObj.hostname.replace("www.", "");
    } catch {
      return null;
    }
  };

  const domain = displayLink ? getDomainFromUrl(displayLink) : null;

  return (
    <div className="rounded-lg border border-border bg-card">
      <div
        className={`flex items-center justify-between p-3 ${
          canCollapse ? "cursor-pointer rounded-lg transition-colors hover:bg-accent/50 active:bg-accent/70" : ""
        }`}
        onClick={handleToggleExpand}
      >
        <div className="flex flex-1 items-center gap-2 min-w-0">
          {isExpanded || isEditMode ? (
            <ChevronDown
              className={`h-5 w-5 shrink-0 ${!canCollapse ? "text-muted-foreground" : ""}`}
            />
          ) : (
            <ChevronRight className="h-5 w-5 shrink-0" />
          )}
          {isEditMode ? (
            <Input
              placeholder="Nombre del producto"
              value={editFormData.title || ""}
              onChange={(e) =>
                onEditFormChange({ ...editFormData, title: e.target.value })
              }
              onClick={(e) => e.stopPropagation()}
              className="flex-1"
              autoFocus={isNewItem}
            />
          ) : (
            <div className="flex items-center gap-2 min-w-0">
              {faviconUrl && (
                // eslint-disable-next-line @next/next/no-img-element -- tiny favicon from any site
                <img
                  src={faviconUrl}
                  alt=""
                  className="h-4 w-4 shrink-0"
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                />
              )}
              <span className="font-medium truncate">{displayTitle}</span>
            </div>
          )}
        </div>
        {!isEditMode && (
          <div onClick={(e) => e.stopPropagation()} className="shrink-0">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={onStartEdit}>
                  <Pencil className="h-4 w-4 mr-2" />
                  Editar
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onClick={onDelete}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Eliminar
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>

      {(isExpanded || isEditMode) && (
        <div className="border-t border-border p-3">
          {isEditMode ? (
            <div className="space-y-3">
              <div className="space-y-2">
                <label className="text-sm font-medium">Descripcion (opcional)</label>
                <Textarea
                  placeholder="Descripcion del producto..."
                  value={editFormData.description || ""}
                  onChange={(e) =>
                    onEditFormChange({ ...editFormData, description: e.target.value })
                  }
                  rows={2}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Link (opcional)</label>
                <Input
                  placeholder="https://..."
                  value={editFormData.link || ""}
                  onChange={(e) =>
                    onEditFormChange({ ...editFormData, link: e.target.value })
                  }
                  type="url"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Precio (opcional)</label>
                <Input
                  placeholder="0.00"
                  value={editFormData.price || ""}
                  onChange={(e) =>
                    onEditFormChange({ ...editFormData, price: e.target.value })
                  }
                  type="number"
                  step="0.01"
                  min="0"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <Button size="sm" onClick={onSaveEdit} className="gap-1">
                  <Check className="h-4 w-4" />
                  Guardar
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={onCancelEdit}
                  className="gap-1"
                >
                  <X className="h-4 w-4" />
                  Cancelar
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {displayPrice && (
                <p className="text-lg font-semibold text-primary">
                  ${Number(displayPrice).toLocaleString("es-AR", { minimumFractionDigits: 2 })}
                </p>
              )}

              {displayDescription && (
                <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                  {displayDescription}
                </p>
              )}

              {displayLink && (
                <a
                  href={displayLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-sm text-primary hover:underline"
                  onClick={(e) => e.stopPropagation()}
                >
                  {faviconUrl && (
                    // eslint-disable-next-line @next/next/no-img-element -- tiny favicon from any site
                    <img
                      src={faviconUrl}
                      alt=""
                      className="h-4 w-4"
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                    />
                  )}
                  <span className="truncate">{domain || displayLink}</span>
                  <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
              )}

              {!displayDescription && !displayLink && !displayPrice && (
                <p className="text-center text-sm text-muted-foreground">
                  Sin detalles
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
