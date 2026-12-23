"use client";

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
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { puedeGestionarFoto } from "@/lib/fotos/reglas";
import { cn } from "@/lib/utils";
import { Download, ImageOff, ImagePlus, Loader2, Pencil, Search, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { buscarFotos, eliminarFoto, listarCategoriasFoto } from "../actions";
import type { CategoriaFotoOpcion, FotoFila, PaginaFotos } from "../types";
import EditarFotoDialog from "./editar-foto-dialog";
import { formatoFecha } from "./formato";
import SubirFotoDialog from "./subir-foto-dialog";
import VerFotoDialog from "./ver-foto-dialog";

type Props = {
  categoriasIniciales: CategoriaFotoOpcion[];
  paginaInicial: PaginaFotos | null;
  errorInicial: string | null;
  idEmpleado: string;
  puedeSubir: boolean;
  puedeEliminar: boolean;
};

const TODAS = "todas";
const ESPERA_BUSQUEDA_MS = 350;

function ordenarCategorias(categorias: CategoriaFotoOpcion[]) {
  return [...categorias].sort((a, b) => a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" }));
}

export default function FotosClient({
  categoriasIniciales,
  paginaInicial,
  errorInicial,
  idEmpleado,
  puedeSubir,
  puedeEliminar,
}: Props) {
  const { toast } = useToast();
  const [categorias, setCategorias] = useState(categoriasIniciales);
  const [texto, setTexto] = useState("");
  const [categoriaFiltro, setCategoriaFiltro] = useState("");
  const [fotos, setFotos] = useState<FotoFila[]>(paginaInicial?.fotos ?? []);
  const [total, setTotal] = useState(paginaInicial?.total ?? 0);
  const [pagina, setPagina] = useState(paginaInicial?.pagina ?? 1);
  const [error, setError] = useState<string | null>(errorInicial);
  const [buscando, setBuscando] = useState(false);
  const [cargandoMas, setCargandoMas] = useState(false);

  const [subirAbierto, setSubirAbierto] = useState(false);
  const [fotoVer, setFotoVer] = useState<FotoFila | null>(null);
  const [fotoEditar, setFotoEditar] = useState<FotoFila | null>(null);
  const [fotoEliminar, setFotoEliminar] = useState<FotoFila | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);

  // Solo se aplica la respuesta de la última búsqueda (si el usuario sigue escribiendo, las anteriores se descartan).
  const ultimaBusqueda = useRef(0);
  const primeraCarga = useRef(true);

  const buscar = useCallback(async (filtros: { texto: string; categoriaId: string }, paginaPedida = 1) => {
    const n = ++ultimaBusqueda.current;
    if (paginaPedida === 1) setBuscando(true);
    else setCargandoMas(true);

    let r: Awaited<ReturnType<typeof buscarFotos>>;
    try {
      r = await buscarFotos({ ...filtros, pagina: paginaPedida });
    } catch (e) {
      console.error("No se pudo buscar fotos", e);
      r = { ok: false, error: "No se pudo conectar con el servidor. Intenta de nuevo." };
    }
    if (n !== ultimaBusqueda.current) return;

    setBuscando(false);
    setCargandoMas(false);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    setError(null);
    setTotal(r.data.total);
    setPagina(r.data.pagina);
    setFotos((actuales) => {
      if (paginaPedida === 1) return r.data.fotos;
      const ids = new Set(actuales.map((f) => f.id));
      return [...actuales, ...r.data.fotos.filter((f) => !ids.has(f.id))];
    });
  }, []);

  // Busca al escribir (con una pequeña espera) o al cambiar de categoría.
  useEffect(() => {
    if (primeraCarga.current) {
      primeraCarga.current = false;
      return;
    }
    const t = setTimeout(() => buscar({ texto, categoriaId: categoriaFiltro }), ESPERA_BUSQUEDA_MS);
    return () => clearTimeout(t);
  }, [texto, categoriaFiltro, buscar]);

  const actualizarCategorias = useCallback(async () => {
    try {
      setCategorias(await listarCategoriasFoto());
    } catch (e) {
      console.error("No se pudo refrescar la lista de categorías", e);
    }
  }, []);

  function agregarCategoria(categoria: CategoriaFotoOpcion) {
    setCategorias((actuales) =>
      actuales.some((c) => c.id === categoria.id) ? actuales : ordenarCategorias([...actuales, categoria]),
    );
  }

  function refrescarTodo() {
    buscar({ texto, categoriaId: categoriaFiltro });
    actualizarCategorias();
  }

  function limpiarFiltros() {
    setTexto("");
    setCategoriaFiltro("");
  }

  const puedeGestionar = (f: FotoFila) =>
    puedeGestionarFoto({ puedeSubir, puedeEliminar, esCreador: f.creadorEmpleadoId === idEmpleado });

  async function confirmarEliminar() {
    if (!fotoEliminar) return;
    const f = fotoEliminar;
    setFotoEliminar(null);
    setOcupado(f.id);
    const r = await eliminarFoto(f.id);
    setOcupado(null);
    if (!r.ok) {
      toast({ title: "No se pudo eliminar", description: r.error, variant: "destructive" });
      return;
    }
    toast({ title: "Foto eliminada" });
    setFotos((actuales) => actuales.filter((x) => x.id !== f.id));
    setTotal((t) => Math.max(0, t - 1));
    actualizarCategorias();
  }

  const hayFiltros = !!texto.trim() || !!categoriaFiltro;
  const quedanMas = fotos.length < total;

  return (
    <div className="rounded-md border p-4">
      {/* Buscador */}
      <div className="flex flex-col gap-2 pb-3 md:flex-row md:items-center">
        <div className="relative w-full md:max-w-sm">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Buscar por nombre o categoría"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            className="pl-8"
            aria-label="Buscar fotos por nombre o categoría"
          />
        </div>
        <Select value={categoriaFiltro || TODAS} onValueChange={(v) => setCategoriaFiltro(v === TODAS ? "" : v)}>
          <SelectTrigger className="w-full md:w-60" aria-label="Filtrar por categoría">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={TODAS}>Todas las categorías</SelectItem>
            {categorias.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.nombre} ({c.cantidad})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {hayFiltros && (
          <Button variant="ghost" onClick={limpiarFiltros} className="gap-1">
            <X className="h-4 w-4" /> Limpiar
          </Button>
        )}
        {puedeSubir && (
          <Button onClick={() => setSubirAbierto(true)} className="w-full gap-2 md:ml-auto md:w-auto">
            <ImagePlus className="h-4 w-4" /> Subir foto
          </Button>
        )}
      </div>

      <p className="flex items-center gap-2 pb-3 text-sm text-muted-foreground" aria-live="polite">
        {buscando && <Loader2 className="h-4 w-4 animate-spin" />}
        {total === 1 ? "1 foto" : `${total} fotos`}
        {hayFiltros && " encontradas"}
      </p>

      {error && <p className="pb-3 text-sm text-destructive">{error}</p>}

      {/* Cuadrícula */}
      {fotos.length ? (
        <div
          className={cn(
            "grid grid-cols-2 gap-3 transition-opacity sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6",
            buscando && "opacity-60",
          )}
        >
          {fotos.map((f) => (
            <Card key={f.id} className="flex flex-col overflow-hidden">
              <button
                type="button"
                onClick={() => setFotoVer(f)}
                className="group relative aspect-[4/3] overflow-hidden bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={`Ver ${f.nombre}`}
              >
                {f.urlMiniatura ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={f.urlMiniatura}
                    alt={f.nombre}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                ) : (
                  <ImageOff className="mx-auto h-8 w-8 text-muted-foreground" />
                )}
              </button>
              <CardContent className="flex flex-1 flex-col gap-1.5 p-3">
                <p className="line-clamp-2 text-sm font-medium leading-snug" title={f.nombre}>
                  {f.nombre}
                </p>
                <button
                  type="button"
                  onClick={() => setCategoriaFiltro(f.categoriaId)}
                  className="w-fit rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground hover:bg-secondary/80"
                  title={`Ver solo fotos de ${f.categoria}`}
                >
                  {f.categoria}
                </button>
                <p className="truncate text-xs text-muted-foreground" title={`${f.creador} · ${formatoFecha(f.creadoAt)}`}>
                  {f.creador} · {formatoFecha(f.creadoAt)}
                </p>
                <div className="mt-auto flex gap-2 pt-1.5">
                  <Button asChild size="sm" className="flex-1 gap-1">
                    <a href={f.urlDescarga} download>
                      <Download className="h-4 w-4" /> Descargar
                    </a>
                  </Button>
                  {puedeGestionar(f) && (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={ocupado === f.id}
                        onClick={() => setFotoEditar(f)}
                        aria-label={`Editar ${f.nombre}`}
                        title="Editar"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={ocupado === f.id}
                        onClick={() => setFotoEliminar(f)}
                        aria-label={`Eliminar ${f.nombre}`}
                        title="Eliminar"
                      >
                        {ocupado === f.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                      </Button>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        !buscando && (
          <div className="flex flex-col items-center gap-3 py-16 text-center text-sm text-muted-foreground">
            <ImageOff className="h-10 w-10" />
            {hayFiltros ? (
              <>
                <p>No se encontraron fotos con esos filtros.</p>
                <Button variant="outline" size="sm" onClick={limpiarFiltros}>
                  Limpiar filtros
                </Button>
              </>
            ) : (
              <>
                <p>Todavía no hay fotos en la biblioteca.</p>
                {puedeSubir && (
                  <Button size="sm" onClick={() => setSubirAbierto(true)} className="gap-2">
                    <ImagePlus className="h-4 w-4" /> Subir la primera
                  </Button>
                )}
              </>
            )}
          </div>
        )
      )}

      {quedanMas && (
        <div className="flex justify-center pt-4">
          <Button
            variant="outline"
            disabled={cargandoMas || buscando}
            onClick={() => buscar({ texto, categoriaId: categoriaFiltro }, pagina + 1)}
            className="gap-2"
          >
            {cargandoMas && <Loader2 className="h-4 w-4 animate-spin" />}
            Cargar más ({total - fotos.length} restantes)
          </Button>
        </div>
      )}

      <SubirFotoDialog
        abierto={subirAbierto}
        onOpenChange={setSubirAbierto}
        categorias={categorias}
        categoriaInicial={categoriaFiltro}
        onCategoriaCreada={agregarCategoria}
        onSubida={refrescarTodo}
      />
      <VerFotoDialog foto={fotoVer} onOpenChange={(a) => !a && setFotoVer(null)} />
      <EditarFotoDialog
        foto={fotoEditar}
        onOpenChange={(a) => !a && setFotoEditar(null)}
        categorias={categorias}
        puedeCrearCategoria={puedeSubir}
        onCategoriaCreada={agregarCategoria}
        onGuardada={refrescarTodo}
      />

      <AlertDialog open={!!fotoEliminar} onOpenChange={(a) => !a && setFotoEliminar(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar esta foto?</AlertDialogTitle>
            <AlertDialogDescription>
              Se borra de la biblioteca de forma permanente &quot;{fotoEliminar?.nombre}&quot;. Las copias que otros ya
              descargaron no se ven afectadas.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmarEliminar}>Eliminar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
