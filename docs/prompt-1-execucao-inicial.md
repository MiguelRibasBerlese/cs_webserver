# PROMPT 1 — EXECUÇÃO INICIAL

> Cole este prompt no Claude Code na primeira sessão do projeto.
> Ele contém as regras de trabalho, o contexto e a ordem de execução.

---

## 0. ANTES DE QUALQUER COISA

Você recebeu uma pasta com material de um projeto. **Não escreva nenhuma linha de
código antes de completar esta seção.**

### 0.1 Inventário

```bash
ls -la
find . -type f -not -path "*/node_modules/*" -not -path "*/.git/*" | sort
```

Reporte o que encontrou antes de prosseguir.

### 0.2 Leitura obrigatória

Leia **integralmente**, na ordem:

| Arquivo | O que contém |
|---|---|
| `plataforma-cs2-especificacao.docx` | Concepção: o problema, as decisões de produto, o porquê de cada escolha |
| `especificacao-tecnica-cs2.docx` | Requisitos, arquitetura, stack, modelo de dados, algoritmos |
| `Protipagem_de_telas_web.zip` | Protótipo desktop: HTML de cada tela + DESIGN.md com os tokens |
| `Prototipagem_de_telas_Mobile.zip` | Protótipo mobile |
| `gamersclub-booster-development.zip` | Extensão que revelou a API interna da Gamers Club |

Para os `.docx`, converta e leia o texto completo. Não pule seções.

Para os protótipos, descompacte e leia o `DESIGN.md` e **todos** os `code.html`.
Eles são a fonte da verdade visual — não reinterprete, reproduza.

Para o repositório da extensão, o que importa está em
`src/content-scripts/lobby/` e `src/lib/constants.js`. É de lá que saem os
endpoints e a credencial da API.

### 0.3 Prove que entendeu

Antes de escrever código, responda em no máximo 15 linhas:

1. Qual é o problema que o sistema resolve, em uma frase
2. Qual é a fonte principal de dados de partida, e por que não é a outra
3. O que acontece com o arquivo `.dem` depois de processado, e o que isso exige
   da implementação do parser
4. Por que o balanceador tem quatro alternativas em vez de um sorteio
5. Qual é o requisito de desempenho mais crítico e por quê

**Aguarde minha confirmação antes de continuar.**

---

## 1. REGRAS DE TRABALHO

Estas regras valem para todas as sessões deste projeto.

### 1.1 Protocolo por etapa

```
Para CADA etapa do roteiro (Seção 6):

  1. Ler a etapa inteira
  2. Verificar pré-condições
  3. Se alguma falhar → PARAR e reportar. Não improvisar contorno.
  4. Implementar
  5. Escrever os testes da etapa
  6. Rodar os comandos de aceite
  7. Comparar saída real com a esperada
  8. Atualizar GUIA.md (Seção 5)
  9. Commit e push
 10. Reportar e AGUARDAR aprovação
```

**Nenhuma etapa começa sem aprovação da anterior.** Sem exceção.

### 1.2 Restrições absolutas

| Regra | Detalhe |
|---|---|
| Sem `any` em TypeScript | `strict: true`. Se precisar, pare e explique por quê. |
| Sem erro engolido | `catch` vazio ou que só loga sem propagar é defeito. |
| Sem segredo no repositório | Nenhuma chave, token ou credencial versionada. |
| Sem dependência não aprovada | Se achar necessário, pare e justifique antes de instalar. |
| Sem reinterpretar o design | O protótipo é a referência. Reproduza os tokens. |
| Sem inventar requisito | Se não está na especificação, pergunte. |
| Sem pular teste | Etapa sem teste não está concluída. |

### 1.3 Critérios de qualidade

**Nomes comunicam intenção.** `calcularForcaJogador()` e não `calc()`.
`partidasPendentes` e não `arr2`.

**Uma função, uma responsabilidade.** Se o nome precisa de "e", são duas funções.

**Erro nunca desaparece.** Todo `catch` faz uma de três coisas: relança,
converte em erro de domínio com contexto, ou registra explicitamente com
justificativa em comentário.

**Domínio puro.** As regras de negócio (balanceador, pontuação, MVP) não fazem
I/O. Recebem dados, devolvem dados. Isso torna teste trivial.

**Tipos na fronteira.** Toda entrada externa — API, arquivo, formulário — é
validada com Zod antes de entrar no domínio. Depois disso, o tipo é confiável.

