// Lee la foto en el navegador para conocer sus medidas y generar la miniatura (JPEG) que se
// muestra en la cuadrícula. Así la lista no descarga fotos de varios MB y el servidor no
// necesita librerías de imágenes.

import { LADO_MINIATURA } from "@/lib/fotos/reglas";

export type FotoLeida = {
  ancho: number;
  alto: number;
  miniatura: Blob;
};

function cargarImagen(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("No se pudo leer la imagen. Verifica que sea una foto JPG, PNG o WebP."));
    img.src = url;
  });
}

/** Las <img> ya aplican la orientación EXIF, así que la miniatura sale derecha. */
export async function leerFoto(archivo: File): Promise<FotoLeida> {
  const url = URL.createObjectURL(archivo);
  try {
    const img = await cargarImagen(url);
    const ancho = img.naturalWidth;
    const alto = img.naturalHeight;
    if (!ancho || !alto) throw new Error("La imagen está vacía o dañada.");

    const escala = Math.min(1, LADO_MINIATURA / Math.max(ancho, alto));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(ancho * escala));
    canvas.height = Math.max(1, Math.round(alto * escala));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Tu navegador no pudo procesar la imagen.");

    // Fondo blanco: los PNG con transparencia no quedan negros en el JPEG.
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const miniatura = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
    if (!miniatura) throw new Error("No se pudo generar la vista previa de la foto.");

    return { ancho, alto, miniatura };
  } finally {
    URL.revokeObjectURL(url);
  }
}
