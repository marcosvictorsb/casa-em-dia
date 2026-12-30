# Plano de hospedagem

Pesquisa de 28/12/2026. Os preços vêm de sites de terceiros: **confirme na página oficial antes de contratar**.

## O que precisa ficar no ar
- A API (Node 22), as telas já compiladas e o MySQL 8.
- Endereço com HTTPS, porque o login em produção exige cookie seguro.
- Backup do banco.

## Opções

| Opção | Custo | A favor | Contra |
|---|---|---|---|
| **A. Seu computador + Tailscale** | grátis | os dados ficam com vocês; nada exposto na internet | só funciona com o computador ligado; a outra pessoa instala o Tailscale |
| **B. VPS (ex.: Hostinger KVM 1)** | cerca de R$ 30/mês em contrato de 24 meses; renovação perto de R$ 60 | sempre no ar; roda o Docker que já usamos | você cuida de atualizações, segurança e backup |
| **C. Plataforma (ex.: Railway)** | estimativa de US$ 10 a 20/mês | publicar é simples | cobra em dólar e varia com o uso |
| **D. Oracle Cloud gratuito** | grátis | servidor próprio sem mensalidade | limite reduzido em 2026 e máquina ociosa pode ser recolhida |

Observações:
- **Tailscale:** o plano pessoal gratuito aceita até 6 usuários e é só para uso não comercial. Confirme se o recurso de HTTPS (`serve`) está incluído.
- **VPS:** confirme se há servidor no Brasil e o valor total cobrado na contratação.
- **Railway:** as estimativas encontradas são para bancos PostgreSQL, não MySQL.
- **Oracle:** um app para duas pessoas fica quase sempre ocioso, justamente o caso em que a máquina pode ser recolhida.

## Recomendação
1. **Começar pela opção A** para usar de verdade por algumas semanas, sem custo.
2. **Passar para a opção B** quando o computador ligado virar incômodo. O que for preparado para A serve para B.

## O que falta no projeto para publicar
1. A API servir as telas compiladas (ou um servidor na frente, como o Caddy).
2. `Dockerfile` e `docker-compose` de produção.
3. Configurar `APP_ORIGIN` e o proxy no `.env` (em preparo na melhoria de segurança).
4. Aplicar migrações com `prisma migrate deploy`.
5. Backup diário do MySQL, guardado fora da máquina, **com teste de restauração**.
6. Segredos novos para produção, diferentes dos de desenvolvimento.

## Decisões suas
- Seu computador costuma ficar ligado?
- Aceita pagar mensalidade? Até quanto?
- Precisa acessar fora de casa?

## Fontes
- [Railway pricing explained (DEV Community)](https://dev.to/abhijais1/railway-pricing-explained-plans-usage-rates-and-real-bills-in-2026-5h4l)
- [VPS barato no Brasil 2026 (Guia do Host)](https://guiadohost.com/2026/05/12/vps-barato-no-brasil-2026-compare-6-planos-de-entrada-e-descubra-o-melhor-custo-beneficio/)
- [Planos VPS da Hostinger (Kompare)](https://www.kompare.com.br/hostinger/servidor-vps/planos)
- [Oracle halves free tier (InfoQ)](https://www.infoq.com/news/2026/07/oracle-cloud-free-tier-limits/)
- [Oracle Always Free Resources](https://docs.oracle.com/en-us/iaas/Content/FreeTier/resourceref.htm)
- [Tailscale pricing](https://tailscale.com/pricing/)
- [Tailscale free plans](https://tailscale.com/docs/account/manage-plans/free-plans-discounts.md)
