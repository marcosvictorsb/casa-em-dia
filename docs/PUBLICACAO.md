# Publicação

Sobe a API, as telas e o MySQL em Docker, num servidor com domínio próprio (como
o atual, `nutno.com.br`, com Nginx) ou no computador de casa com Tailscale.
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

**Servidor com domínio próprio:** use um proxy com HTTPS na própria máquina (Nginx,
Caddy) apontando para `127.0.0.1:8080`, repassando `X-Forwarded-For`, com
`PROD_TRUST_PROXY=1`. Domínio, certificado, firewall e atualizações do sistema
ficam por sua conta.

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

## Atualização automática

Um push na `main` chama `https://nutno.com.br/api/webhooks/github`. A API confere
a assinatura e cria o arquivo `avisos/push`; o systemd vê o arquivo e roda
`scripts/atualizar.sh`: backup, `git merge`, compilação e subida. O container não
tem acesso ao Docker nem ao Git do servidor.

Para instalar, uma vez, como root:

1. Gere o segredo (`openssl rand -hex 32`) e ponha em `PROD_GITHUB_WEBHOOK_SECRET`,
   no `.env.producao`.
2. Crie a pasta de avisos, do usuário do container, **antes** de subir o app:

   ```bash
   install -d -m 700 -o 1000 -g 1000 avisos
   ```

3. Publique a versão que tem o webhook: `scripts/atualizar.sh --forcar`. O script só
   roda com tudo commitado e enviado à `main` do GitHub.
4. Instale as unidades (se a pasta não for `/var/www/casa-em-dia`, ajuste os
   caminhos nelas):

   ```bash
   cp docker/systemd/casa-em-dia-atualizar.* /etc/systemd/system/
   systemctl daemon-reload
   systemctl enable --now casa-em-dia-atualizar.path
   ```

5. No GitHub, em Settings > Webhooks > Add webhook: a URL acima, content type
   `application/json`, o mesmo segredo e só o evento **push**. O teste (ping) deve
   aparecer com resposta 200.

Para acompanhar, atualizar à mão ou repetir:

```bash
journalctl -u casa-em-dia-atualizar -f
scripts/atualizar.sh             # não faz nada se já estiver atualizado
scripts/atualizar.sh --forcar    # compila e sobe mesmo assim
```

- **Os testes não rodam antes da publicação.** Rode-os antes do push.
- A atualização para, sem tocar no app, se a pasta tiver alterações sem commit,
  commits que não estão no GitHub ou outra branch. Ela não é tentada de novo
  sozinha: resolva e rode `scripts/atualizar.sh`.
- O app fica fora do ar por alguns segundos na troca. Um push nesse instante pode
  não ser recebido: use "Redeliver" no GitHub ou rode o script.
- Cada atualização cria um backup em `backups/`, que não é apagado sozinho, e pode
  deixar imagens antigas e cache do Docker. Confira o disco de vez em quando
  (`docker system df`). Cuidado ao limpar: o Docker é o mesmo dos outros apps.
- Não edite arquivos nesta pasta durante uma atualização: ela para antes de subir.
- Quem consegue dar push na `main` executa código como root no servidor. Use
  verificação em duas etapas no GitHub e limite quem escreve no repositório.
- Evite force-push na `main`: a pasta do servidor teria de ser ajustada à mão.
- Mudanças nas unidades do systemd precisam ser copiadas de novo (passo 4).

### Versão

O número fica no arquivo `VERSAO` e aparece no menu do app e no aviso. Para
publicar subindo a versão, no seu computador, com tudo commitado:

```bash
npm run publicar               # feat sobe o do meio; o resto, o último
npm run publicar -- --maior    # mudança grande: sobe o primeiro
```

Ele anota as mudanças no `CHANGELOG.md`, cria a tag `vX.Y.Z` e envia ao GitHub.
Um `git push` direto também publica no servidor, mas sem mudar a versão.

### Aviso no Discord

Ao fim de cada publicação, o `scripts/atualizar.sh` manda ao canal um cartão:
verde, com a versão, o que mudou, a duração e os links, ou vermelho, com o motivo
da falha. Para ligar, no `.env.producao` do servidor:

```
DISCORD_WEBHOOK_URL=https://discord.com/api/webhooks/...
```

O endereço é secreto: quem o tiver publica no canal. Não o coloque em arquivo
versionado. Não há aviso se o servidor estiver desligado ou se a atualização não
chegar a começar.

**Se o app cair depois de uma atualização**, veja `journalctl` acima e os logs de
`app` e `migrar` (próxima seção). Não há volta automática, porque as migrações já
podem ter mudado o banco. O caminho normal é corrigir ou reverter com
`git revert` e fazer outro push; com o app fora do ar o GitHub não consegue
avisar, então rode `scripts/atualizar.sh` no servidor. Se os dados foram
afetados, restaure o backup feito antes da atualização (seção 5).

**Se foi uma migração que falhou** (erro P3009 nos logs de `migrar`), um novo push
não resolve: o Prisma recusa as próximas até você dizer o que houve com ela.
Confira no banco o que chegou a ser aplicado, desfaça ou complete à mão e marque o
resultado; depois rode `scripts/atualizar.sh`:

```bash
# --rolled-back se foi desfeita; --applied se foi completada
docker compose --env-file .env.producao -f docker-compose.producao.yml run --rm --no-deps migrar \
  /app/node_modules/.bin/prisma migrate resolve --rolled-back NOME_DA_MIGRACAO
```

## Parar e ver erros

```bash
docker compose --env-file .env.producao -f docker-compose.producao.yml down     # mantém os dados
docker compose --env-file .env.producao -f docker-compose.producao.yml logs app migrar
```

**Nunca use `down -v`**: apaga o banco.
