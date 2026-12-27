import type { JogadorEmJogo } from "./gsi.ts";
import type { JogoNaTela } from "./leitor.ts";

/** Tempo mínimo e máximo em cada jogador, para a TV não piscar nem ficar parada. */
const MINIMO_MS = 3500;
const MAXIMO_MS = 14000;
const NA_COMPRA_MS = 4000;
/** O corpo cai na tela antes da troca. */
const APOS_A_MORTE_MS = 1200;
/** Um lance muito melhor pode cortar o tempo mínimo. */
const CORTE_MS = 1200;
const VANTAGEM_DO_CORTE = 45;
const VANTAGEM = 15;
const LEMBRANCA_MS = 3500;
/** Quem filma apertou uma tecla: a câmera espera. */
const PAUSA_MANUAL_MS = 10000;
const NOVA_TENTATIVA_MS = 1500;
/** Unidades do mapa. Além disso, dificilmente há troca de tiros. */
const ALCANCE = 2200;
const ANDAR = 220;

type Vetor = [number, number, number];
const menos = (a: Vetor, b: Vetor): Vetor => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const tamanho = (v: Vetor) => Math.hypot(...v);

/** Chance de confronto, de 0 a 60: inimigo perto, no mesmo andar e na mira. */
function confronto(j: JogadorEmJogo, inimigos: JogadorEmJogo[]): number {
  if (!j.posicao) return 0;
  return Math.max(0, ...inimigos.map((i) => {
    if (!i.posicao) return 0;
    const ate = menos(i.posicao, j.posicao!);
    const distancia = tamanho(ate);
    if (distancia > ALCANCE || distancia === 0) return 0;
    const mira = j.direcao ? Math.max(0, (ate[0] * j.direcao[0] + ate[1] * j.direcao[1] + ate[2] * j.direcao[2]) / distancia) : 0;
    return (1 - distancia / ALCANCE) * (20 + 40 * mira ** 4) * (Math.abs(ate[2]) > ANDAR ? 0.4 : 1);
  }));
}

/**
 * Escolhe quem a câmera mostra e devolve a tecla do jogador só quando é hora de apertar.
 * O diretor do CS2 (`spec_autodirector`) não troca de jogador em servidor comum.
 */
export function criarCamera() {
  let alvo: { steamId: string; desde: number; apertadaEm: number; chegou: boolean } | null = null;
  let morreuEm: number | null = null;
  let pausadaAte = 0;
  const visto = new Map<string, { vida: number; kills: number; acaoEm: number }>();

  return (jogo: JogoNaTela | null | undefined, agora: number): number | null => {
    if (!jogo || jogo.fase !== "live") { alvo = null; visto.clear(); return null; }
    const todos = [...jogo.esquerda.jogadores, ...jogo.direita.jogadores];
    for (const j of todos) {
      const antes = visto.get(j.steamId);
      const agiu = antes !== undefined && (j.kills > antes.kills || (j.vida < antes.vida && j.vida > 0));
      visto.set(j.steamId, { vida: j.vida, kills: j.kills, acaoEm: agiu ? agora : antes?.acaoEm ?? -Infinity });
    }
    const vivos = todos.filter((j) => j.vida > 0 && j.tecla !== null);
    if (jogo.momento === "FIM" || !vivos.length) return null;

    const emFoco = jogo.observado?.steamId ?? null;
    const alvoVivo = alvo && vivos.some((j) => j.steamId === alvo?.steamId);
    if (alvo && emFoco === alvo.steamId) alvo.chegou = true;
    // O foco saiu de um alvo vivo sem a câmera pedir: foi alguém no teclado.
    else if (alvo?.chegou && alvoVivo && emFoco) {
      alvo = { steamId: emFoco, desde: agora, apertadaEm: agora, chegou: true };
      pausadaAte = agora + PAUSA_MANUAL_MS;
    }
    if (agora < pausadaAte && vivos.some((j) => j.steamId === alvo?.steamId)) return null;

    const desarmando = jogo.bomba?.desarme?.quem?.steamId;
    const nota = (j: JogadorEmJogo) => {
      if (j.steamId === desarmando) return 200;
      const inimigos = vivos.filter((i) => i.equipe !== j.equipe);
      const acao = Math.max(0, 1 - (agora - visto.get(j.steamId)!.acaoEm) / LEMBRANCA_MS);
      return confronto(j, inimigos) + 40 * acao + 6 * j.killsNoRound + (j.bomba ? 8 : 0);
    };
    const mostrar = (j: JogadorEmJogo) => {
      morreuEm = null;
      alvo = { steamId: j.steamId, desde: agora, apertadaEm: agora, chegou: false };
      return j.tecla;
    };

    const atual = vivos.find((j) => j.steamId === alvo?.steamId);
    const outros = vivos.filter((j) => j !== atual).map((j) => ({ j, n: nota(j) })).sort((a, b) => b.n - a.n);
    if (!alvo) return mostrar((outros[0]).j);
    if (!atual) {
      morreuEm ??= agora;
      return agora - morreuEm >= APOS_A_MORTE_MS ? mostrar(outros[0].j) : null;
    }
    if (!outros.length) return null;
    const ha = agora - alvo.desde;
    if (jogo.momento === "COMPRA") {
      if (ha < NA_COMPRA_MS) return repetir(atual);
      return mostrar(todos.slice(todos.findIndex((j) => j.steamId === atual.steamId) + 1).find((j) => vivos.includes(j)) ?? vivos[0]);
    }
    const [melhor] = outros;
    const vantagem = melhor.n - nota(atual);
    const troca = (ha >= CORTE_MS && vantagem >= VANTAGEM_DO_CORTE) || (ha >= MINIMO_MS && vantagem >= VANTAGEM) || (ha >= MAXIMO_MS && vantagem > -VANTAGEM);
    return troca ? mostrar(melhor.j) : repetir(atual);

    /** A tecla pode se perder se o CS2 estava sem foco. */
    function repetir(j: JogadorEmJogo) {
      if (!alvo || alvo.chegou || emFoco === j.steamId || agora - alvo.apertadaEm < NOVA_TENTATIVA_MS) return null;
      alvo.apertadaEm = agora;
      return j.tecla;
    }
  };
}