### 1.4 Comportamento em caso de erro

```
Pré-condição falha       → PARAR. Reportar o que falta.
Erro de compilação       → CORRIGIR. Nunca usar as any ou @ts-ignore.
Teste falha              → PARAR. Reportar saída real vs esperada.
Ambiguidade na spec      → PARAR. Perguntar. Não escolher sozinho.
Dependência quebrada     → PARAR. Reportar versão e erro.
```

---

## 2. CONTEXTO DO SISTEMA

Resumo do que os documentos detalham. Em caso de divergência, **os documentos
prevalecem**.

### 2.1 O produto

Plataforma para um grupo fechado de dez amigos que joga CS2 diariamente e
organiza mini campeonatos. Resolve duas discussões recorrentes: quem é o melhor,
e como dividir os times.

Uso interno. Sem cobrança, sem clientes externos, sem prazo.

### 2.2 Fontes de dados

| Fonte | Papel | O que traz |
|---|---|---|
| Arquivo `.dem` | **Principal** | Toda métrica de partida |
| API da Gamers Club | Secundária | Perfil: nível, rating, avatar |

O arquivo `.dem` é **descartado após a extração**. Apenas as métricas permanecem,
permanentemente.

**Consequência de implementação:** a extração deve ser generosa. Toda métrica que
o parser consegue calcular é persistida, mesmo a que nenhuma tela exibe hoje.
Guardar cem números em vez de vinte custa kilobytes. Não guardar custa a
impossibilidade permanente de recuperar aquele dado.

### 2.3 Stack decidida

```
Frontend      Next.js 15 · React 19 · TypeScript strict · Tailwind CSS v4
Backend       Next.js Route Handlers (mesmo projeto)
Banco         PostgreSQL (Supabase ou Neon, camada gratuita)
ORM           Prisma
Validação     Zod
Auth          Steam OpenID 2.0
Parser        Go com demoinfocs-golang, processo separado
Hospedagem    Vercel, camada gratuita
```

Custo alvo: abaixo de R$40 por mês.

### 2.4 Repositório

```
https://github.com/MiguelRibasBerlese/cs_webserver
```

Todo commit vai para lá. Se o repositório ainda não existir ou estiver vazio,
inicialize na Etapa 1.

---

## 3. IDENTIDADE VISUAL

Extraída do protótipo aprovado. **Reproduza exatamente.**

### 3.1 Tokens

```js
colors: {
  base:           '#0A0E14',
  surface:        '#131820',
  'surface-high': '#1B2230',
  border:         '#252D3B',
  accent:         '#E8A33D',
  'accent-muted': '#8A6425',
  primary:        '#F2F4F8',
  secondary:      '#9AA5B4',
  tertiary:       '#5C6673',
  victory:        '#4ADE80',
  defeat:         '#F87171',
}

fontFamily: {
  display: ['Space Grotesk', 'sans-serif'],   // títulos e placares
  mono:    ['JetBrains Mono', 'monospace'],   // dados, tabelas, rótulos
  sans:    ['Plus Jakarta Sans', 'sans-serif'], // corpo
}
```

### 3.2 Regras visuais

```
Preto puro (#000000)          proibido
Glow externo, sombra difusa   proibido
Glassmorphism, backdrop-blur  proibido, exceto nav fixa
Gradiente de fundo            proibido
Fonte Inter                   proibida
Emoji na interface            proibido
Ícone SVG desenhado à mão     proibido — use Material Symbols

Acento #E8A33D                máximo 3 pontos por viewport
Verde e vermelho              apenas em número com significado
Profundidade                  por valor de fundo e borda 1px, nunca sombra
Números                       sempre mono, sempre tabular-nums
Rótulos                       uppercase, tracking 0.08em
Raio                          8px em componente, 12px em card
```

---

## 4. A LANDING PAGE

**Isto não está no protótipo. É requisito novo.**

Uma página pública, antes do login, que apresenta o sistema. É a primeira coisa
que alguém vê ao abrir o endereço.

### 4.1 Propósito

Não é página de vendas. Não tem plano, preço nem formulário de contato. É uma
apresentação do que o sistema faz, para alguém que recebeu o link e quer entender
antes de entrar.

### 4.2 Estrutura

