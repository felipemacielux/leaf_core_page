# Site da LeafCore

Landing page com formulário de orçamento. HTML + Tailwind CSS, um Cloudflare Worker em TypeScript (arquivos estáticos e `/api/orcamento`) e envio de e-mail pelo Resend.

## Rodar no computador

Requer Node 23.6 ou mais novo (roda os testes `.ts` sem compilar).

```bash
npm install
cp .dev.vars.example .dev.vars   # preencha os três valores
npm run build
npm run dev                      # http://localhost:8787
npm test
npm run typecheck                # Worker, testes e public/app.js
```

`onboarding@resend.dev` serve só para testes e envia apenas para o e-mail da própria conta Resend.
Ao mudar classes no HTML, rode `npm run build` de novo.
Ao mudar bindings no `wrangler.jsonc`, rode `npm run types` para atualizar `worker-configuration.d.ts`.

## Publicar

1. No Resend, verifique o seu domínio (os registros DNS são adicionados na Cloudflare) e crie uma chave de API.
2. `npx wrangler login`
3. `npm run deploy`
4. Cadastre os segredos. O comando pede o valor no terminal:

```bash
npx wrangler secret put RESEND_API_KEY
npx wrangler secret put CONTACT_TO     # e-mail que recebe os pedidos
npx wrangler secret put MAIL_FROM      # ex.: LeafCore <orcamento@seudominio.com.br>
```

5. No painel da Cloudflare, ligue o domínio ao Worker `leafcore-site`.
6. Envie um pedido pelo site publicado e confira se o e-mail chegou.

Nunca coloque a chave do Resend no código nem em arquivo versionado.
