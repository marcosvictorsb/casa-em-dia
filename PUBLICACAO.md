# Publicação

Sobe a API, as telas e o MySQL em Docker, no computador de casa com Tailscale.
É separado do desenvolvimento: projeto `casa-em-dia-producao`, volume próprio e
banco sem porta publicada.

Precisa de Docker com Compose. Rode tudo na pasta do projeto.

## 1. Segredos

```bash
cp .env.producao.example .env.producao
chmod 600 .env.producao
```

Preencha com valores novos (`openssl rand -hex 24` para as senhas,
`openssl rand -hex 48` para o JWT). Guarde uma cópia em lugar seguro: as senhas
do MySQL são gravadas no volume na primeira subida e não mudam só editando o
arquivo.

## 2. Endereço com HTTPS

O app escuta só em `127.0.0.1:8080`. Para acessar de outro aparelho, ponha um
proxy com HTTPS na frente. Com Tailscale, no computador que hospeda:

```bash
tailscale serve --bg 8080
```

No `.env.producao`, use o endereço `https://...ts.net` mostrado pelo comando em
`PROD_APP_ORIGIN`, e `PROD_TRUST_PROXY=1`. Para experimentar só neste
computador: `PROD_APP_ORIGIN=http://localhost:8080` e `PROD_TRUST_PROXY` vazio.

Só dá para alterar dados acessando exatamente por `PROD_APP_ORIGIN`.

**VPS com domínio próprio: não está coberto nem foi testado.** Seria preciso um
proxy com HTTPS na própria máquina (Caddy, Nginx) apontando para
`127.0.0.1:8080`, repassando `X-Forwarded-For`, com `PROD_TRUST_PROXY=1`, além
de domínio, firewall e atualizações do sistema.

## 3. Subir

```bash
docker compose --env-file .env.producao -f docker-compose.producao.yml up -d --build
```

As migrações (`prisma migrate deploy`) rodam antes da API.

## 4. Criar os dois usuários (só na primeira vez)

```bash
scripts/criar-usuarios-producao.sh
```

## 5. Backup

```bash
mkdir -m 700 backups                            # uma vez
scripts/backup.sh                               # grava em backups/
scripts/restaurar.sh --testar backups/ARQUIVO   # termina em APROVADO ou REPROVADO
scripts/restaurar.sh backups/ARQUIVO            # substitui a produção (pede confirmação)
```

A restauração carrega o arquivo num banco temporário e só troca a produção se
ele carregar por completo. Antes da troca, grava um backup do estado atual. Se
algo falhar, a mensagem diz o que mudou e como voltar.

Para um backup diário às 21h, em `crontab -e` (troque o caminho):

```
0 21 * * * /caminho/do/projeto/scripts/backup.sh >> /caminho/do/projeto/backups/backup.log 2>&1
```

Com o computador desligado nesse horário, o backup do dia não acontece.
**Confira a data do último backup** de vez em quando; uma falha do `cron` não
avisa ninguém:

```bash
ls -lt backups/*.sql.gz | head -n 3
tail backups/backup.log
```

- Copie os arquivos para **fora deste computador**. Eles têm todos os dados do
  casal, sem criptografia.
- Os backups não são apagados sozinhos.
- Teste a restauração de tempos em tempos.
- Restaure só arquivos gerados por `scripts/backup.sh`.

## Restaurar em um computador novo

1. Instale o Docker com Compose e baixe o projeto.
2. Recrie o `.env.producao` (seção 1): a cópia guardada ou segredos novos. Ajuste
   `PROD_APP_ORIGIN` para o endereço do computador novo (seção 2).
3. Suba (seção 3). **Não** crie os usuários: eles vêm no backup.
4. Copie o arquivo para `backups/` e rode:

```bash
scripts/restaurar.sh --testar backups/ARQUIVO
scripts/restaurar.sh backups/ARQUIVO
```

5. Entre com as senhas que valiam quando o backup foi feito e agende o backup.

## Atualizar

```bash
scripts/backup.sh
git pull
docker compose --env-file .env.producao -f docker-compose.producao.yml up -d --build
```

## Parar e ver erros

```bash
docker compose --env-file .env.producao -f docker-compose.producao.yml down     # mantém os dados
docker compose --env-file .env.producao -f docker-compose.producao.yml logs app migrar
```

**Nunca use `down -v`**: apaga o banco.