```
1. ABERTURA
   Nome do sistema em Space Grotesk grande.
   Uma frase dizendo o que ele resolve.
   Botão único: "Entrar com Steam" levando ao login.

2. O PROBLEMA
   Duas ou três frases sobre a discussão que o sistema encerra.
   Sem card, sem ícone. Texto e tipografia.

3. O BALANCEADOR
   Demonstração visual: dois times com força calculada e a diferença
   percentual. Pode ser estático, com os dados reais da especificação.
   É a feature mais impressionante — mostre, não descreva.

4. AS MÉTRICAS
   O que o sistema extrai de cada partida.
   Números reais, não bullet points genéricos.

5. FECHAMENTO
   Repetição do botão de entrada.
```

### 4.3 Animação

Esta é a única tela onde animação elaborada é bem-vinda.

```
Entrada           elementos surgem com stagger, de baixo para cima
Números           contam até o valor final ao entrar na viewport
Balanceador       a barra de equilíbrio preenche progressivamente
Rolagem           revelação por seção, uma vez só, sem repetir
```

**Restrições que continuam valendo:**

- Anime somente `transform` e `opacity`
- `prefers-reduced-motion` desliga tudo
- Sem loop infinito
- Sem partícula de fundo, sem parallax
- Curva: `cubic-bezier(0.16, 1, 0.3, 1)`
- Duração: 400ms entrada, 600ms contador

Use Motion (`motion/react`), não `framer-motion` — o pacote foi renomeado.

### 4.4 Desempenho

A landing é pública e pode ser aberta em rede ruim.

```
LCP    abaixo de 2s
CLS    abaixo de 0.1
JS     abaixo de 100 KB no primeiro carregamento
```

Renderize estaticamente. A animação é progressive enhancement — a página precisa
fazer sentido com JavaScript desabilitado.

---

## 5. O DOCUMENTO GUIA

**Esta seção é crítica.** Ela é o que permite retomar o trabalho após desligar o
computador.

### 5.1 Criar na Etapa 1

Crie `GUIA.md` na raiz do repositório. Ele é atualizado ao fim de **toda** etapa,
antes do commit.

### 5.2 Estrutura obrigatória

```markdown
# GUIA — Plataforma CS2

Documento de continuidade. Atualizado ao fim de cada etapa.

## ESTADO ATUAL

Etapa atual:      [número e nome]
Última atualização: [data]
Último commit:    [sha curto e mensagem]
Situação:         [EM ANDAMENTO | AGUARDANDO APROVAÇÃO | BLOQUEADO]

## PRÓXIMA AÇÃO

[Uma frase dizendo exatamente o que fazer ao retomar]

## ETAPAS CONCLUÍDAS

### Etapa N — [nome]  ·  [data]

O que foi feito:
- [item]

Arquivos criados:
- caminho/arquivo.ts — [o que faz]

Decisões tomadas:
- [decisão] — [justificativa]

Testes:
- [comando] → [resultado]

Desvios da especificação:
- [nenhum, ou o desvio com justificativa]

---

## DECISÕES ACUMULADAS

Registro de toda decisão técnica tomada durante a execução, com data
e justificativa. Consultado antes de decidir qualquer coisa nova.

| Data | Decisão | Justificativa |
|---|---|---|

## PENDÊNCIAS

Itens identificados mas não resolvidos, com o motivo do adiamento.

## AMBIENTE

Variáveis de ambiente necessárias e onde obter cada uma.
Nunca registre o valor, apenas o nome e a origem.
```

### 5.3 Regras do guia

```
Atualizar          ao fim de toda etapa, antes do commit
Nunca apagar       histórico é acumulativo
Nunca registrar    valor de variável de ambiente, chave ou token
Sempre incluir     a próxima ação em uma frase
```

O guia é escrito para alguém que não viu nada da sessão anterior. Se uma frase
depende de contexto que só existe na conversa, ela está errada.

---

## 6. ROTEIRO DE EXECUÇÃO

Nove etapas. Cada uma tem critério de aceite verificável.

### ETAPA 1 — Fundação

```
□ Verificar se o repositório remoto existe e está acessível
□ Inicializar projeto Next.js 15 + TypeScript strict + Tailwind v4
□ .gitignore cobrindo node_modules, .next, .env*, dados temporários
□ Configurar Prisma e conectar ao banco
□ Aplicar o schema da Seção 6 da especificação técnica
□ Criar GUIA.md conforme Seção 5
□ Commit inicial e push para cs_webserver
```

