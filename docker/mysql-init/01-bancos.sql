-- Executado só na primeira subida, com o volume vazio.
-- financeiro_teste: testes de integração (apagado a cada execução).
-- financeiro_sombra: banco auxiliar do `prisma migrate dev`.
CREATE DATABASE financeiro_teste;
CREATE DATABASE financeiro_sombra;
GRANT ALL PRIVILEGES ON financeiro_teste.* TO 'financeiro'@'%';
GRANT ALL PRIVILEGES ON financeiro_sombra.* TO 'financeiro'@'%';
