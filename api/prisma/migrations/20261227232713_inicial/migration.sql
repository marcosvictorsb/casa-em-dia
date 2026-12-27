-- CreateTable
CREATE TABLE `casas` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `nome` VARCHAR(100) NOT NULL,
    `criada_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `usuarios` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `casa_id` INTEGER NOT NULL,
    `papel` ENUM('DONO', 'OUTRA') NOT NULL,
    `nome` VARCHAR(100) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `senha_hash` VARCHAR(255) NOT NULL,
    `criado_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `usuarios_email_key`(`email`),
    UNIQUE INDEX `usuarios_casa_id_papel_key`(`casa_id`, `papel`),
    UNIQUE INDEX `usuarios_casa_id_id_key`(`casa_id`, `id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `percentuais` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `casa_id` INTEGER NOT NULL,
    `mes` CHAR(7) NOT NULL,
    `percentual_dono` INTEGER NOT NULL,

    UNIQUE INDEX `percentuais_casa_id_mes_key`(`casa_id`, `mes`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `rendas` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `usuario_id` INTEGER NOT NULL,
    `mes` CHAR(7) NOT NULL,
    `valor_centavos` INTEGER NOT NULL,

    UNIQUE INDEX `rendas_usuario_id_mes_key`(`usuario_id`, `mes`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `reservas` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `usuario_id` INTEGER NOT NULL,
    `mes` CHAR(7) NOT NULL,
    `descricao` VARCHAR(200) NOT NULL,
    `valor_centavos` INTEGER NOT NULL,

    INDEX `reservas_usuario_id_mes_idx`(`usuario_id`, `mes`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `contas_fixas` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `casa_id` INTEGER NOT NULL,
    `pago_por_id` INTEGER NOT NULL,
    `descricao` VARCHAR(200) NOT NULL,
    `categoria` VARCHAR(60) NOT NULL,
    `valor_centavos` INTEGER NOT NULL,
    `dia_vencimento` INTEGER NULL,
    `divisao` ENUM('PROPORCIONAL', 'MEIO', 'SO_DONO', 'SO_OUTRA', 'PERSONALIZADO') NOT NULL,
    `parte_dono_centavos` INTEGER NULL,
    `parte_outra_centavos` INTEGER NULL,
    `ativa` BOOLEAN NOT NULL DEFAULT true,

    INDEX `contas_fixas_casa_id_pago_por_id_idx`(`casa_id`, `pago_por_id`),
    UNIQUE INDEX `contas_fixas_casa_id_id_key`(`casa_id`, `id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `lancamentos` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `casa_id` INTEGER NOT NULL,
    `pago_por_id` INTEGER NOT NULL,
    `conta_fixa_id` INTEGER NULL,
    `data` DATE NOT NULL,
    `mes` CHAR(7) NOT NULL,
    `descricao` VARCHAR(200) NOT NULL,
    `categoria` VARCHAR(60) NOT NULL,
    `valor_centavos` INTEGER NOT NULL,
    `divisao` ENUM('PROPORCIONAL', 'MEIO', 'SO_DONO', 'SO_OUTRA', 'PERSONALIZADO') NOT NULL,
    `parte_dono_centavos` INTEGER NULL,
    `parte_outra_centavos` INTEGER NULL,
    `criado_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `lancamentos_casa_id_mes_idx`(`casa_id`, `mes`),
    INDEX `lancamentos_casa_id_pago_por_id_idx`(`casa_id`, `pago_por_id`),
    INDEX `lancamentos_casa_id_conta_fixa_id_idx`(`casa_id`, `conta_fixa_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `pagamentos_acerto` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `casa_id` INTEGER NOT NULL,
    `de_id` INTEGER NOT NULL,
    `mes` CHAR(7) NOT NULL,
    `valor_centavos` INTEGER NOT NULL,
    `pago_em` DATE NOT NULL,
    `criado_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `pagamentos_acerto_casa_id_mes_idx`(`casa_id`, `mes`),
    INDEX `pagamentos_acerto_casa_id_de_id_idx`(`casa_id`, `de_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `usuarios` ADD CONSTRAINT `usuarios_casa_id_fkey` FOREIGN KEY (`casa_id`) REFERENCES `casas`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `percentuais` ADD CONSTRAINT `percentuais_casa_id_fkey` FOREIGN KEY (`casa_id`) REFERENCES `casas`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `rendas` ADD CONSTRAINT `rendas_usuario_id_fkey` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reservas` ADD CONSTRAINT `reservas_usuario_id_fkey` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `contas_fixas` ADD CONSTRAINT `contas_fixas_casa_id_fkey` FOREIGN KEY (`casa_id`) REFERENCES `casas`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `contas_fixas` ADD CONSTRAINT `contas_fixas_casa_id_pago_por_id_fkey` FOREIGN KEY (`casa_id`, `pago_por_id`) REFERENCES `usuarios`(`casa_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `lancamentos` ADD CONSTRAINT `lancamentos_casa_id_fkey` FOREIGN KEY (`casa_id`) REFERENCES `casas`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `lancamentos` ADD CONSTRAINT `lancamentos_casa_id_pago_por_id_fkey` FOREIGN KEY (`casa_id`, `pago_por_id`) REFERENCES `usuarios`(`casa_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `lancamentos` ADD CONSTRAINT `lancamentos_casa_id_conta_fixa_id_fkey` FOREIGN KEY (`casa_id`, `conta_fixa_id`) REFERENCES `contas_fixas`(`casa_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `pagamentos_acerto` ADD CONSTRAINT `pagamentos_acerto_casa_id_fkey` FOREIGN KEY (`casa_id`) REFERENCES `casas`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `pagamentos_acerto` ADD CONSTRAINT `pagamentos_acerto_casa_id_de_id_fkey` FOREIGN KEY (`casa_id`, `de_id`) REFERENCES `usuarios`(`casa_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- Restrições que o esquema do Prisma não descreve
ALTER TABLE `percentuais` ADD CONSTRAINT `percentuais_mes_check` CHECK (REGEXP_LIKE(`mes`, '^[0-9]{4}-(0[1-9]|1[0-2])$'));
ALTER TABLE `rendas` ADD CONSTRAINT `rendas_mes_check` CHECK (REGEXP_LIKE(`mes`, '^[0-9]{4}-(0[1-9]|1[0-2])$'));
ALTER TABLE `reservas` ADD CONSTRAINT `reservas_mes_check` CHECK (REGEXP_LIKE(`mes`, '^[0-9]{4}-(0[1-9]|1[0-2])$'));
ALTER TABLE `lancamentos` ADD CONSTRAINT `lancamentos_mes_check` CHECK (REGEXP_LIKE(`mes`, '^[0-9]{4}-(0[1-9]|1[0-2])$'));
ALTER TABLE `pagamentos_acerto` ADD CONSTRAINT `pagamentos_acerto_mes_check` CHECK (REGEXP_LIKE(`mes`, '^[0-9]{4}-(0[1-9]|1[0-2])$'));
ALTER TABLE `percentuais` ADD CONSTRAINT `percentuais_intervalo_check` CHECK (`percentual_dono` BETWEEN 0 AND 10000);
ALTER TABLE `rendas` ADD CONSTRAINT `rendas_valor_check` CHECK (`valor_centavos` >= 0);
ALTER TABLE `reservas` ADD CONSTRAINT `reservas_valor_check` CHECK (`valor_centavos` >= 0);
ALTER TABLE `pagamentos_acerto` ADD CONSTRAINT `pagamentos_acerto_valor_check` CHECK (`valor_centavos` > 0);
ALTER TABLE `contas_fixas` ADD CONSTRAINT `contas_fixas_dia_check` CHECK (`dia_vencimento` BETWEEN 1 AND 31);
ALTER TABLE `contas_fixas` ADD CONSTRAINT `contas_fixas_partes_check` CHECK (
  (`divisao` = 'PERSONALIZADO'
    AND `parte_dono_centavos` IS NOT NULL AND `parte_outra_centavos` IS NOT NULL
    AND `parte_dono_centavos` + `parte_outra_centavos` = `valor_centavos`
    AND SIGN(`parte_dono_centavos`) * SIGN(`valor_centavos`) >= 0
    AND SIGN(`parte_outra_centavos`) * SIGN(`valor_centavos`) >= 0)
  OR (`divisao` <> 'PERSONALIZADO'
    AND `parte_dono_centavos` IS NULL AND `parte_outra_centavos` IS NULL)
);
ALTER TABLE `lancamentos` ADD CONSTRAINT `lancamentos_partes_check` CHECK (
  (`divisao` = 'PERSONALIZADO'
    AND `parte_dono_centavos` IS NOT NULL AND `parte_outra_centavos` IS NOT NULL
    AND `parte_dono_centavos` + `parte_outra_centavos` = `valor_centavos`
    AND SIGN(`parte_dono_centavos`) * SIGN(`valor_centavos`) >= 0
    AND SIGN(`parte_outra_centavos`) * SIGN(`valor_centavos`) >= 0)
  OR (`divisao` <> 'PERSONALIZADO'
    AND `parte_dono_centavos` IS NULL AND `parte_outra_centavos` IS NULL)
);