**Aceite:**
```bash
npx tsc --noEmit              # exit 0
npx prisma migrate status     # migrations aplicadas
git log --oneline -1          # commit no remoto
```

---

### ETAPA 2 — Autenticação

```
□ Steam OpenID 2.0 (sem OAuth, sem senha)
□ Sessão em cookie httpOnly, Secure, SameSite
□ Persistir Steam ID 64 como identificador permanente
□ Buscar nome e avatar na Steam Web API no primeiro acesso
□ Distinção entre papel de administrador e membro
□ Middleware protegendo rotas autenticadas
□ Tela de entrada reproduzindo o protótipo
```

**Aceite:**
```
Login completo com Steam, sessão persistida entre recargas.
Rota protegida retorna 401 sem sessão.
Papel verificado no servidor, nunca no cliente.
```

---

### ETAPA 3 — Parser de demo (caminho crítico)

**Nada do sistema funciona sem esta etapa.**

```
□ Projeto Go separado em parser/, usando demoinfocs-golang
□ Extração generosa: toda métrica calculável
     K, A, D, ADR, KDR, KAST, HS%, FK, MK, clutches
     dano por granada, tempo de sobrevivência, posição de morte
     entry, trade, participação em round vencido
□ Saída em JSON no formato canônico da especificação
□ Binário único, sem dependência de runtime
□ Interface de linha de comando: parser input.dem output.json
□ Teste com um arquivo .dem real
```

**Aceite:**
```
Um arquivo .dem produz JSON com os 10 jogadores e todas as métricas.
Os números batem com o placar da Gamers Club daquela partida.
```

**Atenção:** se você não tiver um arquivo `.dem` para testar, **pare e peça**.
Não invente dado de teste — a validação contra o placar real é o que prova que
o parser está correto.

---

### ETAPA 4 — Ingestão

```
□ Upload de arquivo com validação de formato e tamanho (máx 400 MB)
□ Processamento assíncrono com fila e indicação de progresso
□ Invocação do parser como processo separado
□ Persistência das métricas extraídas
□ Descarte do arquivo após extração bem-sucedida
□ Deduplicação por identificador de partida
□ Vínculo entre jogador do demo e membro da liga (por Steam ID)
□ Adaptador da API da Gamers Club para perfil (nível, rating)
□ Tela de importação reproduzindo o protótipo
```

**Aceite:**
```
Upload de um .dem resulta em partida persistida com 10 desempenhos.
O arquivo não existe mais no disco após o processamento.
Upload do mesmo arquivo duas vezes não cria partida duplicada.
```

---

### ETAPA 5 — Estatística e ranking

```
□ Agregação de métricas por jogador e período
□ Fórmula de pontuação com pesos configuráveis
□ Cinco perfis pré-configurados (equilibrado, fragger, tático, entry, custom)
□ Simulação: alterar peso mostra o ranking recalculado antes de salvar
□ Congelamento de pesos durante a temporada corrente
□ Temporada mensal, reiniciando no dia 1
□ Tela de ranking reproduzindo o protótipo
□ Tela de configuração de pontuação reproduzindo o protótipo
```

**Aceite:**
```
Ranking calculado a partir de partidas reais.
Alterar um peso muda a simulação sem alterar o ranking salvo.
Nível, histórico e recordes não são reiniciados na virada do mês.
```

---

### ETAPA 6 — Balanceador

```
□ Cálculo de força por jogador (nível GC + desempenho recente + histórico)
□ Geração das 126 combinações possíveis por força bruta
□ Seleção de 4 alternativas com critérios distintos:
     mais equilibrada · separa os melhores
     quem está em fase junto · sem repetir dupla anterior
□ Cada alternativa exibe percentual de equilíbrio e o critério
□ Registro de qual foi aceita e quantas descartadas
□ Tela de gerar times reproduzindo o protótipo
```

**Aceite:**
```
Seleção de 10 jogadores gera 4 alternativas distintas em menos de 500ms.
Cada alternativa mostra o critério que a diferencia.
O sistema registra a escolha para métrica de qualidade.
```

**O limite de 500ms é requisito funcional, não otimização.** A tela é aberta com
dez pessoas esperando. Acima disso o grupo volta a dividir os times verbalmente
e o sistema perde a função.

---

### ETAPA 7 — Perfil e diagnóstico

```
□ Métricas do mês com variação contra o anterior
□ Observações comparativas em linguagem natural
     compara o jogador com ele mesmo e com a média do grupo
□ Desempenho segmentado por mapa
□ Série temporal de evolução mensal
□ Histórico de partidas do jogador
□ Tela de perfil reproduzindo o protótipo
```

