import { PrismaClient } from "@/lib/generated/prisma";
import bcrypt from "bcryptjs";
import { randomUUID } from "crypto";

const prisma = new PrismaClient();

async function main() {
  // 1. Opcional: resetear datos
  const resetData = process.env.RESET_SEED === 'true';
  if (resetData) {
    await prisma.rolPermiso.deleteMany();
    await prisma.usuarios.deleteMany();
    await prisma.empleados.deleteMany();
    await prisma.puesto.deleteMany();
    await prisma.rol.deleteMany();
    await prisma.permiso.deleteMany();
    console.log("Datos anteriores eliminados");
  }

  // 2. Sembrar Permisos
  const permisosData = [
    // Empleados
    { nombre: "ver_empleados", descripcion: "Permiso para ver los empleados" },
    { nombre: "crear_empleados", descripcion: "Permiso para crear los empleados" },
    { nombre: "editar_empleado", descripcion: "Permiso para editar los empleados" },
    // Solicitudes
    { nombre: "ver_solicitudes", descripcion: "Permiso para ver las solicitudes" },
    { nombre: "ver_detalles_solicitudes", descripcion: "Permiso para ver las detalles de solicitudes" },
    { nombre: "crear_solicitudes", descripcion: "Permiso para crear las solicitudes" },
    // { nombre: "editar_empleado", descripcion: "Permiso para editar los empleados" },
    // Permisos
    { nombre: "ver_permisos", descripcion: "Permiso para ver los permisos" },
    { nombre: "ver_roles", descripcion: "Permiso para ver roles" },
    { nombre: "crear_roles", descripcion: "Permiso para crear roles" },
    { nombre: "editar_roles", descripcion: "Permiso para editar roles" },
    // Usuarios
    { nombre: "ver_usuarios", descripcion: "Permiso para ver usuarios" },
    { nombre: "crear_usuario", descripcion: "Permiso para crear usuarios" },
    { nombre: "editar_usuario", descripcion: "Permiso para editar usuarios" },
    // Tipo Deducciones
    { nombre: "ver_tipodeducciones", descripcion: "Permiso para ver tipo deducciones" },
    { nombre: "crear_tipodeducciones", descripcion: "Permiso para crear tipo deducciones" },
    { nombre: "editar_tipodeducciones", descripcion: "Permiso para editar tipo deducciones" },
    // Tipo Seccion
    { nombre: "ver_tipo_seccion", descripcion: "Permiso para ver tipo sección" },
    { nombre: "crear_tipo_seccion", descripcion: "Permiso para crear tipo sección" },
    { nombre: "editar_tipo_seccion", descripcion: "Permiso para editar tipo sección" },
    // Puestos
    { nombre: "ver_puestos", descripcion: "Permiso para ver puestos" },
    { nombre: "crear_puestos", descripcion: "Permiso para crear puestos" },
    { nombre: "editar_puestos", descripcion: "Permiso para editar puestos" },
    // Reporte diseño
    { nombre: "ver_reporte_diseno", descripcion: "Permiso para ver reporte de diseño" },
    { nombre: "crear_reporte_diseno", descripcion: "Permiso para crear reporte de diseño" },
    { nombre: "editar_reporte_diseno", descripcion: "Permiso para editar reporte de diseño" },
    // Contabilidad
    { nombre: "ver_contabilidad", descripcion: "Permiso para ver modulo de contabilidad" },
    { nombre: "ver_generar_planilla", descripcion: "Permiso para ver la pantalla de generar planilla" },
    // Voucher
    { nombre: "ver_voucher_pago", descripcion: "Permiso para ver los voucher de pago" },
    { nombre: "ver_detalle_voucher_pago", descripcion: "Permiso para ver la pantalla de detalle de voucher" },
    // Perfil
    { nombre: "ver_profile", descripcion: "Permiso para ver el perfil" },

    { nombre: "ver_inventario", descripcion: "Permiso para ver modulo de inventario" },

    //Categoria activos
    { nombre: "ver_categoria_activo", descripcion: "Permiso para ver las categorias de activos" },
    { nombre: "crear_categoria_activo", descripcion: "Permiso para crear las categorias de activos" },
    { nombre: "editar_categoria_activo", descripcion: "Permiso para editar las categorias de activos" },

    //Estado activos
    { nombre: "ver_estados_activo", descripcion: "Permiso para ver los estados de activos" },
    { nombre: "crear_estados_activo", descripcion: "Permiso para crear los estados de activos" },
    { nombre: "editar_estados_activo", descripcion: "Permiso para editar los estados de activos" },

    //Activo
    { nombre: "ver_activo", descripcion: "Permiso para ver los activos" },
    { nombre: "crear_activo", descripcion: "Permiso para crear los activos" },
    { nombre: "editar_activo", descripcion: "Permiso para editar los activos" },

    //Unidades de insumo
    { nombre: "ver_unidad_insumo", descripcion: "Permiso para ver las unidades de medida de insumos" },
    { nombre: "crear_unidad_insumo", descripcion: "Permiso para crear las unidades de medida de insumos" },
    { nombre: "editar_unidad_insumo", descripcion: "Permiso para editar las unidades de medida de insumos" },

    //Insumos
    { nombre: "ver_insumos", descripcion: "Permiso para ver los insumos" },
    { nombre: "crear_insumos", descripcion: "Permiso para crear los insumos" },
    { nombre: "editar_insumos", descripcion: "Permiso para editar los insumos" },

    //Movimientos de insumos
    { nombre: "ver_movimientos_insumo", descripcion: "Permiso para ver las entradas y salidas de insumos" },
    { nombre: "crear_movimiento_insumo", descripcion: "Permiso para registrar entradas y salidas de insumos" },
    { nombre: "ver_reportes_insumo", descripcion: "Permiso para generar los reportes de insumos" },

    //Pedidos de insumos
    { nombre: "ver_pedidos_insumo", descripcion: "Permiso para ver los pedidos de insumos" },
    { nombre: "crear_pedidos_insumo", descripcion: "Permiso para crear y cancelar pedidos de insumos" },
    { nombre: "recibir_pedidos_insumo", descripcion: "Permiso para marcar como recibidos los pedidos de insumos" },

    //Ciudades
    { nombre: "ver_ciudades", descripcion: "Permiso para ver las ciudades con inventario" },
    { nombre: "crear_ciudades", descripcion: "Permiso para crear y editar las ciudades" },

    // Nota
    { nombre: "ver_notas", descripcion: "Permiso para ver las notas" },
    { nombre: "crear_notas", descripcion: "Permiso para crear las notas" },
    { nombre: "editar_notas", descripcion: "Permiso para editar las notas" },
    { nombre: "cambiar_estado_notas", descripcion: "Permiso para cambiar el estado de las notas" },

    { nombre: "ver_tareas", descripcion: "Permiso para ver el modulo de tareas" },

    { nombre: "ver_facturas", descripcion: "Permiso para ver el modulo de facturas" },
    { nombre: "crear_facturas", descripcion: "Permiso para crear eventos de factura" },
    { nombre: "ver_facturas_jefe", descripcion: "Permiso para ver todas las facturas y filtrarlas" },

    { nombre: "ver_mensajes", descripcion: "Permiso para ver el modulo de mensajes" },
    { nombre: "crear_grupo", descripcion: "Permiso para crear grupos de mensajes" },

    // Videos
    { nombre: "ver_videos", descripcion: "Permiso para ver el modulo de videos y copiar el codigo para insertar" },
    { nombre: "subir_videos", descripcion: "Permiso para subir videos y reintentar los que fallaron" },
    { nombre: "eliminar_videos", descripcion: "Permiso para eliminar videos" },

    // Biblioteca de fotos
    { nombre: "ver_fotos", descripcion: "Permiso para ver la biblioteca de fotos, buscarlas y descargarlas" },
    { nombre: "subir_fotos", descripcion: "Permiso para subir fotos, crear categorias y editar o eliminar sus propias fotos" },
    { nombre: "eliminar_fotos", descripcion: "Permiso para editar y eliminar cualquier foto de la biblioteca" },

  ];

  const permisoIds: string[] = [];
  for (const p of permisosData) {
    let permiso = await prisma.permiso.findUnique({ where: { nombre: p.nombre } });
    if (!permiso) {
      permiso = await prisma.permiso.create({
        data: {
          id: randomUUID(),
          nombre: p.nombre,
          descripcion: p.descripcion,
          activo: true,
        },
      });
      console.log(`Permiso creado: ${p.nombre}`);
    } else {
      console.log(`Permiso existente: ${p.nombre}`);
    }
    permisoIds.push(permiso.id);
  }

  // 3. Crear rol Administrador
  let adminRole = await prisma.rol.findUnique({ where: { nombre: "Administrador" } });
  if (!adminRole) {
    adminRole = await prisma.rol.create({
      data: {
        id: randomUUID(),
        nombre: "Administrador",
        descripcion: "Rol con acceso total al sistema",
        activo: true,
      },
    });
    console.log("Rol Administrador creado");
  } else {
    console.log("Rol Administrador existente");
  }

  // 4. Asignar permisos al rol
  const existingRolePermisos = await prisma.rolPermiso.findMany({ where: { rolId: adminRole.id } });
  const existingIds = new Set(existingRolePermisos.map(rp => rp.permisoId));
  for (const pid of permisoIds) {
    if (!existingIds.has(pid)) {
      await prisma.rolPermiso.create({ data: { rolId: adminRole.id, permisoId: pid } });
    }
  }
  console.log("Permisos asignados a Administrador");

  // 5. Crear Puesto
  let puesto = await prisma.puesto.findFirst({ where: { Nombre: "Gerente Recursos Humanos" } });
  if (!puesto) {
    puesto = await prisma.puesto.create({
      data: {
        Id: randomUUID(),
        Nombre: "Gerente Recursos Humanos",
        Descripcion: "Gerente de recursos humanos de diario tiempo",
        Activo: true,
      },
    });
    console.log("Puesto creado");
  }

  // 6. Crear Empleado
  let empleado = await prisma.empleados.findFirst({ where: { correo: "marta.rapalo@tiempo.hn" } });
  if (!empleado) {
    empleado = await prisma.empleados.create({
      data: {
        id: randomUUID(),
        nombre: "Marta",
        apellido: "Rapalo",
        puesto_id: puesto.Id,
        correo: "marta.rapalo@tiempo.hn",
        FechaNacimiento: new Date(1999, 11, 2),
        fechaIngreso: new Date(2023, 0, 1),
        telefono: "9999-9999",
        numeroIdentificacion: "0801-1999-00001",
        ciudadDomicilio: "Cortes",
        colonia: "Colonia Ejemplo",
        profesion: "Abogada",
        departamentoDomicilio: "Cortes",
        Vacaciones: 10,
        genero: "Femenino",
        activo: true,
      },
    });
    console.log("Empleado Marta Rapalo creado");
  }

  // 7. Crear Usuario
  let usuario = await prisma.usuarios.findFirst({ where: { usuario: "marta.rapalo" } });
  if (!usuario) {
    usuario = await prisma.usuarios.create({
      data: {
        id: randomUUID(),

        usuario: "marta.rapalo",
        contrasena: await bcrypt.hash("marta.rapalo", 10),
        empleado_id: empleado.id,
        rol_id: adminRole.id,
        activo: true,
        DebeCambiarPassword: false,
      },
    });
    console.log("Usuario Marta Rapalo creado");
  }

  // 8. Unidades de medida de insumos
  // Las de consumo son en las que se lleva el stock (unidad, rollo, litro);
  // las de empaque son las de compra (caja, fardo, paquete).
  const unidadesInsumo = [
    { nombre: "Unidad", abreviatura: "und", descripcion: "Pieza individual" },
    { nombre: "Caja", abreviatura: "cja", descripcion: "Empaque de compra" },
    { nombre: "Paquete", abreviatura: "pqt", descripcion: "Empaque de compra" },
    { nombre: "Fardo", abreviatura: "frd", descripcion: "Empaque de compra" },
    { nombre: "Bolsa", abreviatura: "bls", descripcion: "Empaque de compra" },
    { nombre: "Rollo", abreviatura: "rll", descripcion: "Papel higiénico, cinta, etc." },
    { nombre: "Bote", abreviatura: "bte", descripcion: "Envase de jabón, alcohol, etc." },
    { nombre: "Galón", abreviatura: "gal", descripcion: "Líquidos a granel" },
    { nombre: "Litro", abreviatura: "lt", descripcion: "Líquidos" },
    { nombre: "Resma", abreviatura: "rma", descripcion: "500 hojas de papel" },
    { nombre: "Docena", abreviatura: "doc", descripcion: "12 piezas" },
    { nombre: "Par", abreviatura: "par", descripcion: "2 piezas (guantes, etc.)" },
  ];

  for (const u of unidadesInsumo) {
    const existente = await prisma.unidadInsumo.findFirst({ where: { nombre: u.nombre } });
    if (!existente) {
      await prisma.unidadInsumo.create({
        data: {
          id: randomUUID(),
          nombre: u.nombre,
          abreviatura: u.abreviatura,
          descripcion: u.descripcion,
          activo: true,
        },
      });
      console.log(`Unidad de insumo creada: ${u.nombre}`);
    } else {
      console.log(`Unidad de insumo existente: ${u.nombre}`);
    }
  }

  // 9. Ciudades con bodega (mismos ids que usa la migración)
  const ciudades = [
    { id: "11111111-1111-1111-1111-111111111111", nombre: "Tegucigalpa" },
    { id: "22222222-2222-2222-2222-222222222222", nombre: "San Pedro Sula" },
  ];

  for (const c of ciudades) {
    const existente = await prisma.ciudad.findFirst({ where: { nombre: c.nombre } });
    if (!existente) {
      await prisma.ciudad.create({
        data: { id: c.id, nombre: c.nombre, activo: true },
      });
      console.log(`Ciudad creada: ${c.nombre}`);
    } else {
      console.log(`Ciudad existente: ${c.nombre}`);
    }
  }

  console.log("Seed completado exitosamente");
}

main()
  .catch(e => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
