-- AlterTable
ALTER TABLE `contas_fixas` ADD COLUMN `forma_pagamento` ENUM('CARTAO', 'PIX', 'DEBITO', 'DINHEIRO', 'DESCONTO_EM_FOLHA') NOT NULL,
    ADD COLUMN `mes_inicio` CHAR(7) NOT NULL,
    MODIFY `dia_vencimento` INTEGER NOT NULL;

-- CreateTable
CREATE TABLE `contas_fixas_meses` (
    `casa_id` INTEGER NOT NULL,
    `conta_fixa_id` INTEGER NOT NULL,
    `mes` CHAR(7) NOT NULL,

    INDEX `contas_fixas_meses_casa_id_conta_fixa_id_idx`(`casa_id`, `conta_fixa_id`),
    PRIMARY KEY (`conta_fixa_id`, `mes`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `contas_fixas_meses` ADD CONSTRAINT `contas_fixas_meses_casa_id_conta_fixa_id_fkey` FOREIGN KEY (`casa_id`, `conta_fixa_id`) REFERENCES `contas_fixas`(`casa_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;


-- Restrições que o esquema do Prisma não descreve
ALTER TABLE `contas_fixas` ADD CONSTRAINT `contas_fixas_mes_inicio_check` CHECK (REGEXP_LIKE(`mes_inicio`, '^[0-9]{4}-(0[1-9]|1[0-2])$'));
ALTER TABLE `contas_fixas_meses` ADD CONSTRAINT `contas_fixas_meses_mes_check` CHECK (REGEXP_LIKE(`mes`, '^[0-9]{4}-(0[1-9]|1[0-2])$'));
