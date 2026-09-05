# GUIA — Plataforma CS2

Documento de continuidade. Atualizado ao fim de cada etapa.

## ESTADO ATUAL

Etapa atual:        1 — Fundação
Última atualização: 2026-09-05
Último commit:      fd4cb5d — Etapa 1, fundação do projeto
Situação:           BLOQUEADO

O bloqueio é único e pequeno: a migration inicial do banco não foi aplicada
porque o Prisma CLI só lê o arquivo `.env` da raiz, e a credencial do banco
está em `.env.local`. O agente não tem permissão de acessar arquivos `.env*`
nesta máquina, então a renomeação precisa ser feita por uma pessoa.
Todo o restante da Etapa 1 está pronto e verificado.

## PRÓXIMA AÇÃO

Renomear `.env.local` para `.env` na raiz do projeto e rodar
`npx prisma migrate dev --name inicial`; se passar, a Etapa 1 está completa e a
Etapa 2 (Autenticação) pode começar após aprovação.

## ETAPAS CONCLUÍDAS

### Etapa 1 — Fundação  ·  2026-09-05

O que foi feito:
- Verificado que o repositório remoto `MiguelRibasBerlese/cs_webserver` existe,
  está acessível e estava vazio.
- Projeto Next.js 15.5.25 inicializado com React 19.1.0, TypeScript em modo
  `strict` e Tailwind CSS v4 (configuração CSS-first, sem `tailwind.config.js`).
- Material de origem do projeto (dois `.docx`, três `.zip` de protótipo e
  extensão, e um arquivo `.dem` de 292 MB) movido para `material/`, que é
  ignorado pelo git. Nada disso é versionado.
- `.gitignore` estendido para cobrir `material/`, `*.dem`, o binário do parser
  Go, `tmp/`, `uploads/` e o artefato `nul` do Windows. `.env*` já era coberto
  pelo scaffold.
- Prisma instalado e fixado na versão 6.19.3, CLI e client na mesma versão.
- Schema da Seção 6.2 da especificação técnica transcrito em
  `prisma/schema.prisma`.
- Tokens visuais da Seção 3.1 do prompt reproduzidos em `src/app/globals.css`
  usando `@theme` do Tailwind v4. As três famílias tipográficas carregadas por
  `next/font/google` em `src/app/layout.tsx`.
- Diretórios da arquitetura criados: `src/dominio/`, `src/aplicacao/`,
  `src/infra/`, `src/compartilhado/`.
- Regra de lint que proíbe `src/dominio/` de importar infra, aplicação,
  framework ou I/O, verificada com um arquivo de teste que a regra rejeitou
  corretamente.

Arquivos criados:
- `prisma/schema.prisma` — modelo de dados: Jogador, Partida, Desempenho,
  Round, Temporada, e os enums Papel e Origem.
- `src/app/globals.css` — tokens de cor, tipografia e raio da Seção 3.1.
- `src/app/layout.tsx` — carrega Space Grotesk, JetBrains Mono e
  Plus Jakarta Sans como variáveis CSS.
- `src/app/page.tsx` — página mínima de espera. A landing page real é a Etapa 8.
- `eslint.config.mjs` — regra de pureza do domínio (arquivo modificado, não
  criado; veio do scaffold).
- `GUIA.md` — este documento.
- `src/dominio/.gitkeep`, `src/aplicacao/.gitkeep`, `src/infra/.gitkeep`,
  `src/compartilhado/.gitkeep` — apenas para o git registrar diretórios vazios.

Decisões tomadas:
- Prisma fixado em 6.19.3 — ver a tabela de decisões acumuladas.
- Model `Round` e campos de relação em `Desempenho` acrescentados ao schema —
  ver a tabela de decisões acumuladas.
- Liga, Sessao, FormacaoTime e ConfigPontuacao não foram modelados — ver
  PENDÊNCIAS.

Testes:
- `npx tsc --noEmit` → exit 0, nenhum erro.
- `npx eslint .` → exit 0, nenhum erro nem aviso.
- Regra de pureza do domínio: criado um arquivo temporário em `src/dominio/`
  importando o client do Prisma; o eslint acusou que o import é restrito por
  padrão de caminho, com a mensagem da regra. O arquivo foi removido depois da
  verificação.
- `npx prisma validate` → a sintaxe do schema passa; o comando para na variável
  de ambiente que o CLI não encontra, que é o bloqueio descrito acima.
- `npx prisma migrate dev --name inicial` → NÃO EXECUTADO. Bloqueado.
- Verificação de segredo antes do commit, exigida pela Seção 8 da
  especificação técnica: `git status --porcelain` filtrado por env, secret,
  token e key → saída vazia.

Desvios da especificação:
- O schema da Seção 6.2 não compila como publicado: `Jogador.desempenhos` e
  `Partida.rounds` declaram relações cujo outro lado não existe no texto. Foram
  acrescentados o model `Round` e os campos de relação em `Desempenho`. É o
  mínimo que o Prisma exige para validar, não uma releitura do modelo. Os
  campos de `Round` (`numero`, `vencedor`) vêm da descrição da Seção 6.1
  ("resultado individual de round dentro de uma partida"), que é tudo o que a
  especificação diz a respeito.
- A migration não foi aplicada, então o critério de aceite
  `npx prisma migrate status` ainda não passou. A Etapa 1 não está formalmente
  concluída até isso acontecer.

