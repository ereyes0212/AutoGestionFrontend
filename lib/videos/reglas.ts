// Reglas del módulo de videos compartidas por el servidor y el navegador.
// Sin dependencias de servidor: lo importan también los componentes "use client".

/** Tamaño máximo del archivo que sube el periodista. */
export const MAX_MB_VIDEO = 20;
export const MAX_BYTES_VIDEO = MAX_MB_VIDEO * 1024 * 1024;
export const MENSAJE_LIMITE = `El video no puede pesar más de ${MAX_MB_VIDEO} MB`;

export const MAX_TITULO = 200;

export type ResultadoTitulo = { ok: true; valor: string } | { ok: false; error: string };

/** Título obligatorio, sin espacios sobrantes y de máximo MAX_TITULO caracteres. */
export function validarTitulo(titulo: unknown): ResultadoTitulo {
  const valor = typeof titulo === "string" ? titulo.trim().replace(/\s+/g, " ") : "";
  if (!valor) return { ok: false, error: "El título es obligatorio" };
  if (valor.length > MAX_TITULO) return { ok: false, error: `El título admite máximo ${MAX_TITULO} caracteres` };
  return { ok: true, valor };
}

/**
 * Quién puede cambiar el título: quien lo subió (si tiene `subir_videos`)
 * o quien tiene `eliminar_videos` (jefes), sobre cualquier video.
 */
export function puedeEditarTitulo(o: { puedeSubir: boolean; puedeEliminar: boolean; esCreador: boolean }): boolean {
  return o.puedeEliminar || (o.puedeSubir && o.esCreador);
}
