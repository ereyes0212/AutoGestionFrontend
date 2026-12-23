import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  permisos: vi.fn(),
  categoria: vi.fn(),
  crear: vi.fn(),
  subir: vi.fn(),
  borrar: vi.fn(),
}));
vi.mock("@/auth", () => ({ getSession: m.sesion, getSessionPermisos: m.permisos }));
vi.mock("@/lib/prisma", () => ({
  prisma: { categoriaFoto: { findUnique: m.categoria }, foto: { create: m.crear } },
}));
vi.mock("@/lib/fotos/storage", () => ({ subirObjeto: m.subir, borrarObjetos: m.borrar }));

import { POST } from "@/app/api/fotos/subir/route";
import { MAX_BYTES_FOTO } from "../reglas";

const CATEGORIA = "3f2b8c1e-5a4d-4e6f-9a7b-1c2d3e4f5a6b";
const MINIATURA = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 9, 8, 7]);

/** Arma la petición igual que el navegador (subir-foto-dialog.tsx). */
function peticion(cambios: Record<string, string | null> = {}, original: Uint8Array = PNG) {
  const headers = new Headers({
    host: "autogestion.test",
    origin: "https://autogestion.test",
    "content-type": "application/octet-stream",
    "content-length": String(MINIATURA.length + original.length),
    "x-foto-nombre": encodeURIComponent("Política: sesión 100%"),
    "x-foto-archivo": encodeURIComponent("cámara ñ.png"),
    "x-foto-categoria": CATEGORIA,
    "x-foto-miniatura-bytes": String(MINIATURA.length),
    "x-foto-ancho": "4000",
    "x-foto-alto": "3000",
  });
  for (const [k, v] of Object.entries(cambios)) {
    if (v === null) headers.delete(k);
    else headers.set(k, v);
  }
  return new Request("https://autogestion.test/api/fotos/subir", {
    method: "POST",
    headers,
    body: Buffer.concat([MINIATURA, original]),
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("AWS_FOTOS_BUCKET", "bucket-de-prueba");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  m.sesion.mockResolvedValue({ IdEmpleado: "emp-1" });
  m.permisos.mockResolvedValue(["subir_fotos"]);
  m.categoria.mockResolvedValue({ id: CATEGORIA });
  m.borrar.mockResolvedValue(undefined);
});

describe("POST /api/fotos/subir", () => {
  it("guarda la foto y la miniatura por separado, con los datos de las cabeceras", async () => {
    const res = await POST(peticion());
    expect(res.status).toBe(201);

    const [original, miniatura] = m.subir.mock.calls;
    expect(original[0]).toMatch(/originales\/.+\.png$/);
    expect(new Uint8Array(original[1])).toEqual(PNG);
    expect(original[2]).toBe("image/png");
    expect(miniatura[0]).toMatch(/miniaturas\/.+\.jpg$/);
    expect(new Uint8Array(miniatura[1])).toEqual(MINIATURA);

    expect(m.crear.mock.calls[0][0].data).toMatchObject({
      nombre: "Política: sesión 100%",
      nombreOriginal: "cámara ñ.png",
      categoriaId: CATEGORIA,
      tipoMime: "image/png",
      tamanoBytes: PNG.length,
      ancho: 4000,
      alto: 3000,
      creadorEmpleadoId: "emp-1",
    });
  });

  it("exige sesión y permiso", async () => {
    m.sesion.mockResolvedValueOnce(null);
    expect((await POST(peticion())).status).toBe(401);
    m.permisos.mockResolvedValueOnce(["ver_fotos"]);
    expect((await POST(peticion())).status).toBe(403);
  });

  it.each([
    ["otro origen", { origin: "https://otro.test" }, 403],
    ["sin nombre", { "x-foto-nombre": null }, 400],
    ["categoría inválida", { "x-foto-categoria": "x" }, 400],
    ["sin miniatura", { "x-foto-miniatura-bytes": null }, 400],
    ["miniatura negativa", { "x-foto-miniatura-bytes": "-5" }, 400],
    ["miniatura enorme", { "x-foto-miniatura-bytes": "99999999" }, 413],
    ["miniatura que ocupa todo el cuerpo", { "x-foto-miniatura-bytes": "18" }, 400],
    ["foto muy pesada", { "content-length": String(MAX_BYTES_FOTO + 1000) }, 413],
    ["sin tamaño", { "content-length": null }, 411],
  ])("rechaza: %s", async (_caso, cambios, estado) => {
    expect((await POST(peticion(cambios as Record<string, string | null>))).status).toBe(estado);
    expect(m.subir).not.toHaveBeenCalled();
    expect(m.crear).not.toHaveBeenCalled();
  });

  it("rechaza archivos que no son una foto", async () => {
    expect((await POST(peticion({}, new TextEncoder().encode("<svg></svg>")))).status).toBe(415);
    expect(m.subir).not.toHaveBeenCalled();
  });

  it("borra lo subido a S3 si falla la base de datos", async () => {
    m.crear.mockRejectedValueOnce(new Error("sin conexión"));
    expect((await POST(peticion())).status).toBe(500);
    expect(m.borrar.mock.calls[0][0]).toHaveLength(2);
  });
});
