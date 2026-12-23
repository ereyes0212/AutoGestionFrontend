import { describe, expect, it } from "vitest";
import { claveMiniaturaFoto, claveOriginalFoto, esIdValido } from "../keys";
import {
  contentDispositionDescarga,
  detectarTipoImagen,
  esTipoFoto,
  MAX_NOMBRE_CATEGORIA,
  MAX_NOMBRE_FOTO,
  nombreArchivoDescarga,
  palabrasBusqueda,
  puedeGestionarFoto,
  validarNombreCategoria,
  validarNombreFoto,
} from "../reglas";

const bytes = (...b: number[]) => new Uint8Array([...b, 0, 0, 0, 0, 0, 0, 0, 0]);

describe("detectarTipoImagen", () => {
  it("reconoce JPEG, PNG y WebP por sus primeros bytes", () => {
    expect(detectarTipoImagen(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe("image/jpeg");
    expect(detectarTipoImagen(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toBe("image/png");
    expect(
      detectarTipoImagen(bytes(0x52, 0x49, 0x46, 0x46, 0x10, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50)),
    ).toBe("image/webp");
  });

  it("rechaza otros archivos aunque digan ser imagen", () => {
    expect(detectarTipoImagen(new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'/>"))).toBeNull();
    expect(detectarTipoImagen(bytes(0x47, 0x49, 0x46, 0x38))).toBeNull(); // GIF
    expect(detectarTipoImagen(bytes(0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x41, 0x56, 0x49, 0x20))).toBeNull(); // AVI
    expect(detectarTipoImagen(new Uint8Array([0xff, 0xd8]))).toBeNull();
  });
});

describe("esTipoFoto", () => {
  it("solo acepta los tipos permitidos", () => {
    expect(esTipoFoto("image/jpeg")).toBe(true);
    expect(esTipoFoto("image/webp")).toBe(true);
    expect(esTipoFoto("image/gif")).toBe(false);
    expect(esTipoFoto("image/heic")).toBe(false);
    expect(esTipoFoto("toString")).toBe(false);
  });
});

describe("validar nombres", () => {
  it("quita espacios sobrantes", () => {
    expect(validarNombreFoto("  Estadio   Nacional ")).toEqual({ ok: true, valor: "Estadio Nacional" });
    expect(validarNombreCategoria(" Deportes ")).toEqual({ ok: true, valor: "Deportes" });
  });

  it("exige un valor y respeta el máximo", () => {
    expect(validarNombreFoto("   ").ok).toBe(false);
    expect(validarNombreFoto(undefined).ok).toBe(false);
    expect(validarNombreFoto("a".repeat(MAX_NOMBRE_FOTO)).ok).toBe(true);
    expect(validarNombreFoto("a".repeat(MAX_NOMBRE_FOTO + 1)).ok).toBe(false);
    expect(validarNombreCategoria("a".repeat(MAX_NOMBRE_CATEGORIA + 1)).ok).toBe(false);
  });
});

describe("puedeGestionarFoto", () => {
  it("quien subió la foto la gestiona; con eliminar_fotos, cualquiera", () => {
    expect(puedeGestionarFoto({ puedeSubir: true, puedeEliminar: false, esCreador: true })).toBe(true);
    expect(puedeGestionarFoto({ puedeSubir: true, puedeEliminar: false, esCreador: false })).toBe(false);
    expect(puedeGestionarFoto({ puedeSubir: false, puedeEliminar: false, esCreador: true })).toBe(false);
    expect(puedeGestionarFoto({ puedeSubir: false, puedeEliminar: true, esCreador: false })).toBe(true);
  });
});

describe("palabrasBusqueda", () => {
  it("separa por espacios y limita la cantidad", () => {
    expect(palabrasBusqueda("  incendio   colonia ")).toEqual(["incendio", "colonia"]);
    expect(palabrasBusqueda("")).toEqual([]);
    expect(palabrasBusqueda(null)).toEqual([]);
    expect(palabrasBusqueda("a b c d e f g h")).toHaveLength(6);
  });
});

describe("descarga", () => {
  it("arma un nombre de archivo seguro con la extensión del tipo", () => {
    expect(nombreArchivoDescarga("Final: Olimpia vs Motagua", "image/jpeg")).toBe("Final Olimpia vs Motagua.jpg");
    expect(nombreArchivoDescarga("../../etc/passwd", "image/png")).toBe("etc passwd.png");
    expect(nombreArchivoDescarga("   ", "image/webp")).toBe("foto.webp");
  });

  it("incluye nombre ASCII y UTF-8 en Content-Disposition", () => {
    const valor = contentDispositionDescarga("Elección 2026 (Tegucigalpa).jpg");
    expect(valor).toBe(
      `attachment; filename="Eleccion 2026 (Tegucigalpa).jpg"; filename*=UTF-8''Elecci%C3%B3n%202026%20%28Tegucigalpa%29.jpg`,
    );
  });
});

describe("claves de S3", () => {
  const id = "3f2b1c9e-8d7a-4b6c-9e5f-1a2b3c4d5e6f";

  it("separa originales y miniaturas dentro del prefijo", () => {
    expect(claveOriginalFoto("fotos", id, "image/png")).toBe(`fotos/originales/${id}.png`);
    expect(claveOriginalFoto("/fotos/", id, "image/jpeg")).toBe(`fotos/originales/${id}.jpg`);
    expect(claveMiniaturaFoto("fotos", id)).toBe(`fotos/miniaturas/${id}.jpg`);
  });

  it("valida ids", () => {
    expect(esIdValido(id)).toBe(true);
    expect(esIdValido("../otro")).toBe(false);
    expect(esIdValido(undefined)).toBe(false);
  });
});
