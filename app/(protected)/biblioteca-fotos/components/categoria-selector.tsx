"use client";

import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FolderPlus } from "lucide-react";
import { useState } from "react";
import type { CategoriaFotoOpcion } from "../types";
import CrearCategoriaDialog from "./crear-categoria-dialog";

type Props = {
  id?: string;
  categorias: CategoriaFotoOpcion[];
  valor: string;
  onCambio: (categoriaId: string) => void;
  onCategoriaCreada: (categoria: CategoriaFotoOpcion) => void;
  /** Crear categorías requiere `subir_fotos`. */
  puedeCrear: boolean;
  disabled?: boolean;
};

/** Lista de categorías con botón para crear una nueva sin salir del formulario. */
export default function CategoriaSelector({
  id,
  categorias,
  valor,
  onCambio,
  onCategoriaCreada,
  puedeCrear,
  disabled,
}: Props) {
  const [crearAbierto, setCrearAbierto] = useState(false);

  return (
    <div className="flex gap-2">
      <Select value={valor} onValueChange={onCambio} disabled={disabled}>
        <SelectTrigger id={id} className="flex-1">
          <SelectValue placeholder={categorias.length || !puedeCrear ? "Elige una categoría" : "Crea la primera categoría →"} />
        </SelectTrigger>
        <SelectContent>
          {categorias.map((c) => (
            <SelectItem key={c.id} value={c.id}>
              {c.nombre}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {puedeCrear && (
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          onClick={() => setCrearAbierto(true)}
          className="gap-1"
          title="Crear una categoría nueva"
        >
          <FolderPlus className="h-4 w-4" /> Nueva
        </Button>
      )}

      <CrearCategoriaDialog
        abierto={crearAbierto}
        onOpenChange={setCrearAbierto}
        onCreada={(c) => {
          onCategoriaCreada(c);
          onCambio(c.id);
        }}
      />
    </div>
  );
}
