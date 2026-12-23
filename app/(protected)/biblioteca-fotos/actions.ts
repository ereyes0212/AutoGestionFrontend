"use server";

// La subida del archivo está en app/api/fotos/subir/route.ts y la descarga en
// app/api/fotos/[id]/descargar/route.ts (navegador → servidor → S3).

import { randomUUID } from "node:crypto";
import { getSession, getSessionPermisos, type UsuarioSesion } from "@/auth";
import { Prisma } from "@/lib/generated/prisma";
import { prisma } from "@/lib/prisma";
import { esIdValido } from "@/lib/fotos/keys";
import {
  FOTOS_POR_PAGINA,
  palabrasBusqueda,
  puedeGestionarFoto,
  validarNombreCategoria,
  validarNombreFoto,
} from "@/lib/fotos/reglas";
import { borrarObjetos, firmarVistaPrevia, olvidarFirmas } from "@/lib/fotos/storage";
import type { CategoriaFotoOpcion, FiltrosFotos, FotoFila, PaginaFotos, Resultado } from "./types";

type Acceso =
  | { ok: false; error: string }
  | { ok: true; session: UsuarioSesion; permisos: string[] };

async function exigirPermiso(permiso: string): Promise<Acceso> {
  const [session, permisos] = await Promise.all([getSession(), getSessionPermisos()]);
  if (!session?.IdEmpleado) return { ok: false, error: "No autenticado" };
  if (!permisos?.includes(permiso)) return { ok: false, error: "No tienes permiso para esta acción" };
  return { ok: true, session, permisos };
}

function errorInterno(contexto: string, e: unknown): { ok: false; error: string } {
  console.error(`[fotos] ${contexto}:`, e);
  // Los errores de configuración (variables de AWS faltantes) se muestran tal cual para poder corregirlos.
  const mensaje = e instanceof Error ? e.message : "";
  if (/^(Falta la variable|En desarrollo debes configurar|AWS_FOTOS_PREFIX)/.test(mensaje)) {
    return { ok: false, error: mensaje };
  }
  return { ok: false, error: "Ocurrió un error inesperado. Intenta de nuevo." };
}

async function firmarSinFallar(clave: string): Promise<string | null> {
  try {
    return await firmarVistaPrevia(clave);
  } catch (e) {
    console.error("[fotos] no se pudo firmar la vista previa:", e);
    return null;
  }
}

// ─── Categorías ──────────────────────────────────────────────────────────────

export async function listarCategoriasFoto(): Promise<CategoriaFotoOpcion[]> {
  const acceso = await exigirPermiso("ver_fotos");
  if (!acceso.ok) return [];

  const categorias = await prisma.categoriaFoto.findMany({
    orderBy: { nombre: "asc" },
    select: { id: true, nombre: true, _count: { select: { fotos: true } } },
  });
  return categorias.map((c) => ({ id: c.id, nombre: c.nombre, cantidad: c._count.fotos }));
}

export async function crearCategoriaFoto(nombre: string): Promise<Resultado<CategoriaFotoOpcion>> {
  const acceso = await exigirPermiso("subir_fotos");
  if (!acceso.ok) return { ok: false, error: acceso.error };

  const validado = validarNombreCategoria(nombre);
  if (!validado.ok) return { ok: false, error: validado.error };

  try {
    // El índice único no distingue mayúsculas ni tildes: "Política" y "politica" son la misma.
    const existente = await prisma.categoriaFoto.findFirst({ where: { nombre: validado.valor }, select: { nombre: true } });
    if (existente) return { ok: false, error: `Ya existe la categoría "${existente.nombre}"` };

    const categoria = await prisma.categoriaFoto.create({
      data: { id: randomUUID(), nombre: validado.valor, creadorEmpleadoId: acceso.session.IdEmpleado },
    });
    return { ok: true, data: { id: categoria.id, nombre: categoria.nombre, cantidad: 0 } };
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { ok: false, error: "Ya existe una categoría con ese nombre" };
    }
    return errorInterno("crearCategoriaFoto", e);
  }
}

// ─── Buscar ──────────────────────────────────────────────────────────────────

