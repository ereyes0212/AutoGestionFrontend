// Descarga de una foto de la biblioteca: se valida el permiso y se redirige a una URL firmada
// de S3 (válida unos minutos) que entrega el archivo original con el nombre de la foto.
// El archivo no pasa por este servidor y el bucket sigue privado.

import { NextResponse } from "next/server";
import { getSession, getSessionPermisos } from "@/auth";
import { prisma } from "@/lib/prisma";
import { esIdValido } from "@/lib/fotos/keys";
import { contentDispositionDescarga, esTipoFoto, nombreArchivoDescarga } from "@/lib/fotos/reglas";
import { firmarDescarga } from "@/lib/fotos/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function error(status: number, mensaje: string) {
  return new NextResponse(mensaje, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const [session, permisos] = await Promise.all([getSession(), getSessionPermisos()]);
  if (!session?.IdEmpleado) return error(401, "No autenticado");
  if (!permisos?.includes("ver_fotos")) return error(403, "No tienes permiso para descargar fotos");
  if (!esIdValido(params.id)) return error(404, "Foto no encontrada");

  const foto = await prisma.foto.findUnique({
    where: { id: params.id },
    select: { nombre: true, tipoMime: true, claveOriginal: true },
  });
  if (!foto) return error(404, "Foto no encontrada");

  try {
    const tipo = esTipoFoto(foto.tipoMime) ? foto.tipoMime : "image/jpeg";
    const url = await firmarDescarga(
      foto.claveOriginal,
      contentDispositionDescarga(nombreArchivoDescarga(foto.nombre, tipo)),
    );
    return NextResponse.redirect(url, { status: 302, headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error(`[fotos] descarga ${params.id} falló:`, e);
    return error(500, "No se pudo preparar la descarga. Intenta de nuevo.");
  }
}
