-- AlterTable
ALTER TABLE `lancamentos` ADD COLUMN `chave_importacao` CHAR(64) NULL,
    ADD COLUMN `importado_por_id` INTEGER NULL,
    ADD COLUMN `parcela_numero` INTEGER NULL,
    ADD COLUMN `parcela_total` INTEGER NULL;

-- CreateIndex
CREATE INDEX `lancamentos_casa_id_importado_por_id_idx` ON `lancamentos`(`casa_id`, `importado_por_id`);

-- CreateIndex
CREATE UNIQUE INDEX `lancamentos_importado_por_id_chave_importacao_key` ON `lancamentos`(`importado_por_id`, `chave_importacao`);

-- AddForeignKey
ALTER TABLE `lancamentos` ADD CONSTRAINT `lancamentos_casa_id_importado_por_id_fkey` FOREIGN KEY (`casa_id`, `importado_por_id`) REFERENCES `usuarios`(`casa_id`, `id`) ON DELETE RESTRICT ON UPDATE RESTRICT;


-- Restrições que o esquema do Prisma não descreve
ALTER TABLE `lancamentos` ADD CONSTRAINT `lancamentos_importacao_check` CHECK ((`importado_por_id` IS NULL) = (`chave_importacao` IS NULL));
ALTER TABLE `lancamentos` ADD CONSTRAINT `lancamentos_parcela_check` CHECK (
  (`parcela_numero` IS NULL AND `parcela_total` IS NULL)
  OR (`parcela_numero` IS NOT NULL AND `parcela_total` IS NOT NULL
    AND `parcela_numero` >= 1 AND `parcela_numero` <= `parcela_total`)
);
