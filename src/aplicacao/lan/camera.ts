import { daParaVerDeCima, enquadrarDeCima, type Alto } from "./alto.ts";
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
const VANTAGEM_DO_CORTE = 30;
const VANTAGEM = 15;
const LEMBRANCA_MS = 3500;
/** Quem filma apertou uma tecla: a câmera espera. */
const PAUSA_MANUAL_MS = 10000;
const NOVA_TENTATIVA_MS = 1500;
/** Unidades do mapa. Além disso, dificilmente há troca de tiros, a não ser de sniper. */
const ALCANCE = 2200;
const ALCANCE_DE_SNIPER = 3500;
const SNIPERS = new Set(["awp", "ssg08", "scar20", "g3sg1"]);
/** Olha um segundo à frente, para chegar antes do encontro. */
const PREVISAO_S = 1;
/** Mais rápido que isso não é corrida: é o começo do round ou um pacote perdido. */
const VELOCIDADE_MAXIMA = 400;
const TIRO_MS = 1500;
/** Visão de cima: só com o jogo parado, e desce no primeiro sinal de confronto. */
const NO_ALTO_MS = 7000;
const ENTRE_ALTOS_MS = 15000;
const CALMA_MS = 3000;
/** O CS2 não subiu: falta o comando no console ou o programa é antigo. */
const ALTO_FALHOU_MS = 60000;
const CONFRONTO_PROXIMO = 40;
const ANDAR = 220;

type Vetor = [number, number, number];
const menos = (a: Vetor, b: Vetor): Vetor => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const tamanho = (v: Vetor) => Math.hypot(...v);

interface Memoria { vida: number; kills: number; acaoEm: number; tiroEm: number; arma: string | null; balas: number; posicao: Vetor | null; velocidade: Vetor; em: number }

/** Compara com a leitura anterior: quem fez kill, levou dano, atirou e para onde corre. */
function lembrar(j: JogadorEmJogo, antes: Memoria | undefined, agora: number): Memoria {
  const arma = j.naMao?.icone ?? null;
  const balas = j.naMao?.balas ?? 0;
  const agiu = antes !== undefined && (j.kills > antes.kills || (j.vida < antes.vida && j.vida > 0));
  const atirou = antes !== undefined && arma !== null && arma === antes.arma && balas < antes.balas;
  const memoria = { vida: j.vida, kills: j.kills, acaoEm: agiu ? agora : antes?.acaoEm ?? -Infinity, tiroEm: atirou ? agora : antes?.tiroEm ?? -Infinity, arma, balas };
  const s = antes ? (agora - antes.em) / 1000 : 0;
  // O CS2 repete a posição quando a página lê mais rápido do que ele escreve.
  if (antes && s < 0.15) return { ...memoria, posicao: antes.posicao, velocidade: antes.velocidade, em: antes.em };
  const v = antes?.posicao && j.posicao ? menos(j.posicao, antes.posicao).map((x) => x / s) as Vetor : null;
  return { ...memoria, posicao: j.posicao, velocidade: v && tamanho(v) <= VELOCIDADE_MAXIMA ? v : [0, 0, 0], em: agora };
}

/** Chance de confronto, de 0 a 60: inimigo perto, no mesmo andar e na mira. */
function confronto(j: JogadorEmJogo, inimigos: JogadorEmJogo[]): number {
  if (!j.posicao) return 0;
  const alcance = SNIPERS.has(j.naMao?.icone ?? "") ? ALCANCE_DE_SNIPER : ALCANCE;
  return Math.max(0, ...inimigos.map((i) => {
    if (!i.posicao) return 0;
    const ate = menos(i.posicao, j.posicao!);
    const distancia = tamanho(ate);
    if (distancia > alcance || distancia === 0) return 0;
    const mira = j.direcao ? Math.max(0, (ate[0] * j.direcao[0] + ate[1] * j.direcao[1] + ate[2] * j.direcao[2]) / distancia) : 0;
    return (1 - distancia / alcance) * (20 + 40 * mira ** 4) * (Math.abs(ate[2]) > ANDAR ? 0.4 : 1);
  }));
}

/**
 * Escolhe o que a câmera mostra. Só quando é hora de mudar, devolve a tecla do jogador ou o lugar da visão de cima.
 * O diretor do CS2 (`spec_autodirector`) não troca de jogador em servidor comum.
 */
