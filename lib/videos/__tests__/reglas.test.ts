import { describe, expect, it } from "vitest";
import { MAX_BYTES_VIDEO, MAX_MB_VIDEO, MAX_TITULO, MENSAJE_LIMITE, puedeEditarTitulo, validarTitulo } from "../reglas";

describe("límite de tamaño", () => {
  it("es de 20 MB", () => {
    expect(MAX_MB_VIDEO).toBe(20);
    expect(MAX_BYTES_VIDEO).toBe(20 * 1024 * 1024);
    expect(MENSAJE_LIMITE).toContain("20 MB");
  });
});

describe("validarTitulo", () => {
  it("quita espacios sobrantes", () => {
    expect(validarTitulo("  Accidente   en el   bulevar  ")).toEqual({ ok: true, valor: "Accidente en el bulevar" });
  });

  it("rechaza vacío o solo espacios", () => {
    expect(validarTitulo("").ok).toBe(false);
    expect(validarTitulo("    ").ok).toBe(false);
    expect(validarTitulo(undefined).ok).toBe(false);
  });

  it(`acepta hasta ${MAX_TITULO} caracteres y rechaza más`, () => {
    expect(validarTitulo("a".repeat(MAX_TITULO)).ok).toBe(true);
    const largo = validarTitulo("a".repeat(MAX_TITULO + 1));
    expect(largo.ok).toBe(false);
    if (!largo.ok) expect(largo.error).toContain(String(MAX_TITULO));
  });
});

describe("puedeEditarTitulo", () => {
  it("quien lo subió puede editarlo si tiene subir_videos", () => {
    expect(puedeEditarTitulo({ puedeSubir: true, puedeEliminar: false, esCreador: true })).toBe(true);
  });

  it("no puede editar videos de otros sin eliminar_videos", () => {
    expect(puedeEditarTitulo({ puedeSubir: true, puedeEliminar: false, esCreador: false })).toBe(false);
  });

  it("sin subir_videos ni siendo el creador puede editar", () => {
    expect(puedeEditarTitulo({ puedeSubir: false, puedeEliminar: false, esCreador: true })).toBe(false);
  });

  it("con eliminar_videos (jefes) puede editar cualquiera", () => {
    expect(puedeEditarTitulo({ puedeSubir: false, puedeEliminar: true, esCreador: false })).toBe(true);
  });
});
