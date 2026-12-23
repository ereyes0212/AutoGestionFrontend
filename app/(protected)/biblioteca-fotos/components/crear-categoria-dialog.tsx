"use client";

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
import { MAX_NOMBRE_CATEGORIA, validarNombreCategoria } from "@/lib/fotos/reglas";
import { Loader2 } from "lucide-react";
import { useState } from "react";
import { crearCategoriaFoto } from "../actions";
import type { CategoriaFotoOpcion } from "../types";

type Props = {
  abierto: boolean;
  onOpenChange: (abierto: boolean) => void;
  onCreada: (categoria: CategoriaFotoOpcion) => void;
};

export default function CrearCategoriaDialog({ abierto, onOpenChange, onCreada }: Props) {
  const [nombre, setNombre] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  function cambiarAbierto(valor: boolean) {
    if (guardando) return;
    if (!valor) {
      setNombre("");
      setError(null);
    }
    onOpenChange(valor);
  }

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    // Este diálogo se abre desde el formulario de subir/editar: que el submit no llegue a ese formulario.
    e.stopPropagation();

    const validado = validarNombreCategoria(nombre);
    if (!validado.ok) return setError(validado.error);

    setGuardando(true);
    setError(null);
    const r = await crearCategoriaFoto(validado.valor);
    setGuardando(false);
    if (!r.ok) return setError(r.error);

    onCreada(r.data);
    setNombre("");
    onOpenChange(false);
  }

  return (
    <Dialog open={abierto} onOpenChange={cambiarAbierto}>
      <DialogContent className="max-w-sm">
        <form onSubmit={guardar} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Nueva categoría</DialogTitle>
            <DialogDescription>Queda disponible para todos al subir y buscar fotos.</DialogDescription>
          </DialogHeader>

          <div className="grid gap-2">
            <Label htmlFor="categoria-nombre">Nombre</Label>
            <Input
              id="categoria-nombre"
              value={nombre}
              maxLength={MAX_NOMBRE_CATEGORIA}
              disabled={guardando}
              placeholder="Ej. Deportes"
              autoFocus
              onChange={(e) => setNombre(e.target.value)}
            />
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" disabled={guardando} onClick={() => cambiarAbierto(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={guardando || !nombre.trim()} className="gap-2">
              {guardando && <Loader2 className="h-4 w-4 animate-spin" />}
              Crear categoría
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
