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
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import {
  ACEPTA_FOTOS,
  esTipoFoto,
  MAX_BYTES_FOTO,
  MAX_MB_FOTO,
  MAX_NOMBRE_FOTO,
  MENSAJE_LIMITE,
  MENSAJE_TIPO,
  validarNombreFoto,
} from "@/lib/fotos/reglas";
import { Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { CategoriaFotoOpcion } from "../types";
import CategoriaSelector from "./categoria-selector";
import { formatoDimensiones, formatoTamano } from "./formato";
import { leerFoto, type FotoLeida } from "./miniatura";

type Props = {
  abierto: boolean;
  onOpenChange: (abierto: boolean) => void;
  categorias: CategoriaFotoOpcion[];
  /** Categoría que se propone al abrir (la del filtro actual, si hay). */
  categoriaInicial: string;
  onCategoriaCreada: (categoria: CategoriaFotoOpcion) => void;
  onSubida: () => void;
};

type Seleccion = { archivo: File; leida: FotoLeida; vistaPrevia: string };

/**
 * Envía la foto a /api/fotos/subir (el servidor la guarda en S3), igual que los videos: cuerpo
 * crudo y datos en cabeceras. El cuerpo es la miniatura seguida de la foto original.
 * Se usa XMLHttpRequest para poder mostrar el progreso de la subida.
 */
function enviarFoto(
  datos: { archivo: File; leida: FotoLeida; nombre: string; categoriaId: string },
  onProgreso: (cargado: number, total: number) => void,
  xhrRef: React.MutableRefObject<XMLHttpRequest | null>,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhrRef.current = xhr;
    xhr.open("POST", "/api/fotos/subir");
    xhr.setRequestHeader("Content-Type", "application/octet-stream");
    xhr.setRequestHeader("X-Foto-Nombre", encodeURIComponent(datos.nombre));
    xhr.setRequestHeader("X-Foto-Archivo", encodeURIComponent(datos.archivo.name));
    xhr.setRequestHeader("X-Foto-Categoria", datos.categoriaId);
    xhr.setRequestHeader("X-Foto-Miniatura-Bytes", String(datos.leida.miniatura.size));
    xhr.setRequestHeader("X-Foto-Ancho", String(datos.leida.ancho));
    xhr.setRequestHeader("X-Foto-Alto", String(datos.leida.alto));
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgreso(e.loaded, e.total);
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve();
      let mensaje = `No se pudo subir la foto (HTTP ${xhr.status})`;
      try {
        mensaje = JSON.parse(xhr.responseText).error ?? mensaje;
      } catch {
        if (xhr.status === 413) mensaje = "El servidor rechazó el archivo por tamaño";
      }
      reject(new Error(mensaje));
    };
    xhr.onerror = () => reject(new Error("Error de red al subir la foto"));
    xhr.onabort = () => reject(new Error("Subida cancelada"));
    xhr.send(new Blob([datos.leida.miniatura, datos.archivo]));
  });
}

