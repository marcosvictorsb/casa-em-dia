-- AlterTable
ALTER TABLE `lancamentos` ADD COLUMN `forma_pagamento` ENUM('CARTAO', 'PIX', 'DEBITO', 'DINHEIRO', 'DESCONTO_EM_FOLHA') NOT NULL;
