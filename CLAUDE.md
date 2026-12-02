# LeafCore: landing page

## Contexto
- LeafCore é a marca de um desenvolvedor independente de Franca (SP). Atende todo o Brasil.
- Público: pequenos e médios negócios (comércios, restaurantes, mini mercados).
- Único contato: formulário de orçamento, enviado por e-mail via Resend. Sem WhatsApp.
- Sem preços, planos ou ofertas na página.
- Hospedagem: Cloudflare (Workers com arquivos estáticos).

## Estrutura
- `public/`: páginas, `app.js`, logo, favicon, fontes, `_headers`
- `src/worker.ts`: endpoint `POST /api/orcamento`
- `src/styles.css`: tema e componentes (gera `public/styles.css`, não editar o gerado)
- `test/worker.test.ts`: testes do endpoint
- `worker-configuration.d.ts`: tipos do Worker gerados por `npm run types` (não editar)
- `design/logo-original.png`: logo original; `public/logo.svg` é o redesenho em vetor

## Stack
- TypeScript no Worker e nos testes (Node roda `.ts` direto; só sintaxe que pode ser apagada, sem `enum`/`namespace`)
- JS ES6 no navegador (`public/app.js`), sem etapa de build, verificado com `// @ts-check` e JSDoc
- CSS com Tailwind CSS

## Comandos
`npm run build`, `npm run dev`, `npm test`, `npm run typecheck`, `npm run types` (após mudar o `wrangler.jsonc`), `npm run deploy` (publicar só quando o Felipe pedir)

## Visual
- Fundo preto `#000`, verde `#04fa62` (da logo), verde escuro `#00803a`, degradês em verde.
- Títulos: Bricolage Grotesque. Texto: Instrument Sans. Fontes hospedadas no próprio site.
- Assinatura: os quatro cantos da logo emoldurando a tela ilustrativa. Manter como único destaque animado; fora isso, só a entrada suave das seções ao rolar (`data-revelar`) e a rolagem suave dos links internos (feita no `app.js`). Por decisão do Felipe, as animações não respeitam o "reduzir movimento" do sistema.
- Referência de estrutura: página inicial da Odoo. Não copiar textos, ícones, ilustrações nem cores.
- Seguir como referência criada no `design/desk-full.png`

## Regras
- Textos em português do Brasil, diretos.
- Não inventar clientes, depoimentos, números ou garantias.
- A tela do topo é ilustrativa e deve continuar identificada assim.
- A CSP só permite arquivos do próprio site, sem script ou estilo embutido. Ao adicionar serviço externo, ajustar `public/_headers`.

## Pendências
- [ ] Confirmar textos dos "Projetos em andamento" e se podem ser públicos
- [ ] Confirmar os textos de "Como funciona" e a lista de recursos por segmento
- [x] Domínio `leafcore.com.br` (DNS na Cloudflare; e-mail da caixa na Hostinger, não mexer nos registros MX/SPF/DKIM) e domínio verificado no Resend
- [x] Publicado em `leafcore.com.br` e `www` (domínios no `wrangler.jsonc`); segredos na Cloudflare (`RESEND_API_KEY`, `CONTACT_TO`, `MAIL_FROM` = `LeafCore <orcamento@leafcore.com.br>`, sem acento)
- [ ] Telas reais dos projetos, quando liberadas
- [x] Imagem de compartilhamento (`public/og-image.png`, gerada de `design/og-image.html`; comando no próprio arquivo)
- [x] Página de política de privacidade (`public/privacidade.html`)
- [x] Prazo de guarda em `/privacidade`: sem prazo fixo; os pedidos ficam até a pessoa pedir a exclusão (decisão do Felipe)
- [ ] Avaliar Cloudflare Turnstile se chegar spam
