-- CreateTable
CREATE TABLE `CategoriaFoto` (
    `id` VARCHAR(36) NOT NULL,
    `nombre` VARCHAR(100) NOT NULL,
    `creadorEmpleadoId` VARCHAR(36) NOT NULL,
    `creadoAt` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),

    UNIQUE INDEX `CategoriaFoto_nombre_key`(`nombre`),
    INDEX `CategoriaFoto_creadorEmpleadoId_idx`(`creadorEmpleadoId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Foto` (
    `id` VARCHAR(36) NOT NULL,
    `nombre` VARCHAR(200) NOT NULL,
    `categoriaId` VARCHAR(36) NOT NULL,
    `nombreOriginal` VARCHAR(255) NOT NULL,
    `tipoMime` VARCHAR(50) NOT NULL,
    `tamanoBytes` INTEGER NOT NULL,
    `ancho` INTEGER NULL,
    `alto` INTEGER NULL,
    `claveOriginal` VARCHAR(512) NOT NULL,
    `claveMiniatura` VARCHAR(512) NOT NULL,
    `creadorEmpleadoId` VARCHAR(36) NOT NULL,
    `creadoAt` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    `actualizadoAt` DATETIME(6) NOT NULL,

    INDEX `Foto_categoriaId_creadoAt_idx`(`categoriaId`, `creadoAt`),
    INDEX `Foto_creadoAt_idx`(`creadoAt`),
    INDEX `Foto_nombre_idx`(`nombre`),
    INDEX `Foto_creadorEmpleadoId_idx`(`creadorEmpleadoId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `CategoriaFoto` ADD CONSTRAINT `CategoriaFoto_creadorEmpleadoId_fkey` FOREIGN KEY (`creadorEmpleadoId`) REFERENCES `Empleados`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Foto` ADD CONSTRAINT `Foto_categoriaId_fkey` FOREIGN KEY (`categoriaId`) REFERENCES `CategoriaFoto`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Foto` ADD CONSTRAINT `Foto_creadorEmpleadoId_fkey` FOREIGN KEY (`creadorEmpleadoId`) REFERENCES `Empleados`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;


-- Permisos del módulo (idempotente; luego se asignan a los roles desde "Configuración de permisos")
INSERT IGNORE INTO `Permiso` (`id`, `nombre`, `descripcion`, `createAt`, `updateAt`, `activo`) VALUES
    (UUID(), 'ver_fotos', 'Permiso para ver la biblioteca de fotos, buscarlas y descargarlas', CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3), 1),
    (UUID(), 'subir_fotos', 'Permiso para subir fotos, crear categorias y editar o eliminar sus propias fotos', CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3), 1),
    (UUID(), 'eliminar_fotos', 'Permiso para editar y eliminar cualquier foto de la biblioteca', CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3), 1);
