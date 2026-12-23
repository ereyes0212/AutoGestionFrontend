// Subida a la biblioteca de fotos: navegador → este servidor → S3 (mismo patrón que videos y
// facturas, sin CORS en el bucket).
//
// El navegador envía como cuerpo crudo la miniatura seguida de la foto original, con los datos en
// cabeceras (los textos con encodeURIComponent):
//   X-Foto-Miniatura-Bytes          cuántos bytes del inicio son la miniatura (JPEG chico)
//   X-Foto-Nombre, X-Foto-Archivo   nombre en la biblioteca y nombre del archivo original
//   X-Foto-Categoria, X-Foto-Ancho, X-Foto-Alto
// Un formulario HTML de otro sitio no puede enviar esas cabeceras.

import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getSession, getSessionPermisos } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getFotosBucketConfig } from "@/lib/fotos/config";
import { claveMiniaturaFoto, claveOriginalFoto, esIdValido } from "@/lib/fotos/keys";
import {
  detectarTipoImagen,
  MAX_BYTES_FOTO,
  MAX_BYTES_MINIATURA,
  MENSAJE_LIMITE,
  MENSAJE_TIPO,
  separarCuerpoSubida,
  validarNombreFoto,
} from "@/lib/fotos/reglas";
import { borrarObjetos, subirObjeto } from "@/lib/fotos/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function error(status: number, mensaje: string) {
  return NextResponse.json({ ok: false, error: mensaje }, { status });
}

/** La petición debe venir de la propia app (defensa contra CSRF, además de la cookie Lax). */
function esMismoOrigen(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return !!host && new URL(origin).host === host;
  } catch {
    return false;
  }
}

function cabecera(req: Request, nombre: string): string | null {
  const valor = req.headers.get(nombre);
  if (valor === null) return null;
  try {
    return decodeURIComponent(valor);
  } catch {
    return "";
  }
}

function entero(valor: string | null, maximo: number): number | null {
  const n = valor && /^\d+$/.test(valor) ? Number(valor) : NaN;
  return Number.isInteger(n) && n > 0 && n <= maximo ? n : null;
}

export async function POST(req: Request) {
  const [session, permisos] = await Promise.all([getSession(), getSessionPermisos()]);
  if (!session?.IdEmpleado) return error(401, "No autenticado");
  if (!permisos?.includes("subir_fotos")) return error(403, "No tienes permiso para subir fotos");
  if (!esMismoOrigen(req)) return error(403, "Origen no permitido");

  // Cabecera obligatoria: un formulario HTML de otro sitio no puede enviarla.
  const nombreCrudo = cabecera(req, "x-foto-nombre");
  if (nombreCrudo === null) return error(400, "Falta el nombre");
  const nombre = validarNombreFoto(nombreCrudo);
  if (!nombre.ok) return error(400, nombre.error);

  const categoriaId = req.headers.get("x-foto-categoria");
  if (!esIdValido(categoriaId)) return error(400, "Elige una categoría");

  const largoMiniatura = entero(req.headers.get("x-foto-miniatura-bytes"), Number.MAX_SAFE_INTEGER);
  if (!largoMiniatura) return error(400, "No se recibió la vista previa");
  if (largoMiniatura > MAX_BYTES_MINIATURA) return error(413, "La vista previa es demasiado grande");

  const declarado = Number(req.headers.get("content-length"));
  if (!Number.isFinite(declarado) || declarado <= 0) return error(411, "Falta el tamaño del archivo");
  if (declarado - largoMiniatura > MAX_BYTES_FOTO) return error(413, MENSAJE_LIMITE);

  let cuerpo: Buffer;
  try {
    cuerpo = Buffer.from(await req.arrayBuffer());
  } catch {
    return error(400, "No se pudo recibir la foto");
  }

  const partes = separarCuerpoSubida(cuerpo, largoMiniatura);
  if (!partes) return error(400, "No se recibió la foto");
  const { miniatura: bytesMiniatura, original: bytesFoto } = partes;
  if (bytesFoto.length > MAX_BYTES_FOTO) return error(413, MENSAJE_LIMITE);

  const tipo = detectarTipoImagen(bytesFoto);
  if (!tipo) return error(415, MENSAJE_TIPO);
  if (detectarTipoImagen(bytesMiniatura) !== "image/jpeg") return error(400, "La vista previa no es válida");

  const categoria = await prisma.categoriaFoto.findUnique({ where: { id: categoriaId }, select: { id: true } });
  if (!categoria) return error(400, "La categoría ya no existe. Recarga la página.");

  const nombreOriginal = (cabecera(req, "x-foto-archivo")?.trim() || "foto").slice(0, 255);
  const id = randomUUID();
  let claves: { original: string; miniatura: string };
  try {
    const { prefix } = getFotosBucketConfig();
    claves = { original: claveOriginalFoto(prefix, id, tipo), miniatura: claveMiniaturaFoto(prefix, id) };
  } catch (e) {
    return error(500, e instanceof Error ? e.message : "Falta configurar el bucket de fotos");
  }

  try {
    await subirObjeto(claves.original, bytesFoto, tipo);
    await subirObjeto(claves.miniatura, bytesMiniatura, "image/jpeg");

    await prisma.foto.create({
      data: {
        id,
        nombre: nombre.valor,
        categoriaId,
        nombreOriginal,
        tipoMime: tipo,
        tamanoBytes: bytesFoto.length,
        ancho: entero(req.headers.get("x-foto-ancho"), 100_000),
        alto: entero(req.headers.get("x-foto-alto"), 100_000),
        claveOriginal: claves.original,
        claveMiniatura: claves.miniatura,
        creadorEmpleadoId: session.IdEmpleado,
      },
    });
    return NextResponse.json({ ok: true, id }, { status: 201 });
  } catch (e) {
    console.error(`[fotos] subida ${id} falló:`, e);
    await borrarObjetos([claves.original, claves.miniatura]).catch(() => undefined);

    const mensaje = e instanceof Error ? e.message : "";
    if (/^(Falta la variable|En desarrollo debes configurar)/.test(mensaje)) return error(500, mensaje);
    return error(500, "No se pudo guardar la foto. Intenta de nuevo.");
  }
}