export default function SubirFotoDialog({
  abierto,
  onOpenChange,
  categorias,
  categoriaInicial,
  onCategoriaCreada,
  onSubida,
}: Props) {
  const { toast } = useToast();
  const [seleccion, setSeleccion] = useState<Seleccion | null>(null);
  const [leyendo, setLeyendo] = useState(false);
  const [nombre, setNombre] = useState("");
  const [categoriaId, setCategoriaId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [progreso, setProgreso] = useState<{ cargado: number; total: number } | null>(null);
  const xhrRef = useRef<XMLHttpRequest | null>(null);
  const inputArchivo = useRef<HTMLInputElement>(null);

  // Al abrir se propone la categoría del filtro actual.
  useEffect(() => {
    if (abierto) setCategoriaId((actual) => actual || categoriaInicial);
  }, [abierto, categoriaInicial]);

  // Libera la vista previa cuando cambia la foto elegida o se cierra el diálogo.
  useEffect(() => {
    const url = seleccion?.vistaPrevia;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [seleccion]);

  function limpiarArchivo() {
    setSeleccion(null);
    if (inputArchivo.current) inputArchivo.current.value = "";
  }

  function reiniciar() {
    limpiarArchivo();
    setNombre("");
    setCategoriaId("");
    setError(null);
    setProgreso(null);
  }

  function cambiarAbierto(valor: boolean) {
    if (!valor && subiendo) {
      xhrRef.current?.abort();
      return;
    }
    if (!valor) reiniciar();
    onOpenChange(valor);
  }

  async function elegirArchivo(archivo: File | null) {
    setError(null);
    limpiarArchivo();
    if (!archivo) return;
    if (archivo.size > MAX_BYTES_FOTO) return setError(`${MENSAJE_LIMITE} (esta pesa ${formatoTamano(archivo.size)}).`);
    if (!esTipoFoto(archivo.type)) return setError(`${MENSAJE_TIPO}.`);

    setLeyendo(true);
    try {
      const leida = await leerFoto(archivo);
      setSeleccion({ archivo, leida, vistaPrevia: URL.createObjectURL(leida.miniatura) });
      setNombre((actual) => actual.trim() || archivo.name.replace(/\.[^.]+$/, "").slice(0, MAX_NOMBRE_FOTO));
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo leer la foto.");
      if (inputArchivo.current) inputArchivo.current.value = "";
    } finally {
      setLeyendo(false);
    }
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!seleccion) return;
    const nombreValido = validarNombreFoto(nombre);
    if (!nombreValido.ok) return setError(nombreValido.error);
    if (!categoriaId) return setError("Elige una categoría");

    setError(null);
    setSubiendo(true);
    setProgreso({ cargado: 0, total: seleccion.archivo.size });
    try {
      await enviarFoto(
        { archivo: seleccion.archivo, leida: seleccion.leida, nombre: nombreValido.valor, categoriaId },
        (cargado, total) => setProgreso({ cargado, total }),
        xhrRef,
      );
      toast({ title: "Foto subida", description: `"${nombreValido.valor}" ya está en la biblioteca.` });
      reiniciar();
      onOpenChange(false);
      onSubida();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo subir la foto");
      setProgreso(null);
    } finally {
      xhrRef.current = null;
      setSubiendo(false);
    }
  }

  const porcentaje = progreso ? Math.round((progreso.cargado / Math.max(progreso.total, 1)) * 100) : 0;
  const guardando = subiendo && porcentaje >= 100;
  const dimensiones = seleccion ? formatoDimensiones(seleccion.leida.ancho, seleccion.leida.alto) : null;

  return (
    <Dialog open={abierto} onOpenChange={cambiarAbierto}>
      <DialogContent className="max-w-lg">
        <form onSubmit={enviar} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Subir foto</DialogTitle>
            <DialogDescription>JPG, PNG o WebP de máximo {MAX_MB_FOTO} MB.</DialogDescription>
          </DialogHeader>

          <div className="grid gap-2">
            <Label htmlFor="foto-archivo">Foto</Label>
            <Input
              id="foto-archivo"
              ref={inputArchivo}
              type="file"
              accept={ACEPTA_FOTOS}
              disabled={subiendo || leyendo}
              onChange={(e) => elegirArchivo(e.target.files?.[0] ?? null)}
            />
            {leyendo && (
              <p className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="h-3 w-3 animate-spin" /> Leyendo la foto…
              </p>
            )}
            {seleccion && (
              <div className="flex items-center gap-3 rounded-md border p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={seleccion.vistaPrevia} alt="" className="h-20 w-28 rounded object-cover" />
                <div className="min-w-0 text-xs text-muted-foreground">
                  <p className="truncate font-medium text-foreground" title={seleccion.archivo.name}>
                    {seleccion.archivo.name}
                  </p>
                  <p>
                    {formatoTamano(seleccion.archivo.size)}
                    {dimensiones && ` · ${dimensiones} px`}
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="grid gap-2">
            <Label htmlFor="foto-nombre">Nombre</Label>
            <Input
              id="foto-nombre"
              value={nombre}
              maxLength={MAX_NOMBRE_FOTO}
              disabled={subiendo}
              placeholder="Ej. Estadio Nacional lleno en la final"
              onChange={(e) => setNombre(e.target.value)}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="foto-categoria">Categoría</Label>
            <CategoriaSelector
              id="foto-categoria"
              categorias={categorias}
              valor={categoriaId}
              onCambio={setCategoriaId}
              onCategoriaCreada={onCategoriaCreada}
              puedeCrear
              disabled={subiendo}
            />
          </div>

          {progreso && (
            <div className="grid gap-1">
              <Progress value={porcentaje} />
              <p className="text-xs text-muted-foreground">
                {guardando
                  ? "Guardando la foto…"
                  : `Subiendo… ${porcentaje}% (${formatoTamano(progreso.cargado)} de ${formatoTamano(progreso.total)})`}
              </p>
            </div>
          )}

          {error && <p className="text-sm text-destructive">{error}</p>}

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => cambiarAbierto(false)}>
              {subiendo ? "Cancelar subida" : "Cerrar"}
            </Button>
            <Button
              type="submit"
              disabled={subiendo || leyendo || !seleccion || !nombre.trim() || !categoriaId}
              className="gap-2"
            >
              {subiendo && <Loader2 className="h-4 w-4 animate-spin" />}
              {subiendo ? "Subiendo…" : "Subir foto"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
