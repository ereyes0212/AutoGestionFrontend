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
import { useToast } from "@/hooks/use-toast";
import { MAX_NOMBRE_FOTO, validarNombreFoto } from "@/lib/fotos/reglas";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { editarFoto } from "../actions";
import type { CategoriaFotoOpcion, FotoFila } from "../types";
import CategoriaSelector from "./categoria-selector";

type Props = {
  foto: FotoFila | null;
  onOpenChange: (abierto: boolean) => void;
  categorias: CategoriaFotoOpcion[];
  puedeCrearCategoria: boolean;
  onCategoriaCreada: (categoria: CategoriaFotoOpcion) => void;
  onGuardada: () => void;
};

export default function EditarFotoDialog({
  foto,
  onOpenChange,
  categorias,
  puedeCrearCategoria,
  onCategoriaCreada,
  onGuardada,
}: Props) {
  const { toast } = useToast();
  const [nombre, setNombre] = useState("");
  const [categoriaId, setCategoriaId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!foto) return;
    setNombre(foto.nombre);
    setCategoriaId(foto.categoriaId);
    setError(null);
  }, [foto]);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (!foto) return;
    const validado = validarNombreFoto(nombre);
    if (!validado.ok) return setError(validado.error);
    if (!categoriaId) return setError("Elige una categoría");

    setGuardando(true);
    setError(null);
    const r = await editarFoto(foto.id, { nombre: validado.valor, categoriaId });
    setGuardando(false);
    if (!r.ok) return setError(r.error);

    toast({ title: "Foto actualizada" });
    onOpenChange(false);
    onGuardada();
  }

  return (
    <Dialog open={!!foto} onOpenChange={(a) => !guardando && onOpenChange(a)}>
      <DialogContent className="max-w-lg">
        <form onSubmit={guardar} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Editar foto</DialogTitle>
            <DialogDescription>Cambia el nombre o la categoría. El archivo no se modifica.</DialogDescription>
          </DialogHeader>

          {foto?.urlMiniatura && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={foto.urlMiniatura} alt="" className="h-40 w-full rounded-md object-cover" />
          )}

          <div className="grid gap-2">
            <Label htmlFor="editar-foto-nombre">Nombre</Label>
            <Input
              id="editar-foto-nombre"
              value={nombre}
              maxLength={MAX_NOMBRE_FOTO}
              disabled={guardando}
              onChange={(e) => setNombre(e.target.value)}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="editar-foto-categoria">Categoría</Label>
            <CategoriaSelector
              id="editar-foto-categoria"
              categorias={categorias}
              valor={categoriaId}
              onCambio={setCategoriaId}
              onCategoriaCreada={onCategoriaCreada}
              puedeCrear={puedeCrearCategoria}
              disabled={guardando}
            />
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" disabled={guardando} onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={guardando || !nombre.trim() || !categoriaId} className="gap-2">
              {guardando && <Loader2 className="h-4 w-4 animate-spin" />}
              Guardar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
