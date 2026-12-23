export type CategoriaFotoOpcion = {
  id: string;
  nombre: string;
  /** Cantidad de fotos en la categoría. */
  cantidad: number;
};

export type FotoFila = {
  id: string;
  nombre: string;
  categoriaId: string;
  categoria: string;
  nombreOriginal: string;
  tipoMime: string;
  tamanoBytes: number;
  ancho: number | null;
  alto: number | null;
  creadorEmpleadoId: string;
  creador: string;
  creadoAt: string;
  /** URL firmada temporal de la miniatura (cuadrícula). */
  urlMiniatura: string | null;
  /** URL firmada temporal de la foto completa (vista previa). */
  urlOriginal: string | null;
  /** Descarga con el nombre de la foto (valida el permiso y redirige a S3). */
  urlDescarga: string;
};

export type FiltrosFotos = {
  texto?: string;
  /** Id de la categoría, o vacío para todas. */
  categoriaId?: string;
  /** Página empezando en 1. */
  pagina?: number;
};

export type PaginaFotos = {
  fotos: FotoFila[];
  total: number;
  pagina: number;
  porPagina: number;
};

export type Resultado<T = undefined> = { ok: true; data: T } | { ok: false; error: string };