export async function buscarFotos(filtros: FiltrosFotos = {}): Promise<Resultado<PaginaFotos>> {
  const acceso = await exigirPermiso("ver_fotos");
  if (!acceso.ok) return { ok: false, error: acceso.error };

  const pagina = Number.isInteger(filtros.pagina) && filtros.pagina! > 0 ? filtros.pagina! : 1;
  const categoriaId = filtros.categoriaId && esIdValido(filtros.categoriaId) ? filtros.categoriaId : undefined;
  const palabras = palabrasBusqueda(filtros.texto);

  // Cada palabra debe aparecer en el nombre de la foto o en el de su categoría
  // (la columna usa utf8mb4_unicode_ci: no distingue mayúsculas ni tildes).
  const where: Prisma.FotoWhereInput = {
    ...(categoriaId ? { categoriaId } : {}),
    ...(palabras.length
      ? {
          AND: palabras.map((p) => ({
            OR: [{ nombre: { contains: p } }, { categoria: { nombre: { contains: p } } }],
          })),
        }
      : {}),
  };

  try {
    const [fotos, total] = await prisma.$transaction([
      prisma.foto.findMany({
        where,
        orderBy: [{ creadoAt: "desc" }, { id: "desc" }],
        skip: (pagina - 1) * FOTOS_POR_PAGINA,
        take: FOTOS_POR_PAGINA,
        include: {
          categoria: { select: { nombre: true } },
          creador: { select: { nombre: true, apellido: true } },
        },
      }),
      prisma.foto.count({ where }),
    ]);

    const filas: FotoFila[] = await Promise.all(
      fotos.map(async (f) => ({
        id: f.id,
        nombre: f.nombre,
        categoriaId: f.categoriaId,
        categoria: f.categoria.nombre,
        nombreOriginal: f.nombreOriginal,
        tipoMime: f.tipoMime,
        tamanoBytes: f.tamanoBytes,
        ancho: f.ancho,
        alto: f.alto,
        creadorEmpleadoId: f.creadorEmpleadoId,
        creador: `${f.creador.nombre} ${f.creador.apellido}`.trim(),
        creadoAt: f.creadoAt.toISOString(),
        urlMiniatura: await firmarSinFallar(f.claveMiniatura),
        urlOriginal: await firmarSinFallar(f.claveOriginal),
        urlDescarga: `/api/fotos/${f.id}/descargar`,
      })),
    );

    return { ok: true, data: { fotos: filas, total, pagina, porPagina: FOTOS_POR_PAGINA } };
  } catch (e) {
    return errorInterno("buscarFotos", e);
  }
}

// ─── Editar ──────────────────────────────────────────────────────────────────

async function exigirGestion(id: string): Promise<
  | { ok: false; error: string }
  | { ok: true; foto: { claveOriginal: string; claveMiniatura: string } }
> {
  const [session, permisos] = await Promise.all([getSession(), getSessionPermisos()]);
  if (!session?.IdEmpleado) return { ok: false, error: "No autenticado" };
  if (!esIdValido(id)) return { ok: false, error: "Foto inválida" };

  const foto = await prisma.foto.findUnique({
    where: { id },
    select: { creadorEmpleadoId: true, claveOriginal: true, claveMiniatura: true },
  });
  if (!foto) return { ok: false, error: "Foto no encontrada" };

  const permitido = puedeGestionarFoto({
    puedeSubir: !!permisos?.includes("subir_fotos"),
    puedeEliminar: !!permisos?.includes("eliminar_fotos"),
    esCreador: foto.creadorEmpleadoId === session.IdEmpleado,
  });
  if (!permitido) return { ok: false, error: "No tienes permiso para modificar esta foto" };
  return { ok: true, foto };
}

export async function editarFoto(id: string, datos: { nombre: string; categoriaId: string }): Promise<Resultado> {
  const nombre = validarNombreFoto(datos.nombre);
  if (!nombre.ok) return { ok: false, error: nombre.error };
  if (!esIdValido(datos.categoriaId)) return { ok: false, error: "Elige una categoría" };

  try {
    const acceso = await exigirGestion(id);
    if (!acceso.ok) return { ok: false, error: acceso.error };

    const categoria = await prisma.categoriaFoto.findUnique({ where: { id: datos.categoriaId }, select: { id: true } });
    if (!categoria) return { ok: false, error: "La categoría ya no existe. Recarga la página." };

    await prisma.foto.update({ where: { id }, data: { nombre: nombre.valor, categoriaId: datos.categoriaId } });
    return { ok: true, data: undefined };
  } catch (e) {
    return errorInterno("editarFoto", e);
  }
}

// ─── Eliminar ────────────────────────────────────────────────────────────────

export async function eliminarFoto(id: string): Promise<Resultado> {
  try {
    const acceso = await exigirGestion(id);
    if (!acceso.ok) return { ok: false, error: acceso.error };

    const claves = [acceso.foto.claveOriginal, acceso.foto.claveMiniatura];
    await borrarObjetos(claves);
    await prisma.foto.delete({ where: { id } });
    olvidarFirmas(claves);
    return { ok: true, data: undefined };
  } catch (e) {
    return errorInterno("eliminarFoto", e);
  }
}
