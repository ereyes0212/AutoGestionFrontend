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
import { MAX_TITULO, validarTitulo } from "@/lib/videos/reglas";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { editarTituloVideo } from "../actions";
import type { VideoFila } from "../types";

type Props = {
  video: VideoFila | null;
  onOpenChange: (abierto: boolean) => void;
  onGuardado: () => void;
};

export default function EditarTituloDialog({ video, onOpenChange, onGuardado }: Props) {
  const { toast } = useToast();
  const [titulo, setTitulo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  // Cada vez que se abre para un video, arranca con su título actual.
  useEffect(() => {
    setTitulo(video?.titulo ?? "");
    setError(null);
  }, [video]);

  const validado = validarTitulo(titulo);
  const sinCambios = validado.ok && validado.valor === video?.titulo;

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (!video) return;
    if (!validado.ok) return setError(validado.error);
    if (sinCambios) return onOpenChange(false);

    setGuardando(true);
    setError(null);
    const r = await editarTituloVideo(video.id, validado.valor);
    setGuardando(false);

    if (!r.ok) return setError(r.error);
    toast({
      title: "Título actualizado",
      description: "Las notas donde ya pegaste el código muestran el video igual; no hace falta volver a pegarlo.",
    });
    onOpenChange(false);
    onGuardado();
  }

  return (
    <Dialog open={!!video} onOpenChange={(a) => !guardando && onOpenChange(a)}>
      <DialogContent className="max-w-lg">
        <form onSubmit={guardar} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Editar título</DialogTitle>
            <DialogDescription>El título se usa en Autogestión y como descripción del reproductor.</DialogDescription>
          </DialogHeader>

          <div className="grid gap-2">
            <Label htmlFor="editar-titulo">Título</Label>
            <Input
              id="editar-titulo"
              value={titulo}
              maxLength={MAX_TITULO}
              disabled={guardando}
              autoFocus
              onChange={(e) => {
                setTitulo(e.target.value);
                setError(null);
              }}
            />
            <p className="text-right text-xs text-muted-foreground">
              {titulo.trim().length}/{MAX_TITULO}
            </p>
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" disabled={guardando} onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={guardando || !validado.ok || sinCambios} className="gap-2">
              {guardando && <Loader2 className="h-4 w-4 animate-spin" />}
              Guardar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
