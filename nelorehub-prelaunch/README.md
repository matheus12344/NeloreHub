# NeloreHub · Pré-lançamento

Landing page independente em Next.js 16, React 19, Tailwind CSS 4 e GSAP/ScrollTrigger.

**Produção:** https://nelorehub-prelaunch.vercel.app

## Condições aprovadas

- Pré-lançamento: **20 de novembro de 2026**.
- Primeiro lote: **40 vagas de sócio-fundador**.
- Mensal: **R$ 29,90/mês, com renovação automática mensal**.
- Anual: **R$ 299,00/ano, com renovação automática anual**, equivalente a R$ 24,92/mês. Economia de R$ 59,80 frente a 12 mensalidades.
- Acesso antecipado, recursos VIP, selo de fundador e canal exclusivo de bugs, sugestões e feedbacks no aplicativo, durante a assinatura ativa.
- Checkout: https://chk.eduzz.com/E05NYXRG9X.
- Checkout anual: https://chk.eduzz.com/G92KNX1ZWE.
- Compromisso do fundador: gravar um depoimento em vídeo com feedback e primeiras impressões após duas semanas de acesso.
- Evolução contínua: melhorias, novas funcionalidades e novos animais cadastrados ao longo do desenvolvimento.

O checkout foi verificado em 09/11/2026 e apresenta assinatura mensal de R$ 29,90. A condição mensal foi expressamente aprovada pelo responsável pelo projeto durante a implementação e substitui o acesso vitalício de R$ 297 dos documentos originais. Nenhuma compra foi efetuada.

O checkout anual foi inspecionado em 10/11/2026: NeloreHUB ANUAL, R$ 299,00 cobrados uma vez por ano, acesso por um ano e renovação automática anual. A referência de R$ 24,92/mês não representa cobrança mensal no plano anual. O seletor troca os valores, a periodicidade e o destino do botão de compra.

## Desenvolvimento

Requer Node.js 20.9 ou superior.

```sh
npm ci
npm run dev
```

Abra http://localhost:3000. Para outra porta: `node node_modules/next/dist/bin/next dev --port 3070`.

```sh
npm run typecheck
npm run build
npm start
```

As fontes são locais; visitantes não dependem de requisições ao Google Fonts. Não são necessárias variáveis de ambiente ou acesso ao banco da aplicação principal.

## Conteúdo e manutenção

- `src/lib/content.ts`: data, preço, checkout, site e FAQ.
- `src/components/landing.tsx`: seções, interações e demonstrações.
- `src/app/globals.css`: tokens da marca, layout e responsividade.
- `src/app/layout.tsx`: fontes e metadados.
- `src/app/opengraph-image.tsx`: imagem de compartilhamento gerada no build.
- `docs/DESIGN.md`: direção, auditoria e aplicação da skill unslop.

A contagem regressiva usa `2026-11-20T00:00:00-03:00`, início da data em Brasília, pois os documentos não especificam uma hora. Ela para em zero e passa a informar a chegada do pré-lançamento.

O número 40 representa as vagas anunciadas para o lote atual, e não um contador de vendas em tempo real. Uma futura abertura de 10 vagas adicionais depende de uma nova atualização de `launch.spots`; não existe agendamento automático. A landing não lê disponibilidade da Eduzz. O limite de vendas e os benefícios concedidos aos assinantes precisam ser administrados no checkout e no app. Esta entrega não altera configurações do produto Eduzz, webhooks, permissões ou o banco de dados do NeloreHub.

A ativação do produto anual no app não foi testada com uma compra real. O código local de integração reconhece o produto mensal `E05NYXRG9X` e um produto configurável em `EDUZZ_PRODUCT_ID_FOUNDER`. É necessário confirmar que a configuração de produção também reconhece `G92KNX1ZWE` como fundador e recebe os eventos do produto anual.

As interações de genealogia, ficha técnica, quiz e feedback são demonstrações identificadas como tal. O canal de envio de feedback real fica no aplicativo e requer o acesso de fundador. Nenhum formulário da landing coleta dados pessoais.

A vitrine troca de aba a cada 7 segundos quando está visível. Pausa fora da tela, com a aba do navegador oculta e durante hover. Interagir com as abas ou com a demonstração pausa a apresentação até que o visitante escolha reproduzir. Preferência por movimento reduzido mantém navegação manual. A chancela enviada pelo cliente está em `public/brand/chancela.png`; o original foi preservado em `Identidade Visual/Chancela acervo protegido.png`.

## Testes em navegador

```sh
npx playwright install chromium
# Com a página em execução em localhost:3070:
npm run test:e2e
```

Também é possível definir `PLAYWRIGHT_BASE_URL` para testar a produção e `PLAYWRIGHT_CHROMIUM_EXECUTABLE` para usar um Chromium já instalado.

Os testes cobrem oferta mensal/anual e seus checkouts, depoimento, atualizações, navegação por teclado, abas, gerações, quiz, FAQ, demonstração de feedback, menu mobile, ausência de overflow em 320/390/768/1440 px, movimento reduzido, fim da contagem e arquivos de SEO. O fluxo automático da vitrine é testado com avanço do relógio, pausa, retomada, saída da tela, controle manual e apresentação da chancela.

## Publicação

```sh
vercel --prod --yes --scope matheus12344s-projects
```

O diretório `.vercel` mantém o vínculo local com o projeto e é ignorado no controle de versão. Não publique credenciais.

## Créditos

Direção de interface com a skill **unslop**, de [Damir Sokolovsky (@heydamir)](https://heydamir.design/unslop), licenciada sob [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). O relatório em `docs/DESIGN.md` documenta sua aplicação.

Identidade oficial: os quatro arquivos fornecidos em `Identidade Visual/`, aplicados em `public/brand/`. O logotipo horizontal aparece no cabeçalho; o principal e a tag, no rodapé; o ícone aparece no favicon e nos atalhos do navegador. A paleta atual usa **#1D2E42** e **#D4BA80**. As exportações removem apenas margens vazias do fundo e ajustam a resolução, preservando desenho, proporção e cores. A imagem de compartilhamento também usa o logotipo oficial.

Fotografia: material existente do NeloreHub (`app/assets/images`). A imagem foi convertida para WebP e tratada visualmente por CSS. Não houve geração de imagens.

Inter, de Rasmus Andersson, e Space Mono, de Colophon Foundry, são distribuídas sob a SIL Open Font License; cópias das licenças estão em `docs/`. Ícones: Lucide, licença ISC. As demais dependências preservam suas respectivas licenças.
