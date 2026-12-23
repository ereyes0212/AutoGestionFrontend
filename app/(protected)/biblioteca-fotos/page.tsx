import { getSession, getSessionPermisos } from "@/auth";
import HeaderComponent from "@/components/HeaderComponent";
import NoAcceso from "@/components/noAccess";
import { Images } from "lucide-react";
import { buscarFotos, listarCategoriasFoto } from "./actions";
import FotosClient from "./components/fotos-client";

export const dynamic = "force-dynamic";

export default async function BibliotecaFotosPage() {
  const permisos = await getSessionPermisos();
  if (!permisos?.includes("ver_fotos")) return <NoAcceso />;

  const [sesion, categorias, primeraPagina] = await Promise.all([
    getSession(),
    listarCategoriasFoto(),
    buscarFotos(),
  ]);

  return (
    <div className="container mx-auto py-2">
      <HeaderComponent
        Icon={Images}
        screenName="Biblioteca de fotos"
        description="Busca fotos por nombre o categoría y descárgalas para usarlas en tus notas."
      />
      <FotosClient
        categoriasIniciales={categorias}
        paginaInicial={primeraPagina.ok ? primeraPagina.data : null}
        errorInicial={primeraPagina.ok ? null : primeraPagina.error}
        idEmpleado={sesion?.IdEmpleado ?? ""}
        puedeSubir={permisos.includes("subir_fotos")}
        puedeEliminar={permisos.includes("eliminar_fotos")}
      />
    </div>
  );
}
