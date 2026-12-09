# Integração genealógica ABCZ

Implementação incremental no `web-admin` (Next.js 16.3.3, React 19, Prisma 5.22, PostgreSQL e Supabase). O aplicativo Expo não foi alterado. O provedor simulado deixou de ser usado em produção. Não há fallback fictício quando o serviço está indisponível.

## Contrato oficial inspecionado em 10/10/2026

WSDL: https://www.abczstat.com.br/softwareterceiros/eletro.asmx?WSDL

Namespace e prefixo de SOAPAction: `https://www.abczstat.com.br/softwareterceiros/`. Transporte SOAP 1.1, `text/xml; charset=utf-8`, exclusivamente no servidor.

| Operação | Parâmetros reais | Uso |
| --- | --- | --- |
| `PesquisarAnimalRGD_GEN` | `raca_sigla`, `graudesangue_sigla`, `sexo`, `rgd`, `software` | Modo GEN, RGD de animal **sem SUI**, conforme restrição oficial |
| `PesquisarAnimalSUI_GEN` | `seriealfa`, `rgn`, `software` | Modo GEN, Série Alfa + RGN, inclusive zeros iniciais |
| `PesquisarGenealogia` | `criador_codigo`, `login`, `senha`, `seriealfa`, `rgn`, `raca_sigla`, `graudesangue_sigla`, `sexo`, `rgd`, `software` | Alternativa configurável para o convênio com autenticação |
| `PesquisarAnimalQualquerChave` | `ddg_criador`, `codigo_fazenda`, `raca_sigla`, `graudesangue_sigla`, `sexo`, `serie`, `rgn`, `rgd` | Investigada; não utilizada, pois as operações GEN já retornam animais pesquisados e ascendentes |

