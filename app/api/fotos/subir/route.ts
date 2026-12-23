// Subida a la biblioteca de fotos: navegador → este servidor → S3 (mismo patrón que videos y
// facturas, sin CORS en el bucket).
//
// El navegador manda un multipart/form-data con:
//   archivo     la foto original (JPG, PNG o WebP, máx. MAX_MB_FOTO)
//   miniatura   JPEG chico que genera el navegador para la cuadrícula
//   nombre, categoriaId, ancho, alto
// y la cabecera X-Foto-Subida: 1 (un formulario HTML de otro sitio no puede enviarla).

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
  validarNombreFoto,
} from "@/lib/fotos/reglas";
import { borrarObjetos, subirObjeto } from "@/lib/fotos/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Margen para los campos de texto y los separadores del multipart. */
const MARGEN_FORMULARIO = 64 * 1024;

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

/** Archivo del formulario (sin `instanceof`: la clase File puede venir de otro módulo de undici). */
function esArchivo(valor: FormDataEntryValue | null): valor is File {
  return typeof valor === "object" && valor !== null && typeof (valor as Blob).arrayBuffer === "function";
}

function dimension(valor: FormDataEntryValue | null): number | null {
  const n = typeof valor === "string" ? Number.parseInt(valor, 10) : NaN;
  return Number.isInteger(n) && n > 0 && n <= 100_000 ? n : null;
}

export async function POST(req: Request) {
  const [session, permisos] = await Promise.all([getSession(), getSessionPermisos()]);
  if (!session?.IdEmpleado) return error(401, "No autenticado");
  if (!permisos?.includes("subir_fotos")) return error(403, "No tienes permiso para subir fotos");
  if (!esMismoOrigen(req) || req.headers.get("x-foto-subida") !== "1") return error(403, "Origen no permitido");

  const declarado = Number(req.headers.get("content-length"));
  if (!Number.isFinite(declarado) || declarado <= 0) return error(411, "Falta el tamaño del archivo");
  if (declarado > MAX_BYTES_FOTO + MAX_BYTES_MINIATURA + MARGEN_FORMULARIO) return error(413, MENSAJE_LIMITE);

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return error(400, "No se pudo leer el formulario");
  }

  const archivo = form.get("archivo");
  const miniatura = form.get("miniatura");
  if (!esArchivo(archivo) || archivo.size === 0) return error(400, "No se recibió la foto");
  if (archivo.size > MAX_BYTES_FOTO) return error(413, MENSAJE_LIMITE);
  if (!esArchivo(miniatura) || miniatura.size === 0) return error(400, "No se recibió la vista previa");
  if (miniatura.size > MAX_BYTES_MINIATURA) return error(413, "La vista previa es demasiado grande");

  const nombre = validarNombreFoto(form.get("nombre"));
  if (!nombre.ok) return error(400, nombre.error);

  const categoriaId = form.get("categoriaId");
  if (!esIdValido(categoriaId)) return error(400, "Elige una categoría");

  const bytesFoto = Buffer.from(await archivo.arrayBuffer());
  const tipo = detectarTipoImagen(bytesFoto);
  if (!tipo) return error(415, MENSAJE_TIPO);

  const bytesMiniatura = Buffer.from(await miniatura.arrayBuffer());
  if (detectarTipoImagen(bytesMiniatura) !== "image/jpeg") return error(400, "La vista previa no es válida");

  const categoria = await prisma.categoriaFoto.findUnique({ where: { id: categoriaId }, select: { id: true } });
  if (!categoria) return error(400, "La categoría ya no existe. Recarga la página.");

  const nombreOriginal = (archivo.name?.trim() || "foto").slice(0, 255);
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
        ancho: dimension(form.get("ancho")),
        alto: dimension(form.get("alto")),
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
