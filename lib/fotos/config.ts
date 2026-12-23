import { normalizarPrefijo } from "./keys";

/** Cuánto vale la URL firmada de una miniatura o vista previa. */
export const VALIDEZ_FIRMA_SEG = 6 * 60 * 60;
/**
 * Las firmas de las vistas previas se hacen con la hora redondeada a este intervalo: la URL
 * no cambia entre búsquedas y el navegador reutiliza las imágenes que ya descargó.
 */
export const VENTANA_FIRMA_SEG = 60 * 60;
/** Cuánto vale el enlace de descarga (se genera al momento de hacer clic). */
export const VALIDEZ_DESCARGA_SEG = 5 * 60;

/** Encabezado de caché de los archivos en S3 (nunca cambian para un mismo id). */
export const CACHE_INMUTABLE = "private, max-age=31536000, immutable";

/** Bucket y carpeta de las fotos. Por defecto: el bucket privado actual, carpeta "fotos". */
export function getFotosBucketConfig(): { bucket: string; prefix: string } {
  const bucket = process.env.AWS_FOTOS_BUCKET ?? process.env.AWS_PRIVATE_BUCKET;
  if (!bucket) throw new Error("Falta la variable de entorno AWS_FOTOS_BUCKET o AWS_PRIVATE_BUCKET");

  const prefix = normalizarPrefijo(process.env.AWS_FOTOS_PREFIX ?? "fotos");
  if (!prefix) throw new Error("AWS_FOTOS_PREFIX no puede estar vacío: las fotos deben ir en su propia carpeta");

  return { bucket, prefix };
}
