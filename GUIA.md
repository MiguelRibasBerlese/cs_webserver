# GUIA — Plataforma CS2

Documento de continuidade. Atualizado ao fim de cada etapa.

## ESTADO ATUAL

Etapa atual:        1 — Fundação
Última atualização: 2026-09-09
Último commit:      o commit que traz esta atualização é o mais recente de
                    `main`. Confira com `git log --oneline -1`
Situação:           CONCLUÍDA

Todos os critérios de aceite da Etapa 1 passaram. A migration inicial foi
aplicada em 2026-09-09, com autorização explícita do dono do projeto para o
agente rodar `npm run db:migrate` nesta máquina. O banco está em sincronia com
o schema.

## PRÓXIMA AÇÃO

Começar a **Etapa 2 — Autenticação**, descrita na Seção 6 do
`docs/prompt-1-execucao-inicial.md`. O que ela exige:

```
Steam OpenID 2.0 (sem OAuth, sem senha)
Sessão em cookie httpOnly, Secure, SameSite
Persistir Steam ID 64 como identificador permanente
Buscar nome e avatar na Steam Web API no primeiro acesso
Distinção entre papel de administrador e membro
Middleware protegendo rotas autenticadas
Tela de entrada reproduzindo o protótipo
```

Aceite: login completo com Steam, sessão persistida entre recargas, rota
protegida retornando 401 sem sessão, papel verificado no servidor e nunca no
cliente.

Pré-condições antes da primeira linha de código: `STEAM_API_KEY` no
`.env.local`, obtida em steamcommunity.com/dev/apikey, e instalar o Zod, já
aprovado pela Seção 2.3 do prompt. A tela de entrada segue a regra de tradução
do protótipo registrada mais abaixo neste documento.

Este documento não registra o sha do próprio commit que o atualiza: um commit
não pode conter o próprio identificador, e tentar isso já produziu commits só
para corrigir o sha, o que faz o git parecer adiantado em relação ao guia na
retomada. O guia e o `main` estão em dia quando o commit mais recente é o que
carrega a atualização deste documento.

## MODO LAN  ·  2026-12-24  ·  branch `lan`

Desvio pedido pelo dono do projeto: antes da Etapa 2, uma entrega avulsa para a LAN, com
dados vindos do servidor alugado na FireGames em vez da Gamers Club.

Fluxo: o painel (`/lan`) monta os times e gera um comando; o organizador cola no
console da FireGames; o MatchZy baixa a partida e envia cada round para o site; o
telão (`/lan/telao`) consulta o estado a cada 2 segundos.

- Regras puras em `src/dominio/lan/`, testadas em `testes/lan.teste.ts` (`npm test`).
- Cadastro dos jogadores em `/lan/cadastro` com "Entrar com a Steam" (OpenID, sem chave de API).
  Só cadastra: não cria sessão nem dá acesso ao painel. O cadastro manual do painel fica de reserva.
- Mapa por veto (`src/dominio/lan/veto.ts`): os 11 mapas de bomba do Competitivo, bans alternados começando pelo time B, sobra um.
  O organizador clica pelos capitães e pode desfazer. O mapa direto continua disponível no painel.
- Lados (`src/dominio/lan/lados.ts`): o padrão é a faca, e o painel pode fixar quem começa de CT (`map_sides`). O MatchZy não avisa o
  resultado da faca: o lado sai do `winner.side` do primeiro round, e as trocas seguem a conta do plugin (12, 27, 33...).
- Uma partida encerrada pode sair do ranking pelo painel (vira `CANCELADA`, sem apagar os dados).
- Entrada do MatchZy validada em `src/aplicacao/lan/esquemas.ts`.
- `npm run lan:simular -- '<comando do painel>'` faz o papel do servidor de CS2.
- Variáveis em `.env.exemplo`: `SENHA_ORGANIZADOR`, `SEGREDO_LAN`, `URL_PUBLICA`.

Servidor verificado em 2026-12-24: MatchZy 0.8.15-fg6, com saída para a internet
confirmada. O que a versão 0.8.15 obriga (conferido no código-fonte dela):

