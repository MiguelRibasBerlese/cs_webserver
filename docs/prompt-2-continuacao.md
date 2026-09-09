# PROMPT 2 — CONTINUAÇÃO

> Cole este prompt sempre que retomar o trabalho numa sessão nova.
> Ele funciona em qualquer ponto do projeto, quantas vezes for necessário.

---

## RETOMADA DE CONTEXTO

Você está continuando um projeto em andamento. Não sabe nada da sessão anterior.
Todo o estado está no repositório.

**Não escreva nenhuma linha de código antes de completar esta seção.**

---

### PASSO 1 — Descobrir onde parou

```bash
cat GUIA.md
```

Este arquivo é a fonte da verdade sobre o estado do projeto. Leia **inteiro**,
não só a seção de estado atual. As decisões acumuladas e as pendências importam.

Se `GUIA.md` não existir, você está antes da Etapa 1. Use o Prompt 1.

---

### PASSO 2 — Verificar se o repositório bate com o guia

```bash
git log --oneline -5
git status --porcelain
```

Compare o último commit com o que o `GUIA.md` afirma.

```
Batem                    → prossiga
Guia à frente do git     → houve trabalho não commitado que se perdeu.
                           PARE e reporte a divergência.
Git à frente do guia     → alguém commitou sem atualizar o guia.
                           PARE e reporte.
Working tree sujo        → há trabalho em andamento.
                           Inspecione antes de decidir.
```

Divergência entre guia e repositório é sinal de que algo deu errado. Não
prossiga assumindo qual dos dois está certo.

---

### PASSO 3 — Verificar se o ambiente funciona

```bash
npm install
npx tsc --noEmit
npx prisma migrate status
npm test 2>/dev/null || echo "sem testes configurados ainda"
```

```
Tudo verde          → prossiga
Erro de compilação  → PARE. Reporte antes de tentar consertar.
Migration pendente  → PARE. Reporte.
Teste falhando      → PARE. Um teste que passava e agora falha é regressão.
```

---

### PASSO 4 — Reler o que a próxima etapa exige

O `GUIA.md` diz qual é a próxima etapa. Releia a descrição dela no
**Prompt 1, Seção 6**, incluindo os critérios de aceite.

Se o Prompt 1 não estiver disponível nesta sessão, ele está no repositório ou
na pasta do projeto. Encontre e leia.

---

### PASSO 5 — Reportar o estado antes de agir

Responda, em no máximo 12 linhas:

```
Última etapa concluída:    [número e nome]
Data da última sessão:     [do guia]
Último commit:             [sha e mensagem]
Repositório e guia batem:  [sim / não, com detalhe]
Ambiente compila:          [sim / não]
Testes passando:           [N de N]
Próxima etapa:             [número e nome]
Primeira ação concreta:    [o que você vai fazer primeiro]
Pendências relevantes:     [do guia, se afetam esta etapa]
```

**Aguarde minha confirmação antes de executar qualquer coisa.**

---

## REGRAS QUE CONTINUAM VALENDO

Todas as regras do Prompt 1 permanecem ativas. As mais esquecidas em sessão nova:

### Protocolo

```
Uma etapa por vez. Aprovação antes de avançar.
Nenhuma etapa concluída sem teste.
GUIA.md atualizado antes de todo commit.
```

### Código

```
Sem any. Sem catch vazio. Sem segredo versionado.
Sem dependência não aprovada.
Domínio puro, sem I/O.
Validação Zod em toda fronteira.
```

### Design

```
Tokens do protótipo, sem reinterpretação:
  base #0A0E14 · surface #131820 · surface-high #1B2230
  border #252D3B · accent #E8A33D · primary #F2F4F8
  secondary #9AA5B4 · tertiary #5C6673
  victory #4ADE80 · defeat #F87171

Space Grotesk (títulos) · JetBrains Mono (dados) · Plus Jakarta Sans (corpo)

Proibido: preto puro, glow, gradiente de fundo, Inter, emoji,
          glassmorphism fora da nav
```

### Dados

```
Fonte principal de partida:  arquivo .dem
Fonte de perfil:             API da Gamers Club
Arquivo .dem:                descartado após extração
Métricas:                    permanentes, extração generosa
```

---

## AO FIM DA ETAPA

### 1. Atualizar o GUIA.md

Adicione a etapa concluída na seção correspondente:

```markdown
### Etapa N — [nome]  ·  [data]

O que foi feito:
- [item]

Arquivos criados:
- caminho — [o que faz]

Decisões tomadas:
- [decisão] — [justificativa]

Testes:
- [comando] → [resultado]

Desvios:
- [nenhum, ou o desvio com justificativa]
```

Atualize também:
- A seção **ESTADO ATUAL** com a etapa, data e commit
- A **PRÓXIMA AÇÃO** em uma frase
- A tabela de **DECISÕES ACUMULADAS**, se houve decisão nova
- As **PENDÊNCIAS**, se algo ficou em aberto

**Escreva para alguém que não viu nada desta sessão.** Se uma frase depende de
contexto que só existe na conversa, ela está errada.

### 2. Verificar que nenhum segredo vai no commit

```bash
git status --porcelain | grep -iE "\.env|secret|token|key|credential"
```

Deve retornar vazio. Se aparecer qualquer arquivo, **pare** e reporte antes de
commitar.

### 3. Commit e push

```bash
git add -A
git commit -m "etapa N: [descrição curta]

[o que foi entregue, em bullets]
[testes: N passando]"

git push origin main
```

### 4. Reportar no formato da Seção 9 do Prompt 1

E aguardar aprovação antes da próxima etapa.

---

## SE ALGO ESTIVER ERRADO

```
GUIA.md ausente
  → Você está antes da Etapa 1. Use o Prompt 1.

GUIA.md desatualizado em relação ao git
  → PARE. Reporte a divergência. Não presuma qual está certo.

Etapa marcada como concluída mas o código não existe
  → PARE. Reporte. Provavelmente houve perda de trabalho.

Teste que passava agora falha
  → PARE. É regressão. Investigue antes de qualquer coisa nova.

Dependência quebrada após npm install
  → PARE. Reporte versão e erro. Não troque de biblioteca sozinho.

Não consegue determinar onde parou
  → PARE e pergunte. Não recomece do zero por conta própria.
```

---

## COMEÇAR

```
1. cat GUIA.md
2. Verificar repositório e ambiente (passos 2 e 3)
3. Reportar o estado (passo 5)
4. Aguardar confirmação
5. Executar a próxima etapa
```
