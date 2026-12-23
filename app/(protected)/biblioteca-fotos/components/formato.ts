export function formatoTamano(bytes: number): string {
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function formatoFecha(iso: string): string {
  return new Date(iso).toLocaleString("es-HN", {
    timeZone: "America/Tegucigalpa",
    dateStyle: "short",
    timeStyle: "short",
  });
}

export function formatoDimensiones(ancho: number | null, alto: number | null): string | null {
  return ancho && alto ? `${ancho} × ${alto}` : null;
}