| Comportamento | Tratamento |
|---|---|
| `winner.team` do round é quem lidera, não quem venceu | vencedor sai da diferença de placar |
| quem desconecta some das estatísticas | a última conhecida é preservada |
| `map_result` não traz jogadores e sai junto com o último round | MVP calculado do último round, em qualquer ordem |
| KAST, first kill, trade e clutch 1v3+ vêm zerados | não são exibidos nem pesam na nota |
| quem não está no elenco é expulso | reservas entram como espectadores |
| cabeçalhos aparecem no console | um token por partida |

### Times equilibrados, tags e estatísticas  ·  2026-12-26

- Equilíbrio (`src/dominio/lan/forca.ts` e `equilibrio.ts`): level e HLTV com o mesmo peso, corrigidos em até 3 levels pelas
  partidas da LAN. Entre todas as divisões, vale a menor diferença de soma e de composição por tier. Aceita juntar e separar pares.
  Cancelar e criar de novo devolve uma divisão que muda mais do que um par.
- **Level, tier e HLTV são privados.** Ficam só no banco (`nivelLan`, `tierLan`, `hltvLan`) e só saem em rotas do organizador
  (`/api/lan/forcas` e `/api/lan/partidas/[id]/equilibrio`). O repositório é público: não coloque a lista em código nem em teste.
- Quem não tem avaliação conta como level 17.
- Tags (`src/dominio/lan/tags.ts`): uma por jogador, sem repetir, só no fim da partida e só com campos que o MatchZy preenche.
- MVP do campeonato: maior nota entre quem jogou pelo menos metade das partidas de quem mais jogou.
- Partida cancelada depois de começar pode voltar: aba Ranking do painel, "Fora do ranking" (`contarNoRanking`).
- `montarVisao` (`src/aplicacao/lan/visao.ts`) monta tudo o que é público. `obterEstatisticas` alimenta a aba aberta.

MVP: maior nota do time vencedor. Pesos em `src/dominio/lan/pontuacao.ts`.

Conferido de novo em 2026-12-24, fora da máquina do dono: 20 testes, TypeScript, ESLint,
migrations em PostgreSQL vazio, build com `next/font/google` e duas partidas simuladas.

Publicação: a produção da Vercel sai da `main`. O servidor de CS2 precisa usar o endereço
de produção, porque os de preview podem pedir login. Na Vercel, `URL_PUBLICA` é opcional.

O build de produção da Vercel aplica as migrations pendentes (`build:vercel`), só em
`VERCEL_ENV=production`. `migrate deploy` nunca apaga nem reinicia o banco.
A trava de migração do Prisma fica desligada nesse passo, porque o pooler do Neon a deixa presa e a
publicação falha com P1002. Por isso, não publique duas migrações novas ao mesmo tempo.

### Visual do modo LAN  ·  2026-12-24

Redesign total pedido pelo dono do projeto. Substitui, nas telas da LAN, a paleta e as regras visuais da
Seção 3 e do `DESIGN.md` (inclusive a tabela de tradução do protótipo, mais abaixo).

- Preto e laranja, a cor do abacaxi da logo. Tokens em `src/app/globals.css`.
- O time A é sempre laranja e o B, sempre claro, em todas as telas. Não use azul para um time: laranja e azul
  são as cores de TR e CT no jogo, e aqui a cor é do time, que troca de lado.
- As animações partem da granada da logo: explosão circular e ondas de choque. Cada round é uma bala.
- Uma fonte só, a Saira, com largura variável. Logo do grupo em `public/logo/`.
- Telão em `src/app/lan/telao/`: tudo é medido em `--u` (1px numa tela de 1920x1080), então cabe em qualquer TV sem rolar.
  No celular, a página rola e as cenas do fim ficam uma embaixo da outra.
- `eventos.ts` compara duas leituras do estado e decide as animações de tela cheia (mapa, início, round).
  Só usa dados que o MatchZy envia no fim do round. O mapa decidido é revelado sempre, no fim do veto ou logo
  depois do sorteio e da última escolha quando o organizador já marcou o mapa.
- No fim da partida o telão reveza MVP da partida, destaques com as tags, placar, ranking e, a partir da
  segunda partida, MVP do campeonato. As setas do teclado trocam de cena.
