import assert from "node:assert/strict";
import { test } from "node:test";
import { criarLeitor } from "../src/aplicacao/lan/leitor.ts";

interface Cena { fase: string; faltam: number; round?: string; bomba?: string; quem?: string; placar?: [number, number] }
const pacote = ({ fase, faltam, round = "live", bomba, quem, placar = [3, 1] }: Cena) => ({
  map: { name: "de_mirage", phase: "live", team_ct: { score: placar[0] }, team_t: { score: placar[1] } },
  round: { phase: round, ...(bomba && { bomb: "planted" }), ...(round === "over" && { win_team: "CT" }) },
  ...(bomba && { bomb: { state: bomba, player: quem } }),
  allplayers: {
    kit: { team: "CT", observer_slot: 1, state: { health: 100, defusekit: true } },
    sem: { team: "CT", observer_slot: 2, state: { health: 100, defusekit: false } },
  },
  phase_countdowns: { phase: fase, phase_ends_in: String(faltam) },
});
const plantada = (faltam: number) => pacote({ fase: "bomb", faltam, bomba: "planted" });
const desarme = (quem: string, faltam: number) => pacote({ fase: "defuse", faltam, bomba: "defusing", quem });

test("o desarme é comparado com a hora da explosão, que o CS2 para de mandar", () => {
  const ler = criarLeitor();
  assert.equal(ler(plantada(8), 0)?.bomba?.chance, "SO_COM_KIT");
  const sem = ler(desarme("sem", 10), 100)?.bomba;
  assert.deepEqual([sem?.desarme?.kit, sem?.desarme?.daTempo, sem?.restante], [false, false, 7.9]);
  assert.equal(ler(plantada(6), 2000)?.bomba?.desarme, null); // largou
  assert.deepEqual([ler(desarme("kit", 5), 2100)?.bomba?.desarme?.daTempo, ler(desarme("kit", 3), 4100)?.bomba?.desarme?.restante], [true, 3]);
  assert.equal(ler(pacote({ fase: "over", faltam: 5, round: "over" }), 7000)?.bomba, null);
});

test("sem ninguém desarmando, diz se ainda dá tempo", () => {
  const ler = criarLeitor();
  assert.deepEqual([40, 10, 9.9, 5, 4.9].map((s, i) => ler(plantada(s), i)?.bomba?.chance), ["DA_TEMPO", "DA_TEMPO", "SO_COM_KIT", "SO_COM_KIT", "NAO_DA"]);
});

test("aberto no meio do desarme, não promete nada", () => {
  assert.equal(criarLeitor()(desarme("kit", 3), 0)?.bomba, null);
});

test("estatísticas: curtas em todo round e longas a cada cinco", () => {
  const ver = (placar: [number, number]) => {
    const ler = criarLeitor();
    const em = (ms: number, fase: string, faltam: number, round = fase) => ler(pacote({ fase, faltam, round, placar }), ms)?.mostrarEstatisticas;
    return [em(0, "over", 7), em(3000, "over", 4), em(8000, "freezetime", 14), em(12000, "freezetime", 10), em(19500, "freezetime", 2.5), em(23000, "live", 114)];
  };
  assert.deepEqual(ver([3, 1]), [false, true, true, false, false, false]);
  assert.deepEqual(ver([3, 2]), [false, true, true, true, false, false]);
});

test("estatísticas não aparecem antes do primeiro round, e ficam durante a pausa", () => {
  const ler = criarLeitor();
  assert.equal(ler(pacote({ fase: "freezetime", faltam: 12, round: "freezetime", placar: [0, 0] }), 0)?.mostrarEstatisticas, false);
  assert.equal(ler(pacote({ fase: "timeout_ct", faltam: 25, round: "freezetime" }), 0)?.mostrarEstatisticas, true);
});

test("pausa e tempo tático abrem a tela de pausa; round normal não", () => {
  const ler = criarLeitor();
  assert.equal(ler(pacote({ fase: "freezetime", faltam: 10, round: "freezetime" }), 0)?.pausa, null);
  assert.deepEqual(ler(pacote({ fase: "paused", faltam: 0, round: "freezetime" }), 100)?.pausa, { equipe: null, segundos: null });
  assert.deepEqual(ler(pacote({ fase: "timeout_t", faltam: 28, round: "freezetime" }), 200)?.pausa, { equipe: "TR", segundos: 28 });
  assert.equal(ler(pacote({ fase: "live", faltam: 100 }), 300)?.pausa, null);
});
