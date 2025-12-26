"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ChevronDown,
  ChevronRight,
  Check,
  Pencil,
  Trash2,
  X,
  Plus,
  MoreVertical,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MaintenanceItem, SectionProperty } from "@/lib/types";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export interface CollectionItemEditFormData {
  title?: string;
  properties?: SectionProperty[];
}

interface CollectionItemCardProps {
  item: MaintenanceItem | null;
  isExpanded: boolean;
  isEditing: boolean;
  editFormData: CollectionItemEditFormData;
  onToggleExpand: () => void;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onEditFormChange: (data: CollectionItemEditFormData) => void;
  onSaveEdit: () => void;
  onDelete: () => void;
  isNewItem?: boolean;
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
  isNewItem = false,
}: CollectionItemCardProps) {
  const isEditMode = isEditing || isNewItem;
  const canCollapse = !isEditMode;

  const handleToggleExpand = () => {
    if (canCollapse) {
      onToggleExpand();
    }
  };

  const handlePropertyChange = (
    index: number,
    field: "key" | "value",
    newValue: string
  ) => {
    const currentProperties = editFormData.properties || [];
    const updatedProperties = [...currentProperties];
    updatedProperties[index] = {
      ...updatedProperties[index],
      [field]: newValue,
    };
    onEditFormChange({ ...editFormData, properties: updatedProperties });
  };

  const handleAddRow = () => {
    const currentProperties = editFormData.properties || [];
    onEditFormChange({
      ...editFormData,
      properties: [...currentProperties, { key: "", value: "" }],
    });
  };

  const handleRemoveRow = (index: number) => {
    const currentProperties = editFormData.properties || [];
    if (currentProperties.length <= 1) return;
    const updatedProperties = currentProperties.filter((_, i) => i !== index);
    onEditFormChange({ ...editFormData, properties: updatedProperties });
  };

  const displayTitle = isEditMode
    ? editFormData.title || ""
    : item?.title || "";
  const displayProperties = isEditMode
    ? editFormData.properties || []
    : item?.properties || [];

  return (
    <div className="rounded-lg border border-border bg-card">
      <div
        className={`flex items-center justify-between p-3 transition-colors ${
          canCollapse ? "cursor-pointer active:bg-accent/50" : ""
        }`}
        onClick={handleToggleExpand}
      >
        <div className="flex flex-1 items-center gap-2">
          {isExpanded || isEditMode ? (
            <ChevronDown
              className={`h-5 w-5 ${!canCollapse ? "text-muted-foreground" : ""}`}
            />
          ) : (
            <ChevronRight className="h-5 w-5" />
          )}
          {isEditMode ? (
            <Input
              placeholder="Nombre de la sección"
              value={editFormData.title || ""}
              onChange={(e) =>
                onEditFormChange({ ...editFormData, title: e.target.value })
              }
              onClick={(e) => e.stopPropagation()}
              className="max-w-xs"
              autoFocus={isNewItem}
            />
          ) : (
            <span className="font-medium">{displayTitle}</span>
          )}
        </div>
        {!isEditMode && (
          <div onClick={(e) => e.stopPropagation()}>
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
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[40%]">Campo</TableHead>
                    <TableHead className="w-[40%]">Valor</TableHead>
                    <TableHead className="w-[20%]"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(editFormData.properties || []).map((prop, index) => (
                    <TableRow key={index}>
                      <TableCell className="p-2">
                        <Input
                          placeholder="Ej: Tipo"
                          value={prop.key}
                          onChange={(e) =>
                            handlePropertyChange(index, "key", e.target.value)
                          }
                        />
                      </TableCell>
                      <TableCell className="p-2">
                        <Input
                          placeholder="Ej: 5W-30"
                          value={prop.value}
                          onChange={(e) =>
                            handlePropertyChange(index, "value", e.target.value)
                          }
                        />
                      </TableCell>
                      <TableCell className="p-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleRemoveRow(index)}
                          disabled={(editFormData.properties || []).length <= 1}
                        >
                          <Trash2 className="h-4 w-4 text-muted-foreground" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              <Button
                variant="outline"
                size="sm"
                onClick={handleAddRow}
                className="w-full gap-2"
              >
                <Plus className="h-4 w-4" />
                Agregar fila
              </Button>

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
            <div>
              {displayProperties.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[40%]">Campo</TableHead>
                      <TableHead className="w-[60%]">Valor</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {displayProperties.map((prop, index) => (
                      <TableRow key={index}>
                        <TableCell className="text-muted-foreground">
                          {prop.key}
                        </TableCell>
                        <TableCell>{prop.value}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <p className="text-center text-sm text-muted-foreground">
                  Sin propiedades definidas
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
