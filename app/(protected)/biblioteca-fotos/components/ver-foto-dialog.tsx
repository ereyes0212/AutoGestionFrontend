"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Download, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import type { FotoFila } from "../types";
import { formatoDimensiones, formatoFecha, formatoTamano } from "./formato";

type Props = {
  foto: FotoFila | null;
  onOpenChange: (abierto: boolean) => void;
};

export default function VerFotoDialog({ foto, onOpenChange }: Props) {
  const [cargada, setCargada] = useState(false);

  useEffect(() => setCargada(false), [foto?.id]);

  const dimensiones = foto ? formatoDimensiones(foto.ancho, foto.alto) : null;

  return (
    <Dialog open={!!foto} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl">
        {foto && (
          <>
            <DialogHeader>
              <DialogTitle className="pr-6 leading-snug">{foto.nombre}</DialogTitle>
              <DialogDescription>
                {foto.categoria} · {foto.creador} · {formatoFecha(foto.creadoAt)}
              </DialogDescription>
            </DialogHeader>

            <div className="relative flex min-h-[200px] items-center justify-center overflow-hidden rounded-md bg-muted">
              {/* Primero la miniatura (ya está en caché) y encima la foto completa cuando termina de cargar. */}
              {foto.urlMiniatura && !cargada && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={foto.urlMiniatura} alt="" className="max-h-[70vh] w-auto object-contain blur-[1px]" />
              )}
              {foto.urlOriginal && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={foto.urlOriginal}
                  alt={foto.nombre}
                  onLoad={() => setCargada(true)}
                  className={cargada ? "max-h-[70vh] w-auto object-contain" : "absolute h-0 w-0 opacity-0"}
                />
              )}
              {!cargada && (
                <span className="absolute bottom-2 right-2 flex items-center gap-1 rounded bg-background/80 px-2 py-1 text-xs text-muted-foreground">
                  <Loader2 className="h-3 w-3 animate-spin" /> Cargando foto completa…
                </span>
              )}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-muted-foreground">
                {formatoTamano(foto.tamanoBytes)}
                {dimensiones && ` · ${dimensiones} px`} · {foto.nombreOriginal}
              </p>
              <Button asChild className="gap-2">
                <a href={foto.urlDescarga} download>
                  <Download className="h-4 w-4" /> Descargar
                </a>
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
