// Claves de S3 de la biblioteca de fotos. Funciones puras.
//
// Todo el bucket es PRIVADO; el navegador lee las fotos con URLs firmadas temporales. Estructura:
//   {prefix}/originales/{id}.{jpg|png|webp}   ← archivo tal como lo subió el periodista
//   {prefix}/miniaturas/{id}.jpg              ← vista previa que genera el navegador al subir

import { TIPOS_FOTO, type TipoFoto } from "./reglas";

export const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function esIdValido(id: unknown): id is string {
  return typeof id === "string" && UUID_REGEX.test(id);
}

export function normalizarPrefijo(prefijo: string): string {
  return prefijo.trim().replace(/^\/+|\/+$/g, "");
}

function unir(...partes: string[]): string {
  return partes.map(normalizarPrefijo).filter(Boolean).join("/");
}

export function claveOriginalFoto(prefijo: string, id: string, tipo: TipoFoto): string {
  return unir(prefijo, "originales", `${id}.${TIPOS_FOTO[tipo]}`);
}

export function claveMiniaturaFoto(prefijo: string, id: string): string {
  return unir(prefijo, "miniaturas", `${id}.jpg`);
}