**Aceite:**
```
O diagnóstico gera frases a partir de dados reais, não texto fixo.
Exemplo do formato esperado:
  "Sua taxa de headshot caiu de 58% para 42% neste mês,
   e é o fator que mais reduziu seu KDR."
```

---

### ETAPA 8 — Landing page

Conforme a Seção 4 deste documento.

```
□ Página pública em /
□ Cinco seções conforme 4.2
□ Animação conforme 4.3
□ Renderização estática
□ prefers-reduced-motion respeitado
□ Funciona sem JavaScript
```

**Aceite:**
```
Lighthouse: performance acima de 90, acessibilidade 100
LCP abaixo de 2s
Com JavaScript desabilitado, o conteúdo continua legível
```

---

### ETAPA 9 — Aplicativo web e finalização

```
□ Manifest e service worker
□ Ícones para instalação
□ Funciona offline para leitura
□ Cabeçalhos de segurança (CSP, HSTS, X-Frame-Options, nosniff)
□ Teste completo em 375px
□ Deploy em produção
□ README com instruções de execução local
```

**Aceite:**
```
Instalável na tela inicial no Android e no iOS.
Todas as telas funcionam em 375px sem rolagem horizontal.
Elementos clicáveis com no mínimo 44px de altura no celular.
```

---

## 7. TESTES

Cada etapa entrega seus testes. Etapa sem teste não está concluída.

```
Domínio            teste unitário, sem I/O
                   balanceador, pontuação, eleição de MVP

Integração         teste com banco de teste
                   repositórios, importação, agregação

Parser             teste contra arquivo .dem real
                   comparação com placar conhecido

Fronteira          validação Zod rejeita entrada malformada
```

Não busque cobertura alta por si só. Busque cobrir as regras de negócio e as
fronteiras. O resto é ruído.

---

## 8. SEGURANÇA

```
□ Credencial da Gamers Club em variável de ambiente, nunca versionada
□ Toda escrita valida papel no servidor, nunca confia no cliente
□ Upload com validação de formato, tamanho e conteúdo
□ Processamento do parser em ambiente isolado
□ Verificação de que a partida contém membros da liga antes de importar
□ Cookie de sessão httpOnly, Secure, SameSite
□ Link de convite com prazo de validade e limite de uso
□ Nenhum segredo em log, nem parcial
```

Antes de todo commit:
```bash
git status --porcelain | grep -iE "\.env|secret|token|key"
# deve retornar vazio
```

---

## 9. FORMATO DO RELATÓRIO

Ao fim de cada etapa:

```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ETAPA N — [nome]
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

PRÉ-CONDIÇÕES
  [✓/✗] condição — saída do comando

ARQUIVOS CRIADOS
  caminho/arquivo.ts    (N linhas)  [o que faz]

ARQUIVOS MODIFICADOS
  caminho/arquivo.ts    [o que mudou]

COMANDOS DE ACEITE
  $ comando
  → saída real
  ESPERADO: saída esperada
  [✓ PASSOU / ✗ FALHOU]

TESTES
  [comando] → [N passaram, N falharam]

DECISÕES TOMADAS
  [decisão] — [justificativa]

DESVIOS DA ESPECIFICAÇÃO
  (nenhum) ou lista com justificativa

GUIA.md ATUALIZADO
  [✓] seção de estado, etapa concluída, decisões

COMMIT
  [sha] [mensagem]

BLOQUEIOS
  (nenhum) ou o que impede prosseguir

STATUS: [CONCLUÍDA / BLOQUEADA]
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

---

## 10. FORA DE ESCOPO

Não construa. Se parecer necessário, pare e pergunte.

```
✗ Sistema de pagamento
✗ Múltiplas ligas ou organizações
✗ Painel de administração de clientes
✗ Modo claro
✗ Internacionalização
✗ Notificação push
✗ Chat ou comentário
✗ Integração com Discord
✗ Qualquer coisa não descrita nos documentos
```

---

## 11. COMEÇAR

```
1. Execute a Seção 0 (inventário, leitura, prova de entendimento)
2. Aguarde minha confirmação
3. Execute a ETAPA 1
4. Reporte no formato da Seção 9
5. Aguarde aprovação
```

Não avance sem aprovação em nenhum ponto.