export function criarCamera() {
  let alvo: { steamId: string; desde: number; apertadaEm: number; chegou: boolean } | null = null;
  let morreuEm: number | null = null;
  let pausadaAte = 0;
  let noAltoDesde: number | null = null;
  let proximoAlto = 0;
  let focoAntesDoAlto: string | null = null;
  const visto = new Map<string, Memoria>();

  return (jogo: JogoNaTela | null | undefined, agora: number, comAlto = false): number | Alto | null => {
    if (!jogo || jogo.fase !== "live") { alvo = null; noAltoDesde = null; visto.clear(); return null; }
    const todos = [...jogo.esquerda.jogadores, ...jogo.direita.jogadores];
    for (const j of todos) visto.set(j.steamId, lembrar(j, visto.get(j.steamId), agora));
    const vivos = todos.filter((j) => j.vida > 0 && j.tecla !== null);
    if (jogo.momento === "FIM" || !vivos.length) return null;

    const emFoco = jogo.observado?.steamId ?? null;
    if (noAltoDesde !== null && emFoco && agora - noAltoDesde > NOVA_TENTATIVA_MS) {
      noAltoDesde = null;
      alvo = { steamId: emFoco, desde: agora, apertadaEm: agora, chegou: true };
      if (emFoco === focoAntesDoAlto) proximoAlto = agora + ALTO_FALHOU_MS;
      else pausadaAte = agora + PAUSA_MANUAL_MS;
    }
    const alvoVivo = alvo && vivos.some((j) => j.steamId === alvo?.steamId);
    if (alvo && emFoco === alvo.steamId) alvo.chegou = true;
    // O foco saiu de um alvo vivo sem a câmera pedir: foi alguém no teclado.
    else if (alvo?.chegou && alvoVivo && emFoco) {
      alvo = { steamId: emFoco, desde: agora, apertadaEm: agora, chegou: true };
      pausadaAte = agora + PAUSA_MANUAL_MS;
    }
    if (agora < pausadaAte && vivos.some((j) => j.steamId === alvo?.steamId)) return null;

    const desarmando = jogo.bomba?.desarme?.quem?.steamId;
    const logoAdiante = (j: JogadorEmJogo): JogadorEmJogo => {
      const { velocidade } = visto.get(j.steamId)!;
      return { ...j, posicao: j.posicao && (j.posicao.map((x, i) => x + velocidade[i] * PREVISAO_S) as Vetor) };
    };
    const nota = (j: JogadorEmJogo) => {
      if (j.steamId === desarmando) return 200;
      const inimigos = vivos.filter((i) => i.equipe !== j.equipe);
      const { acaoEm, tiroEm } = visto.get(j.steamId)!;
      const acao = Math.max(0, 1 - (agora - acaoEm) / LEMBRANCA_MS);
      const tiro = Math.max(0, 1 - (agora - tiroEm) / TIRO_MS);
      const sozinho = inimigos.length > 0 && vivos.length - inimigos.length === 1;
      return Math.max(confronto(j, inimigos), confronto(logoAdiante(j), inimigos.map(logoAdiante)))
        + 40 * acao + 35 * tiro + 6 * j.killsNoRound + (j.bomba ? 8 : 0) + (sozinho ? 15 : 0)
        + (j.steamId === jogo.plantando?.steamId ? 50 : 0)
        // No meio do tiroteio, trocar para o outro lado do mesmo duelo só atrapalha quem assiste.
        + (j.steamId === alvo?.steamId ? 20 * tiro : 0);
    };
    const mostrar = (j: JogadorEmJogo) => {
      morreuEm = null;
      noAltoDesde = null;
      alvo = { steamId: j.steamId, desde: agora, apertadaEm: agora, chegou: false };
      return j.tecla;
    };

    const perigo = () => Math.max(...vivos.map((j) => {
      const { acaoEm, tiroEm } = visto.get(j.steamId)!;
      if (agora - Math.max(acaoEm, tiroEm) < CALMA_MS) return Infinity;
      const inimigos = vivos.filter((i) => i.equipe !== j.equipe);
      return Math.max(confronto(j, inimigos), confronto(logoAdiante(j), inimigos.map(logoAdiante)));
    }));
    const ocupado = Boolean(desarmando || jogo.plantando);
    if (noAltoDesde !== null) {
      const fica = comAlto && !ocupado && jogo.momento === "JOGANDO" && agora - noAltoDesde < NO_ALTO_MS && perigo() < CONFRONTO_PROXIMO;
      return fica ? null : mostrar(vivos.map((j) => ({ j, n: nota(j) })).sort((a, b) => b.n - a.n)[0].j);
    }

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
    if (comAlto && !ocupado && ha >= MINIMO_MS && agora >= proximoAlto && daParaVerDeCima(jogo.mapa) && perigo() < CONFRONTO_PROXIMO) {
      const lugar = enquadrarDeCima(vivos.map(logoAdiante));
      if (lugar) {
        alvo = null;
        noAltoDesde = agora;
        proximoAlto = agora + ENTRE_ALTOS_MS;
        focoAntesDoAlto = emFoco;
        return lugar;
      }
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
