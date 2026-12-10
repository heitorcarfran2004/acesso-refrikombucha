# +100 Receitas de Refrigerante Natural de Kombucha — área de acesso (app de membros)

Desde 10/12/2026 no modelo único (`apps/membros-base`). O app antigo ficou em `classico.html`.

    node servidor.cjs   # http://localhost:4281
    node apps/membros-base/montar.cjs apps/acesso-refrikombucha   # depois de mexer no config.js
    npx vercel deploy --prod --yes --scope heitors-projects-19283164   # dentro da pasta

- Login pelo e-mail da compra (função `membros` + `tracker.orders`). Links antigos `?l=basico`, `?l=completo`, `?l=alcool|licor|xarope|vinagre` seguem valendo; o localStorage antigo `rk-acessos` é lido.
- Plano Completo (R$ 27,90) é oferta do mesmo produto da Wiapy: libera pela regra `acesso_por_valor` do `tracker.app_config` (amount >= 2790).
- Extras (bumps) à venda no app: checkouts avulsos R$ 14,90, oferta "App 20% OFF" R$ 11,90. Loja: vinho, cerveja e chips (R$ 17,90).
- Conta de teste: acesso@refrikombucha.com (tracker.app_config `teste:`).
- Arquivos do guia/bônus gerados por `scripts/refrikombucha-app-arquivos.cjs`. Suporte: suportedigitalht@gmail.com.