Referências por operação: [RGD_GEN](https://www.abczstat.com.br/softwareterceiros/eletro.asmx?op=PesquisarAnimalRGD_GEN), [SUI_GEN](https://www.abczstat.com.br/softwareterceiros/eletro.asmx?op=PesquisarAnimalSUI_GEN), [PesquisarGenealogia](https://www.abczstat.com.br/softwareterceiros/eletro.asmx?op=PesquisarGenealogia).

O WSDL destas operações não expõe consulta por nome nem um argumento SUI em campo único. O nome manual permanece disponível. `AnimalParaGenealogia` fornece nome, registros, série, raça, grau de sangue, sexo, nascimento e referências `pai`/`mae` do tipo `PaisOT`. Não fornece um ID numérico externo. `externalId` é uma chave composta explicitamente marcada `SUI:...` ou `RGD:raça:grau:sexo:registro`; não é um ID local do NeloreHub.

A lista `animaisDaGenealogia` é associada aos pais por SUI ou pelos quatro qualificadores RGD, nunca pela ordem ou pelo nome. Vínculos ambíguos permanecem incompletos. Ciclos são interrompidos; a árvore suporta até seis gerações de ascendentes. Campos ausentes permanecem nulos.

## Configuração

Use [.env.abcz.example](../.env.abcz.example) como complemento da configuração existente em `.env.local`. O `.env.example` original contém trechos de codificação mista e foi preservado. Nenhum segredo foi adicionado aos arquivos reais de ambiente.

Obrigatórios para todas as modalidades: `ABCZ_SOFTWARE_ID` fornecido pela ABCZ e `ABCZ_IMPORT_SECRET`, aleatório com pelo menos 32 caracteres. O segredo assina a confirmação por 30 minutos, vinculada ao usuário e ao cadastro; mantenha o mesmo valor em todas as instâncias do servidor. Rotacioná-lo invalida confirmações pendentes.

`ABCZ_OPERATION=GEN` usa as duas operações GEN e não envia login/senha, pois esses parâmetros não existem em seus contratos. Se a autorização exigir `PesquisarGenealogia`, selecione `ABCZ_OPERATION=PesquisarGenealogia` e configure também `ABCZ_USERNAME`, `ABCZ_PASSWORD` e `ABCZ_CREATOR_CODE`. Não troque automaticamente de modalidade diante de erro de autorização.

O endpoint padrão já é oficial; `ABCZ_SOAP_URL` permite substituir por um endpoint HTTPS de convênio. A URL e o método nunca vêm da requisição do navegador. Configurações opcionais: `ABCZ_TIMEOUT_MS` (100–30000, padrão 12000), `ABCZ_CACHE_TTL_SECONDS` (0–3600, padrão 300) e `ABCZ_RATE_LIMIT_PER_MINUTE` (1–60, padrão 10). Ajuste os limites às condições concedidas pela ABCZ. Não há sincronização recorrente.

O acesso exige uma sessão **verificada pelo Supabase** com `app_metadata.role=admin` ou ID em `ABCZ_ADMIN_USER_IDS`. `user_metadata`, e-mail enviado pelo cliente e assinatura paga não concedem permissão. O projeto atual tem utilitários Supabase, mas não possui login administrativo web ou controle de papel nas rotas existentes; esta feature não cria um novo sistema de login. A sessão administrativa precisa estar estabelecida no navegador para a consulta funcionar. Sem sessão, a interface informa o erro e permite continuar o cadastro manual.

O catálogo de animais é compartilhado entre administradores no schema atual, sem campo de tenant. O cache e a confirmação são isolados por usuário. Cache, deduplicação de requisições simultâneas e rate limit são locais à instância, com memória limitada para o cache; se a implantação tiver múltiplas réplicas, estes controles precisam de armazenamento compartilhado para garantir uma cota global. Importações duplicadas usam bloqueio transacional PostgreSQL por chave canônica.

XML é validado e limitado a 2 MiB e 30 níveis; DTD/ENTITY são rejeitados e o parser não carrega recursos externos. Faults, erros de autenticação e falhas de conexão são traduzidos para mensagens sem respostas SOAP brutas ou credenciais nos logs.

## Fluxo de uso e persistência

1. Abra Novo Animal ou Editar Animal. A consulta aparece nas abas Identificação e Genealogia.
2. Escolha RGD e preencha o RGD do cadastro, sigla oficial da raça, grau de sangue e sexo; para animais SUI, use Série Alfa + RGN. Não se presume uma sigla de raça a partir do nome de exibição.
3. No cadastro novo, a consulta automática aguarda 700 ms após os identificadores completos. Na edição, fica desligada por padrão. O botão permite consultar ou atualizar sob demanda; atualização ignora cache. Alterações de chave cancelam/invalidam respostas anteriores.
4. Confira nome, registros, sexo, raça, nascimento e árvore. Havendo alternativas, selecione uma. Nenhum resultado é aplicado antes da confirmação.
5. **Confirmar e preservar dados existentes** mantém cada parente manual já preenchido. **Confirmar substituição dos parentes apresentados** autoriza substituir os parentes retornados pela ABCZ; parentes não retornados são preservados. Não se mistura um nome antigo com o registro de outro animal.
6. A confirmação preenche a aba Genealogia. Nome, RGD e nascimento do animal principal são preenchidos somente se estiverem vazios. Os outros dados do formulário permanecem intactos. Nome/RGD dos parentes exibem a origem por campo. Os campos continuam editáveis.
7. Salve pelo botão existente. O backend verifica a confirmação assinada, permissões, identidade e duplicação. Se o RGD mudar após a confirmação, o salvamento pede nova consulta. Tokens expiram após 30 minutos.
8. Ao reabrir, pais e avós vêm de `AnimalGenealogy`; a árvore completa confirmada, série/RGN, identificação externa e data vêm de `Animal.pedigree.abcz`. A ficha pública também mostra a árvore completa em uma seção expansível, identificada como registro da última consulta. Alterações manuais ficam nos cartões atuais.

Antes de salvar, a ação **Cancelar vinculação ABCZ pendente e manter campos como dados manuais** permite abandonar uma confirmação expirada/indesejada e continuar o cadastro. O snapshot já salvo, quando existente, continua protegido.

**Migrations: nenhuma.** Nenhuma tabela/campo foi removido ou adicionado. Outras chaves do JSON `pedigree` são preservadas. `AnimalGenealogy.source` distingue ABCZ/manual/misto e `lastUpdatedAt` recebe a data da consulta confirmada; edições manuais não alteram a data de sincronização. `fieldSources` diferencia os campos oficiais e manuais. Não são criados registros de catálogo para ascendentes, e chaves ABCZ nunca são gravadas em `fatherId`/`motherId` como se fossem IDs locais. Links locais antigos só são limpos quando a identidade do parente é alterada.

Criação e edição usam transações para gravar genealogia e snapshot juntos. O bloqueio por chave externa e a verificação do snapshot impedem importar o mesmo animal ABCZ em dois cadastros, inclusive com diferenças de caixa/espaçamento normalizadas. Dados manuais existentes que ainda não têm snapshot não são mesclados automaticamente por nome ou apenas RGD; sua identificação exige confirmação humana.

API principal: `POST /api/genealogy`, corpo `{ query, animalId?, refresh? }`; resposta com `found`, `message`, `candidates: [{ genealogy, importToken }]`. O endpoint legado `GET /api/genealogy/[rgd]?race=...&bloodGrade=...&sex=...` permanece, agora com os qualificadores oficiais e proteção administrativa. Consulta sem resultado retorna HTTP 200 com `found=false`; falhas retornam códigos HTTP apropriados. Snapshot enviado diretamente pelo cliente é ignorado; só a confirmação assinada cria/atualiza dados confiáveis da ABCZ.

## Arquivos

Criados:

- `src/services/abcz/abcz.service.ts`: validação, SOAP, XML, normalização, cache e timeout.
- `src/services/abcz/abcz.access.ts`: sessão administrativa e rate limit.
- `src/services/abcz/abcz.import.ts`: assinatura e persistência do snapshot confirmado.
- `src/services/abcz/abcz.persistence.ts`: proteção de duplicados e links locais.
- `src/services/abcz/abcz.http.ts`: resposta HTTP compartilhada.
- `src/app/api/genealogy/route.ts`: consulta por RGD/SUI.
- `src/components/ABCZGenealogyPanel.tsx`: consulta, seleção, conferência e confirmação.
- `src/components/ABCZAncestry.tsx`: árvore completa com dados parciais explícitos.
- `tests/`, `vitest.config.ts`, `.env.abcz.example` e este documento: testes, fixtures e configuração.

Modificados:

- `src/lib/genealogy/genealogy-provider.ts`: contrato tipado compartilhado; removida a instância mock usada em produção.
- `src/app/api/genealogy/[rgd]/route.ts`: adaptação do endpoint existente ao serviço oficial.
- `src/components/AnimalFormModal.tsx`: reutilização do formulário, confirmação e envio do token no salvamento.
- `src/components/PedigreeTree.tsx` e `src/app/animais/[id]/page.tsx`: origem dos dados e árvore persistida na ficha existente.
- `src/app/api/animais/route.ts` e `src/app/api/animais/[id]/route.ts`: validação e persistência transacional; edição parcial preserva campos genealógicos omitidos.
- `package.json` / `package-lock.json`: parser XML, Vitest, Testing Library, jsdom e comandos de teste.
- `.gitignore`: permite versionar somente o exemplo de configuração ABCZ, mantendo os arquivos reais de ambiente ignorados.

## Testes e validação

`npm test` executa os testes de contrato, transporte, XML, relações, cache, permissões, assinatura, duplicação, rotas, formulário e seleção. Fixtures são **sintéticas**, modeladas no WSDL; não representam validação em produção.

Para testar um animal real autorizado, configure as credenciais e `ABCZ_TEST_RGD`, `ABCZ_TEST_RACE`, `ABCZ_TEST_BLOOD_GRADE`, `ABCZ_TEST_SEX`, ou `ABCZ_TEST_SERIE_ALFA` + `ABCZ_TEST_RGN`. Em PowerShell:

```powershell
$env:ABCZ_RUN_LIVE_TEST = 'true'
npx vitest run tests/abcz.live.test.ts
```

O teste real exige encontrar o animal informado. Não imprime dados do animal ou credenciais. Para conferir pela web, estabeleça a sessão administrativa, execute `npm run dev`, abra `/animais`, consulte, confirme, salve e reabra. Confira os pais e registros com a referência oficial fornecida pela ABCZ.

Teste opcional do PostgreSQL (preferir homologação):

```powershell
$env:ABCZ_RUN_DB_TEST = 'true'
npx vitest run tests/abcz.database.test.ts
```

Este teste cria/edita um registro somente dentro de uma transação, verifica reabertura e duplicação, e faz rollback intencional; não deixa registros no banco. O código verifica a ausência do marcador após rollback.

Validação neste ambiente: os testes automatizados com mocks passaram; TypeScript e build de produção passaram. Lint dos novos serviços/componentes/testes passou. O lint global contém problemas preexistentes em módulos como galeria, dashboard, Eduzz, inicialização do formulário e artefatos `.vercel`; eles não foram refatorados nesta feature. O teste do PostgreSQL real foi tentado e **falhou na conexão antes de qualquer gravação**, com `tenant/user not found`. `.env` e `.env.local` usam a mesma conexão indisponível. A consulta SOAP real **não foi executada**, pois não há `ABCZ_SOFTWARE_ID` nem credenciais de convênio no ambiente. O WSDL e as páginas das operações foram acessados com sucesso.

Resultado da execução final de `npm test`: **73 testes aprovados, 2 testes opcionais ignorados** (consulta ABCZ real e PostgreSQL real). A tentativa separada de PostgreSQL falhou conforme descrito acima. `npx tsc --noEmit` e `npm run build` foram concluídos com sucesso. O lint focado em serviços ABCZ, contratos, componentes novos, árvore, rotas de consulta e testes foi concluído com sucesso.

Limitações a resolver para homologação: conexão PostgreSQL válida, autorização/configuração oficial ABCZ e sessão administrativa Supabase. Não foi validado salvamento real no banco nem resposta real de genealogia. A árvore é limitada a seis gerações para controlar tamanho/ciclos; não há busca externa por nome nem sincronização recorrente. O cache e rate limit locais requerem adaptação para cotas globais em múltiplas instâncias. A persistência deve ser habilitada/configurada pelo operador apenas dentro das condições do convênio autorizado.