- `/lan/estatisticas` é aberta a todos: partida atual, ranking e histórico. Não mostra level nem tier.
- No telão as animações rodam mesmo com os efeitos do Windows desligados. Toda tela aberta recarrega sozinha
  em até um minuto depois de um deploy (`/lan/versao`).
- Fotos dos mapas em `public/mapas/`: imagens da Valve, via [MurkyYT/cs2-map-icons](https://github.com/MurkyYT/cs2-map-icons).
- `/lan/demo` mostra uma partida inventada do começo ao fim, sem banco. Serve para conferir a TV antes da LAN.
- `public/qr-cadastro.svg` aponta para o endereço de produção. Se o endereço mudar, gere outro.
- Página inicial: a granada da logo cai na foto do mapa e a estilhaça; cada toque nela troca o mapa.
  Com uma partida ao vivo, o placar aparece no lugar do convite.
- O painel (`/lan`) tem três abas. Partida: quem joga, como dividir, mapa e depois a partida em andamento.
  Jogadores: cadastro manual, remoção e os níveis do equilíbrio. Ranking.
- Dependências novas: `motion` (animações), `canvas-confetti` (MVP) e `@phosphor-icons/react` (ícones).

Pendente: teste contra o servidor real, porque o `-fg6` é uma modificação da
FireGames que não temos como ler. O painel é por senha única; sessão de membro com Steam segue na Etapa 2.

## ETAPAS CONCLUÍDAS

### Etapa 1 — Fundação  ·  iniciada em 2026-09-05, concluída em 2026-09-09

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
- `prisma/migrations/20260909225253_inicial/migration.sql` — migration inicial,
  gerada pelo Prisma a partir do schema e aplicada ao banco em 2026-09-09.
- `docs/prompt-1-execucao-inicial.md` e `docs/prompt-2-continuacao.md` — os dois
  prompts que governam o projeto, agora versionados. Até 2026-09-09 existiam
  apenas como anexo de conversa, que é exatamente o tipo de dependência de
  contexto efêmero que este guia existe para eliminar.
- `audit-etapa1.json` — saída bruta de `npm audit --json` em 2026-09-09,
  guardada como evidência datada. A leitura está em PENDÊNCIAS.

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
- `npm run db:migrate -- --name inicial` → executado em 2026-09-09. Criou e
  aplicou `prisma/migrations/20260909225253_inicial/migration.sql`, que cria os
  enums `Papel` e `Origem` e as tabelas `Jogador`, `Partida`, `Desempenho`,
  `Round` e `Temporada`. O Prisma Client foi regerado na 6.19.3.
- `npm run db:status` → `1 migration found in prisma/migrations` e
  `Database schema is up to date!`. É o critério de aceite
  `npx prisma migrate status` da Seção 6, agora satisfeito.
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
- A migration ficou pendente entre 2026-09-05 e 2026-09-09, porque o agente não
  tinha autorização para ler `.env*`. Resolvido: o dono do projeto autorizou, o
  comando rodou e o critério de aceite passou. Nenhum valor de variável apareceu
  em log nem em commit — os scripts `db:*` entregam o arquivo ao `dotenv-cli`,
  que não imprime o conteúdo.

---

## TRANSMISSÃO DA LAN

`/lan/transmissao` roda no PC espectador e mostra na TV o vídeo do CS2 com placar e cartões. `/lan/transmissao/demo` simula tudo sem CS2 nem banco.

- **Vídeo:** o navegador captura a janela do jogo (`getDisplayMedia`), no tamanho dela, até 4K. A barra de controles mostra a resolução e os fps que chegam. Nada sobe para a internet.
- **Som:** sai do CS2, no dispositivo escolhido no jogo. O `3664_transmissao.cfg` usa `snd_mute_losefocus 0`, porque o jogo se cala quando a página fica na frente.
- **Câmera:** `spec_autodirector` não troca de jogador em servidor comum. `src/aplicacao/lan/camera.ts` escolhe quem mostrar, e o `3664-camera.bat` (porta 3665) leva a ordem ao CS2. A nota soma inimigo perto e na mira (agora e um segundo à frente), tiro, dano, kill, plant, desarme e quem ficou sozinho no time. Fica em um arquivo à parte: se o antivírus barrar, vídeo e dados continuam.
- **Sem mexer em janelas:** o `3664_transmissao.cfg` abre com `exec_async` um laço que lê o `3664_alvo.cfg` cinco vezes por segundo, e o programa
  escreve ali `slot1` a `slot10`. Apertar a tecla exige pôr o CS2 na frente por um instante, e na LAN isso travou o vídeo. `caminho.ts` confere pelos dados
  do jogo se a câmera obedeceu; se não, volta para a tecla e pede a F10, que religa o laço. **Falta conferir no CS2 de verdade.**
- **Quem deu .ready e a pausa:** o MatchZy 0.8.15 não avisa nenhum dos dois. O comando do painel também liga o registro do servidor
  (`log on; logaddress_add_http`), que chega em `/api/matchzy/registro/[token]`. `registro.ts` tira só `.ready`, saída, pausa e troca de mapa; o texto do chat
  não é guardado. O endereço é sempre o mesmo, então colar o comando de novo não repete o envio. Na transmissão, a pausa vem do próprio CS2
  (`paused`, `timeout_ct`, `timeout_t`), e o registro diz quem pediu. **Falta conferir no servidor da FireGames.**
- **Visão de cima:** com o jogo calmo, `alto.ts` acha o ponto com mais jogadores e o programa escreve `spec_mode 4` e `spec_goto` no `3664_alto.cfg`, que a F9 executa. Desce no primeiro tiro ou confronto, e fica fora da Nuke e da Vertigo.
- **Clipes:** o botão "Gravar clipes" pede uma pasta e passa a guardar os últimos 80 segundos na memória, em H.264. `lances.ts` reconhece 3K, 4K, ace, clutch contra dois
  ou mais e desarme com até 3 segundos, e só vale o que a câmera mostrou. `mp4.ts` corta o trecho e monta um MP4 comum. A tecla C salva os últimos 30 segundos.
  O clipe sai sem som e sem o placar da página. Nada vai para a internet, e desligado não grava nada. **Falta medir o peso no PC com o CS2 aberto.**
- **Xray e rastros:** `spec_show_xray 1` no `.cfg` do espectador e `sv_grenade_trajectory_time_spectator` na configuração que o MatchZy baixa.
- **Dados:** o CS2 envia o Game State Integration para `http://localhost:3664`, onde atende o `public/transmissao/3664-transmissao.bat`. O arquivo também grava os `.cfg` na pasta do jogo. O CS2 só manda os dados dos dez jogadores para quem está de espectador.
- **Leitura:** `src/aplicacao/lan/gsi.ts` traduz o pacote e decide a cena. O telão continua cobrindo veto, aquecimento, intervalo e fim, e serve de reserva se o vídeo cair.
- **Entrada:** quando a cena passa sozinha do telão para o jogo, `entrada.tsx` cobre a tela com os dois times e troca o fundo por trás. A tecla J pula a animação.
- **Bomba:** `src/aplicacao/lan/leitor.ts` guarda a hora da explosão, porque o CS2 troca a contagem pela do desarme. "Dá tempo" compara as duas: 5 s com kit, 10 s sem.
- **Estatísticas:** aparecem uns 8 s no fim de cada round e, a cada cinco, ficam até quase o fim da compra. A tecla P prende na tela. K, D e A vêm do CS2; ADR e HS%, do site.
- **Munição:** desde março de 2026 o CS2 conta a reserva em pentes. O leitor aceita o pacote em pentes ou em balas, porque falta conferir com o jogo real.
- **Conta que filma:** basta o cadastro com a Steam. O JSON do MatchZy leva como espectador todo cadastrado que não joga a partida.
- O `.bat` precisa de CRLF e só ASCII. Os desenhos em `public/armas` são do CS2, da Valve, pelo pacote npm `@cs2-toolkit/assets`.

---

## DECISÕES ACUMULADAS

| Data | Decisão | Justificativa |
|---|---|---|
| 2026-09-05 | Backend em Next.js 15 com Route Handlers, sem NestJS | Decisão do dono do projeto, corrigindo a contradição das Seções 4.1, 4.6 e 5.1 da especificação técnica, que citavam NestJS em um ponto e Route Handlers em outro. Um único deploy, custo dentro do RNF-06, carga de dez usuários. |
| 2026-09-05 | O domínio não importa nada de infra, e isso é verificado por lint em todo commit | Exigência do dono do projeto. A regra vive em `eslint.config.mjs` e cobre `src/dominio/**`. Torna a pureza do domínio verificável em vez de convencional. |
| 2026-09-05 | Prisma fixado em 6.19.3, CLI e client na mesma versão | A tag `latest` do npm aponta hoje para `8.0.0-rc.13`, um release candidate, e a instalação resultou em CLI 8 com client 7, combinação incoerente. A linha 7 exige mover a URL do banco para um `prisma.config.ts` e instalar um driver adapter, duas dependências novas que a Seção 1.2 do prompt não permite instalar sem aprovação. A 6.19.3 aceita o schema da Seção 6.2 exatamente como publicado, sem dependência adicional. |
| 2026-09-05 | Model `Round` e campos de relação em `Desempenho` acrescentados ao schema | O Prisma não valida um schema com relação declarada de um lado só. É adição mecânica forçada pela ferramenta, registrada em comentário no próprio arquivo. |
| 2026-09-05 | Material de origem guardado em `material/`, fora do controle de versão | O `create-next-app` recusa inicializar em diretório que já contém arquivos, e o `.dem` de 292 MB não pode ser versionado: o RNF-11 manda descartar demos após a extração. |
| 2026-09-05 | `dotenv-cli` como dependência de desenvolvimento, e os comandos do Prisma sempre pelos scripts `db:*` do `package.json` | O Prisma CLI lê `.env`, o Next.js lê `.env.local`. Renomear o arquivo criaria divergência entre o que a aplicação lê e o que o Prisma lê, e `.env.local` é a convenção do Next.js. O `dotenv-cli` carrega o arquivo certo apenas para o comando do Prisma, sem mexer na convenção. Decisão do dono do projeto, que aprovou a dependência. Nunca chamar `npx prisma migrate` direto: use `npm run db:migrate`, `db:deploy`, `db:status` ou `db:studio`. |
| 2026-09-09 | Go 1.27.0, instalado pelo winget, e não a 1.27.1 | O `demoinfocs-golang` v5.2.0 exige Go 1.24.0 no mínimo, então a 1.27.0 atende com folga. O manifesto do winget só publica até a 1.27.0. O MSI oficial da 1.27.1 foi baixado do go.dev e o SHA256 conferiu com o publicado (`54dbabbc…c6e7`), mas o `msiexec` falhou com 1603, erro 1402 gravando em HKLM: falta de elevação. Verificado depois que a 1.27.0 seguia íntegra (`go version go1.27.0 windows/amd64`, em `C:\Program Files\Goin`). Subir um patch exigindo terminal de administrador é atrito sem ganho. Decisão do dono do projeto. |
| 2026-09-09 | Os dois prompts do projeto versionados em `docs/` | `prompt-1-execucao-inicial.md` e `prompt-2-continuacao.md` são a fonte das etapas, dos critérios de aceite e das regras de trabalho. Viviam só como anexo de conversa. Ficam em `docs/` e não em `material/`, que é ignorado pelo git por causa dos binários de origem. |
| 2026-09-05 | Fonte da verdade visual: `DESIGN.md` e Seção 3.1 para cor, tipografia, raio e espaçamento; `code.html` apenas para estrutura, hierarquia e disposição | Os `code.html` do protótipo foram gerados com uma paleta Material Design 3 que contradiz a Seção 3.1, e trazem 110 usos de classe de sombra que a Seção 3.2 proíbe. É resíduo do gerador, não decisão de design. Decisão do dono do projeto. Regra de aplicação abaixo. |

### Regra de tradução do protótipo para a implementação

Vale em todas as telas, de todas as etapas.

| O que | De onde vem |
|---|---|
| Estrutura, hierarquia, disposição | do `code.html` da tela |
| Cor, tipografia, raio, espaçamento | da Seção 3.1 e do `DESIGN.md` |
| Qualquer classe `shadow-*` | removida, sempre |

Profundidade se faz por valor de fundo e borda de 1px, nunca por sombra
(Seção 3.2). Onde o protótipo usar bege ou marrom quente, substituir pelo token
equivalente:

| Papel no protótipo | Token da Seção 3.1 |
|---|---|
| fundo de card | `surface` `#131820` |
| fundo elevado | `surface-high` `#1B2230` |
| borda | `border` `#252D3B` |
| texto principal | `primary` `#F2F4F8` |
| texto secundário | `secondary` `#9AA5B4` |
| texto terciário | `tertiary` `#5C6673` |
| destaque | `accent` `#E8A33D` |

## PENDÊNCIAS

- **Reavaliar a linha 7 do Prisma.** Hoje o projeto está na 6.19.3, pelos
  motivos na tabela de decisões. Reavaliar quando a linha 7 sair de release
  candidate, ou antes disso se aparecer problema de conexão em produção. A
  migração é barata: trocar o client e acrescentar o driver adapter, sem tocar
  no schema.
- **Extensão do modelo de dados.** Liga, Sessao, FormacaoTime e ConfigPontuacao
  não foram modelados: a Seção 6.2 os trata como identificadores soltos
  (`sessaoId` e `configId` são strings) e os campos deles são desconhecidos até
  o parser rodar. A proposta de extensão fica para a Etapa 3 ou 4, quando a
  saída real do `demoinfocs-golang` for conhecida. A Seção 6.2 é o mínimo, não
  o teto.
- **Vulnerabilidades transitivas em dependências.** Levantamento de 2026-09-09,
  `npm audit --json > audit-etapa1.json`: 5 ocorrências, 1 moderada e 4 altas,
  em dois pacotes transitivos. Nenhuma foi corrigida, por decisão do dono do
  projeto. Nenhuma alcança código que roda em produção:

  | Pacote | Severidade | Entra por | O que é | Quando roda |
  |---|---|---|---|---|
  | `postcss` `<=8.5.22` | alta | `next` | XSS por `</style>` não escapado na saída do stringify, e leitura de arquivo arbitrário via `sourceMappingURL` controlado por atacante em comentário CSS (GHSA-qx2v-qp2m-jg93, GHSA-6g55-p6wh-862q, GHSA-fxqj-rqcc-2cmp, GHSA-r28c-9q8g-f849) | build. Processa o CSS que nós mesmos escrevemos, no `next build`. Nenhum CSS de terceiro entra nesse pipeline |
  | `deepmerge-ts` `<8.0.0` | alta | `@prisma/config`, dentro do CLI `prisma` | esgotamento de pilha ao mesclar grafos de objeto recursivos (GHSA-ggr8-5vv4-36mx) | ferramenta de linha de comando, em `db:migrate` e `db:status`. O runtime usa `@prisma/client`, que não depende dela |

  O `next` também aparece como moderado, mas apenas por arrastar o `postcss`; a
  entrada é a mesma vulnerabilidade contada de outro lado.

  Por que não corrigir agora: o `fixAvailable` do `postcss` é `next@16.3.4`,
  major fora da stack decidida; o do `deepmerge-ts` é `prisma@6.12.0`, que é
  **rebaixar** a versão fixada em 6.19.3 e desalinharia CLI e client. `npm audit
  fix` aqui quebra o build sem reduzir risco real. Vulnerabilidade em
  dependência de build não é a mesma coisa que em runtime.

  Reavaliar quando o Next 15 receber o patch do `postcss`, ou junto com a
  reavaliação da linha 7 do Prisma.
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

## FERRAMENTAS DA MÁQUINA

| Ferramenta | Versão | Verificado em | Para quê |
|---|---|---|---|
| Node | v24.13.0 | 2026-09-09 | aplicação |
| Go | go1.27.0 windows/amd64, em `C:\Program Files\Goin` | 2026-09-09 | Etapa 3, parser de demo. Mínimo exigido pelo `demoinfocs-golang` v5.2.0: Go 1.24.0 |
| Python | 3.11.15 | 2026-09-09 | scripts auxiliares de manutenção deste guia; não faz parte da stack |
