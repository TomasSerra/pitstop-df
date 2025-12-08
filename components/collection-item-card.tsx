"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ChevronDown, ChevronRight, Check, Pencil, Trash2, X } from "lucide-react";
import { MaintenanceItem } from "@/lib/types";

export interface CollectionItemEditFormData {
  title?: string;
  type?: string | null;
  brand?: string | null;
  is_completed?: boolean;
}

interface CollectionItemCardProps {
  item: MaintenanceItem;
  isExpanded: boolean;
  isEditing: boolean;
  editFormData: CollectionItemEditFormData;
  onToggleExpand: () => void;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onEditFormChange: (data: CollectionItemEditFormData) => void;
  onSaveEdit: () => void;
  onDelete: () => void;
  onToggleCompleted: () => void;
}

export function CollectionItemCard({
  item,
  isExpanded,
  isEditing,
  editFormData,
  onToggleExpand,
  onStartEdit,
  onCancelEdit,
  onEditFormChange,
  onSaveEdit,
  onDelete,
  onToggleCompleted,
}: CollectionItemCardProps) {
  return (
    <div className="rounded-lg border border-border p-3">
      <div className="flex items-center justify-between">
        <button
          onClick={onToggleExpand}
          className="flex flex-1 items-center gap-2"
        >
          {isExpanded ? (
            <ChevronDown className="h-5 w-5" />
          ) : (
            <ChevronRight className="h-5 w-5" />
          )}
          <span
            className={`font-medium ${
              item.is_completed ? "line-through text-muted-foreground" : ""
            }`}
          >
            {item.title}
          </span>
        </button>
        <div className="flex items-center gap-2">
          <button onClick={onStartEdit} disabled={isEditing}>
            <Pencil className="h-4 w-4 text-muted-foreground" />
          </button>
          <button onClick={onDelete}>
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
                value={editFormData.title || ""}
                onChange={(e) =>
                  onEditFormChange({ ...editFormData, title: e.target.value })
                }
              />
              <Input
                placeholder="Tipo"
                value={editFormData.type || ""}
                onChange={(e) =>
                  onEditFormChange({ ...editFormData, type: e.target.value })
                }
              />
              <Input
                placeholder="Marca"
                value={editFormData.brand || ""}
                onChange={(e) =>
                  onEditFormChange({ ...editFormData, brand: e.target.value })
                }
              />
              <div className="flex gap-2">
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
            <div className="space-y-1 text-sm">
              {item.type && (
                <p>
                  <span className="text-muted-foreground">Tipo:</span>{" "}
                  {item.type}
                </p>
              )}
              {item.brand && (
                <p>
                  <span className="text-muted-foreground">Marca:</span>{" "}
                  {item.brand}
                </p>
              )}
              <Button
                size="sm"
                variant={item.is_completed ? "default" : "outline"}
                onClick={onToggleCompleted}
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
}
