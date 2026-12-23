import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, type S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getS3Client } from "@/lib/aws/s3";
import { CACHE_INMUTABLE, getFotosBucketConfig, VALIDEZ_DESCARGA_SEG, VALIDEZ_FIRMA_SEG } from "./config";

// Un solo cliente: evita pedir credenciales en cada búsqueda.
let cliente: S3Client | null = null;
function getCliente(): S3Client {
  return (cliente ??= getS3Client());
}

export async function subirObjeto(clave: string, cuerpo: Buffer, contentType: string): Promise<void> {
  const { bucket } = getFotosBucketConfig();
  await getCliente().send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: clave,
      Body: cuerpo,
      ContentLength: cuerpo.length,
      ContentType: contentType,
      CacheControl: CACHE_INMUTABLE,
    }),
  );
}

/** Borra objetos; los que no existen se ignoran. */
export async function borrarObjetos(claves: string[]): Promise<void> {
  const { bucket } = getFotosBucketConfig();
  for (const clave of claves) {
    await getCliente().send(new DeleteObjectCommand({ Bucket: bucket, Key: clave }));
  }
}

/**
 * Segundos que puede durar una firma. Una URL firmada deja de servir cuando vencen las credenciales
 * con que se firmó: con llaves fijas duran `maximo`; con credenciales temporales (rol de la
 * instancia) se acorta a lo que les quede, con 5 min de margen.
 */
async function validezFirmaSeg(maximo: number): Promise<number> {
  const credenciales = await getCliente().config.credentials();
  const vence = credenciales.expiration?.getTime();
  if (!vence) return maximo;
  const restante = Math.floor((vence - Date.now()) / 1000) - 5 * 60;
  return Math.max(60, Math.min(maximo, restante));
}

// ─── Vistas previas (miniatura y foto completa) ──────────────────────────────

// Se reutiliza la misma URL mientras le quede al menos 1 h: así el navegador no vuelve a
// descargar las miniaturas en cada búsqueda.
const REUTILIZAR_SI_QUEDAN_MS = 60 * 60 * 1000;
const MAX_FIRMAS_EN_MEMORIA = 5000;
const firmas = new Map<string, { url: string; venceMs: number }>();

function limpiarFirmasVencidas(ahora: number) {
  firmas.forEach((f, clave) => {
    if (f.venceMs - ahora <= REUTILIZAR_SI_QUEDAN_MS) firmas.delete(clave);
  });
  if (firmas.size > MAX_FIRMAS_EN_MEMORIA) firmas.clear();
}

/** URL temporal para mostrar un objeto privado en el navegador (el bucket nunca se vuelve público). */
export async function firmarVistaPrevia(clave: string): Promise<string> {
  const ahora = Date.now();
  const guardada = firmas.get(clave);
  if (guardada && guardada.venceMs - ahora > REUTILIZAR_SI_QUEDAN_MS) return guardada.url;

  const { bucket } = getFotosBucketConfig();
  const segundos = await validezFirmaSeg(VALIDEZ_FIRMA_SEG);
  const url = await getSignedUrl(getCliente(), new GetObjectCommand({ Bucket: bucket, Key: clave }), {
    expiresIn: segundos,
  });

  if (firmas.size >= MAX_FIRMAS_EN_MEMORIA) limpiarFirmasVencidas(ahora);
  firmas.set(clave, { url, venceMs: ahora + segundos * 1000 });
  return url;
}

/** URL temporal que descarga el archivo con el nombre indicado (Content-Disposition: attachment). */
export async function firmarDescarga(clave: string, contentDisposition: string): Promise<string> {
  const { bucket } = getFotosBucketConfig();
  const segundos = await validezFirmaSeg(VALIDEZ_DESCARGA_SEG);
  return getSignedUrl(
    getCliente(),
    new GetObjectCommand({ Bucket: bucket, Key: clave, ResponseContentDisposition: contentDisposition }),
    { expiresIn: segundos },
  );
}

export function olvidarFirmas(claves: string[]) {
  for (const clave of claves) firmas.delete(clave);
}
