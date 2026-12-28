"use client";
import { useEffect, useMemo, useState } from "react";
import type { EstadoLan, PartidaVisao } from "@/aplicacao/lan/estado";
import { criarLeitor, type JogoNaTela } from "@/aplicacao/lan/leitor";
import { montarRoteiro } from "../../demo/roteiro";
import { FotoMapa } from "../../mapas";
import { LADOS } from "../../componentes";
import { Palco } from "../palco";
import { FIM_DO_QUINTO, PLANTIO, simularGsi } from "../simulacao";

const INTERVALO_MS = 200;
/** Segundos na tela do .ready antes de a partida começar. */
const ESPERA_S = 6;
const ATALHOS: [string, number][] = [["Ver a entrada", -ESPERA_S], ["Ver a bomba", PLANTIO - 2], ["Ver as estatísticas", FIM_DO_QUINTO - 2]];

/** Silhueta que ocupa o lugar da foto quando não há partida de verdade para copiar. */
const silhueta = (i: number) => `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="hsl(${i * 36} 45% 62%)"/><g fill="hsl(${i * 36} 40% 24%)"><circle cx="32" cy="25" r="12"/><path d="M8 64a24 22 0 0 1 48 0z"/></g></svg>`,
)}`;

/** Põe nomes e fotos dos times de verdade nos números inventados. */
function vestir(estado: EstadoLan, real: PartidaVisao | null): EstadoLan {
  const p = estado.partida!;
  const ids = LADOS.map((l) => p[l].jogadores.map((j) => j.steamId).sort());
  const time = (l: "A" | "B") => ({
    ...p[l], nome: real?.[l].nome ?? p[l].nome,
    jogadores: p[l].jogadores.map((j) => {
      const lugar = ids[l === "A" ? 0 : 1].indexOf(j.steamId);
      const copia = real?.[l].jogadores[lugar];
      return { ...j, nickname: copia?.nickname ?? j.nickname, avatarUrl: copia ? copia.avatarUrl : silhueta(lugar * 2 + (l === "A" ? 0 : 1)) };
    }),
  });
  return { ...estado, partida: { ...p, A: time("A"), B: time("B") } };
}

export function DemonstracaoDaTransmissao() {
  const [real, setReal] = useState<PartidaVisao | null>(null);
  const [pronta, aoVivo] = useMemo(() => {
    const passos = montarRoteiro();
    return (["PRONTA", "AO_VIVO"] as const).map((s) => vestir(passos.findLast((p) => p.estado.partida?.status === s)!.estado, real));
  }, [real]);
  // `?segundo=30` abre a simulação naquele ponto da partida.
  const [comeco, setComeco] = useState<{ segundo: number | null }>({ segundo: null });
  const [jogo, setJogo] = useState<JogoNaTela | null>(null);
  const [pausado, setPausado] = useState(false);

  useEffect(() => {
    const buscar = async () => {
      try {
        const r = await fetch("/api/lan/estado");
        const p = r.ok ? ((await r.json()) as EstadoLan).partida : null;
        if (p && LADOS.every((l) => p[l].jogadores.length === 5)) setReal(p);
      } catch { /* sem banco ou sem internet: ficam as silhuetas */ }
    };
    void buscar();
  }, []);

  useEffect(() => {
    const ler = criarLeitor();
    const pedido = Number(new URLSearchParams(window.location.search).get("segundo") ?? -ESPERA_S);
    const inicio = performance.now();
    const id = setInterval(() => {
      const passou = (performance.now() - inicio) / 1000;
      const agora = (comeco.segundo ?? (pedido || 0)) + passou;
      setJogo(agora < 0 ? null : ler(simularGsi(aoVivo.partida!, agora), agora * 1000));
    }, INTERVALO_MS);
    return () => clearInterval(id);
  }, [comeco, aoVivo]);

  const estado = jogo ? pausado ? { ...aoVivo, partida: { ...aoVivo.partida!, pausa: { lado: "A" as const } } } : aoVivo : pronta;
  return (
    <Palco
      estado={estado} jogo={jogo && pausado ? { ...jogo, pausa: { equipe: null, segundos: null } } : jogo}
      filme={<><FotoMapa mapa={estado.partida!.mapa} className="filme" /><p className="selo">Simulação: aqui entra o vídeo do jogo</p></>}
      extra={<>{ATALHOS.map(([nome, segundo]) => <button key={nome} type="button" onClick={(e) => { setComeco({ segundo }); e.currentTarget.blur(); }} className="min-h-11 cursor-pointer rounded-componente px-3 font-semibold whitespace-nowrap hover:bg-white/15">{nome}</button>)}
        <button type="button" aria-pressed={pausado} onClick={(e) => { setPausado((x) => !x); e.currentTarget.blur(); }} className="min-h-11 cursor-pointer rounded-componente px-3 font-semibold whitespace-nowrap hover:bg-white/15 aria-pressed:bg-laranja aria-pressed:text-(--color-base)">Ver a pausa</button>
      </>}
    />
  );
}