---

## DECISÕES ACUMULADAS

| Data | Decisão | Justificativa |
|---|---|---|
| 2026-09-05 | Backend em Next.js 15 com Route Handlers, sem NestJS | Decisão do dono do projeto, corrigindo a contradição das Seções 4.1, 4.6 e 5.1 da especificação técnica, que citavam NestJS em um ponto e Route Handlers em outro. Um único deploy, custo dentro do RNF-06, carga de dez usuários. |
| 2026-09-05 | O domínio não importa nada de infra, e isso é verificado por lint em todo commit | Exigência do dono do projeto. A regra vive em `eslint.config.mjs` e cobre `src/dominio/**`. Torna a pureza do domínio verificável em vez de convencional. |
| 2026-09-05 | Prisma fixado em 6.19.3, CLI e client na mesma versão | A tag `latest` do npm aponta hoje para `8.0.0-rc.13`, um release candidate, e a instalação resultou em CLI 8 com client 7, combinação incoerente. A linha 7 exige mover a URL do banco para um `prisma.config.ts` e instalar um driver adapter, duas dependências novas que a Seção 1.2 do prompt não permite instalar sem aprovação. A 6.19.3 aceita o schema da Seção 6.2 exatamente como publicado, sem dependência adicional. |
| 2026-09-05 | Model `Round` e campos de relação em `Desempenho` acrescentados ao schema | O Prisma não valida um schema com relação declarada de um lado só. É adição mecânica forçada pela ferramenta, registrada em comentário no próprio arquivo. |
| 2026-09-05 | Material de origem guardado em `material/`, fora do controle de versão | O `create-next-app` recusa inicializar em diretório que já contém arquivos, e o `.dem` de 292 MB não pode ser versionado: o RNF-11 manda descartar demos após a extração. |

## PENDÊNCIAS

- **Migration inicial não aplicada.** O Prisma CLI lê `.env`, o Next.js lê
  `.env.local`, e a credencial está no segundo. Renomear resolve. O agente não
  tem permissão para acessar arquivos `.env*` nesta máquina.
- **Rotação da senha do banco.** A URL de conexão do Neon foi colada no chat e
  está em texto claro no histórico da sessão. Trocar a senha no painel do Neon,
  em Connection Details, Reset password, e atualizar o arquivo de ambiente.
- **Qual camada do protótipo vale como fonte da verdade visual.** O `DESIGN.md`
  dos protótipos tem duas paletas contraditórias: a prosa das seções de cor,
  forma e elevação bate exatamente com a Seção 3.1 do prompt, mas o frontmatter
  YAML traz uma paleta Material Design 3 diferente, e 17 dos 18 `code.html`
  usam essa segunda paleta — bordas e textos em tons quentes de bege e marrom,
  raios remapeados, e 110 usos de classe de sombra que a Seção 3.2 proíbe. A
  única tela que reproduz a Seção 3.1 token a token é a de entrada.
  Recomendação registrada: valem a Seção 3.1 e a prosa do `DESIGN.md`; os
  `code.html` servem como referência de estrutura e layout, não de cor.
  **Precisa ser decidido antes da primeira tela, na Etapa 2.**
- **Go não está instalado nesta máquina.** É pré-condição da Etapa 3, o parser
  de demo. Não afeta a Etapa 1 nem a 2.
- **Extensão do modelo de dados.** Liga, Sessao, FormacaoTime e ConfigPontuacao
  não foram modelados: a Seção 6.2 os trata como identificadores soltos
  (`sessaoId` e `configId` são strings) e os campos deles são desconhecidos até
  o parser rodar. A proposta de extensão fica para a Etapa 3 ou 4, quando a
  saída real do `demoinfocs-golang` for conhecida. A Seção 6.2 é o mínimo, não
  o teto.
- **Vulnerabilidades transitivas em dependências.** O `npm audit` acusa 6
  ocorrências, 1 moderada e 5 altas, em `postcss` (dentro do `next`) e `mysql2`
  (dentro do `prisma`, e sequer usado, já que o banco é PostgreSQL). Corrigir
  exigiria subir para `next@16`, mudança de major fora da stack decidida.
  Reavaliar quando o Next 15 receber o patch.
- **Zod ainda não instalado.** Aprovado pela Seção 2.3 do prompt, mas nenhum
  código da Etapa 1 tem fronteira externa para validar. Entra na Etapa 2, junto
  com a autenticação.

## AMBIENTE

Variáveis já necessárias:

| Variável | Origem | Onde é usada |
|---|---|---|
| `DATABASE_URL` | Painel do Neon, em Connection Details: string de conexão do banco `neondb` com pooler | Prisma, no datasource do `schema.prisma` |

Variáveis previstas pelas etapas seguintes, ainda não configuradas:

| Variável | Origem | Quando entra |
|---|---|---|
| `STEAM_API_KEY` | steamcommunity.com/dev/apikey | Etapa 2, para buscar nome e avatar |
| `GC_AUTHORIZATION` | Cabeçalho de autorização usado pela extensão gamersclub-booster, em `src/lib/constants.js` | Etapa 4, cliente da API da Gamers Club |
| `GC_COOKIE` | Cookie de sessão da mesma extensão | Etapa 4, cliente da API da Gamers Club |

Nenhum valor de variável é registrado neste documento, em commit ou em log.
