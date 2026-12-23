// Reglas de la biblioteca de fotos compartidas por el servidor y el navegador.
// Sin dependencias de servidor: lo importan también los componentes "use client".

/** Tamaño máximo de la foto original. */
export const MAX_MB_FOTO = 20;
export const MAX_BYTES_FOTO = MAX_MB_FOTO * 1024 * 1024;
export const MENSAJE_LIMITE = `La foto no puede pesar más de ${MAX_MB_FOTO} MB`;

/** La miniatura la genera el navegador (JPEG, lado mayor LADO_MINIATURA px). */
export const LADO_MINIATURA = 640;
export const MAX_BYTES_MINIATURA = 1024 * 1024;

export const MAX_NOMBRE_FOTO = 200;
export const MAX_NOMBRE_CATEGORIA = 100;

/** Fotos por página en el buscador. */
export const FOTOS_POR_PAGINA = 24;

export const TIPOS_FOTO = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const;

export type TipoFoto = keyof typeof TIPOS_FOTO;

/** Valor para el atributo `accept` del input de archivo. */
export const ACEPTA_FOTOS = Object.keys(TIPOS_FOTO).join(",");

export const MENSAJE_TIPO = "Solo se aceptan fotos JPG, PNG o WebP";

export function esTipoFoto(tipo: unknown): tipo is TipoFoto {
  return typeof tipo === "string" && Object.prototype.hasOwnProperty.call(TIPOS_FOTO, tipo);
}

/**
 * Tipo real de la imagen según sus primeros bytes (no se confía en la extensión
 * ni en el Content-Type que manda el navegador).
 */
export function detectarTipoImagen(bytes: Uint8Array): TipoFoto | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && // RIFF
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50 // WEBP
  ) {
    return "image/webp";
  }
  return null;
}

/**
 * Separa el cuerpo de la subida: los primeros `largoMiniatura` bytes son la miniatura y el resto
 * es la foto original. Devuelve null si falta alguna de las dos.
 */
export function separarCuerpoSubida<T extends Uint8Array>(
  cuerpo: T,
  largoMiniatura: number,
): { miniatura: T; original: T } | null {
  if (!Number.isInteger(largoMiniatura) || largoMiniatura <= 0 || cuerpo.length <= largoMiniatura) return null;
  return {
    miniatura: cuerpo.subarray(0, largoMiniatura) as T,
    original: cuerpo.subarray(largoMiniatura) as T,
  };
}

export type ResultadoTexto = { ok: true; valor: string } | { ok: false; error: string };

function validarTexto(texto: unknown, etiqueta: string, maximo: number): ResultadoTexto {
  const valor = typeof texto === "string" ? texto.trim().replace(/\s+/g, " ") : "";
  if (!valor) return { ok: false, error: `${etiqueta} es obligatorio` };
  if (valor.length > maximo) return { ok: false, error: `${etiqueta} admite máximo ${maximo} caracteres` };
  return { ok: true, valor };
}

/** Nombre obligatorio, sin espacios sobrantes y de máximo MAX_NOMBRE_FOTO caracteres. */
export function validarNombreFoto(nombre: unknown): ResultadoTexto {
  return validarTexto(nombre, "El nombre", MAX_NOMBRE_FOTO);
}

export function validarNombreCategoria(nombre: unknown): ResultadoTexto {
  return validarTexto(nombre, "El nombre de la categoría", MAX_NOMBRE_CATEGORIA);
}

/**
 * Quién puede editar o eliminar una foto: quien la subió (si tiene `subir_fotos`)
 * o quien tiene `eliminar_fotos` (jefes), sobre cualquier foto.
 */
export function puedeGestionarFoto(o: { puedeSubir: boolean; puedeEliminar: boolean; esCreador: boolean }): boolean {
  return o.puedeEliminar || (o.puedeSubir && o.esCreador);
}

/** Palabras del buscador: cada una debe aparecer en el nombre de la foto o de su categoría. */
export function palabrasBusqueda(texto: unknown): string[] {
  if (typeof texto !== "string") return [];
  return texto
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 6)
    .map((p) => p.slice(0, 50));
}

/** Nombre de archivo para la descarga: el nombre de la foto con la extensión de su tipo. */
export function nombreArchivoDescarga(nombre: string, tipo: TipoFoto): string {
  const base =
    nombre
      .replace(/[\u0000-\u001f\u007f\\/:*?"<>|]+/g, " ")
      .replace(/\s+/g, " ")
      .replace(/^[.\s]+/, "") // sin puntos al inicio (archivos ocultos / "..")
      .slice(0, 150)
      .replace(/[.\s]+$/, "") || "foto"; // Windows no admite punto ni espacio al final
  return `${base}.${TIPOS_FOTO[tipo]}`;
}

/**
 * Cabecera Content-Disposition para forzar la descarga. Lleva un nombre ASCII
 * (navegadores viejos) y el nombre real en UTF-8 (RFC 6266 / RFC 5987).
 */
export function contentDispositionDescarga(nombreArchivo: string): string {
  const ascii =
    nombreArchivo
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^\x20-\x7e]/g, "_")
      .replace(/["\\]/g, "_") || "foto";
  const utf8 = encodeURIComponent(nombreArchivo).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return `attachment; filename="${ascii}"; filename*=UTF-8''${utf8}`;
}
