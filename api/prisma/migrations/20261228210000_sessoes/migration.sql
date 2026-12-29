-- CreateTable
CREATE TABLE `sessoes` (
    `id` CHAR(36) NOT NULL,
    `usuario_id` INTEGER NOT NULL,
    `expira_em` DATETIME(3) NOT NULL,

    INDEX `sessoes_usuario_id_idx`(`usuario_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `sessoes` ADD CONSTRAINT `sessoes_usuario_id_fkey` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

