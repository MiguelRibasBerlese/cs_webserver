"use client";
import { useEffect, useState } from "react";
import type { PartidaVisao } from "@/aplicacao/lan/estado";
import type { JogadorLan, Lado } from "@/dominio/lan/tipos";
import { chamar } from "./chamar";
import { Avatar, decimal, LadoCs, LADOS } from "./componentes";

export type Par = [string, string];
export interface Pares { juntos: Par[]; separados: Par[] }

const TIPOS = [["juntos", "Jogam juntos", "com"], ["separados", "Não jogam juntos", "sem"]] as const;

/** Uma dupla só vale quando os dois vão jogar. */
export const paresEntre = ({ juntos, separados }: Pares, ids: string[]): Pares => {
  const valem = (l: Par[]) => l.filter((p) => p.every((id) => ids.includes(id)));
  return { juntos: valem(juntos), separados: valem(separados) };
};

/** Duplas que o equilíbrio precisa respeitar. */
export function EditorDePares({ jogadores, pares, mudar }: { jogadores: JogadorLan[]; pares: Pares; mudar: (p: Pares) => void }) {
  const [tipo, setTipo] = useState<keyof Pares>("separados");
  const [dupla, setDupla] = useState<Par>(["", ""]);
  const nome = (id: string) => jogadores.find((j) => j.steamId === id)?.nickname;
  const presentes = dupla.every(nome);
  const repetida = TIPOS.some(([t]) => pares[t].some((p) => p.includes(dupla[0]) && p.includes(dupla[1])));
  const pronta = presentes && dupla[0] !== dupla[1] && !repetida;

  return (
    <fieldset className="space-y-3">
      <legend className="mb-2 text-sm text-secondary">Duplas que precisam ou não podem jogar juntas (opcional)</legend>
      <select aria-label="Tipo de dupla" className="campo w-full" value={tipo} onChange={(e) => setTipo(e.target.value as keyof Pares)}>{TIPOS.map(([t, rotulo]) => <option key={t} value={t}>{rotulo}</option>)}</select>
      <div className="grid grid-cols-2 gap-3">
        {([0, 1] as const).map((i) => (
          <select key={i} aria-label={`Jogador ${i + 1} da dupla`} className="campo w-full" value={nome(dupla[i]) ? dupla[i] : ""} onChange={(e) => setDupla(i ? [dupla[0], e.target.value] : [e.target.value, dupla[1]])}>
            <option value="">Escolha</option>{jogadores.map((j) => <option key={j.steamId} value={j.steamId}>{j.nickname}</option>)}
          </select>
        ))}
      </div>
      <button type="button" disabled={!pronta} className="botao w-full" onClick={() => { mudar({ ...pares, [tipo]: [...pares[tipo], dupla] }); setDupla(["", ""]); }}>Adicionar dupla</button>
      <ul className="space-y-2">
        {TIPOS.flatMap(([t, , ligacao]) => pares[t].filter((p) => p.every(nome)).map((p) => (
          <li key={t + p.join()} className="flex items-center justify-between gap-3 rounded-componente bg-surface-high pl-3">
            <span className="truncate">{nome(p[0])} <span className="text-secondary">{ligacao}</span> {nome(p[1])}</span>
            <button type="button" aria-label={`Tirar a dupla ${nome(p[0])} e ${nome(p[1])}`} className="min-h-11 cursor-pointer px-3 text-sm text-secondary hover:text-defeat" onClick={() => mudar({ ...pares, [t]: pares[t].filter((x) => x !== p) })}>Tirar</button>
          </li>
        )))}
      </ul>
    </fieldset>
  );
}

interface Resumo { A: { soma: number; media: number }; B: { soma: number; media: number }; diferenca: number; assumidos: string[] }

/** Força de cada time. Fica só no painel, porque vem da avaliação do grupo. */
export function Equilibrio({ partida: p }: { partida: PartidaVisao }) {
  const [resumo, setResumo] = useState<Resumo | null>(null);
  const [falha, setFalha] = useState(false);
  const times = p.A.jogadores.map((j) => j.steamId).sort().join();
  useEffect(() => {
    let vale = true;
    chamar<Resumo>(`/api/lan/partidas/${p.id}/equilibrio`).then((r) => { if (vale) { setResumo(r); setFalha(false); } }, () => { if (vale) setFalha(true); });
    return () => { vale = false; };
  }, [p.id, times]);
  if (falha) return <p className="text-secondary">Não deu para calcular o equilíbrio agora.</p>;
  if (!resumo) return null;
  const total = resumo.A.soma + resumo.B.soma || 1;
  return (
    <div className="space-y-2 rounded-card bg-surface p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4"><h3 className="titulo text-2xl">Equilíbrio</h3><span className="text-secondary">Diferença de {decimal(resumo.diferenca)} level na soma</span></div>
      <div aria-hidden className="flex h-3 gap-1 overflow-hidden rounded-componente">{LADOS.map((l) => <span key={l} className={`lado-${l} bg-(--cor) transition-[width] duration-500`} style={{ width: `${(resumo[l].soma / total) * 100}%` }} />)}</div>
      <div className="flex justify-between font-semibold">{LADOS.map((l) => <span key={l} className={`lado-${l} text-(--cor)`}>Média {decimal(resumo[l].media)}</span>)}</div>
      {resumo.assumidos.length > 0 && <p className="text-sm text-secondary">Sem level cadastrado, contados como 17: {resumo.assumidos.join(", ")}.</p>}
    </div>
  );
}

/** Toque em um jogador de cada time para trocar os dois. */
export function TimesComTroca({ partida: p, ocupado, trocar }: { partida: PartidaVisao; ocupado: boolean; trocar: (a: string, b: string) => void }) {
  const [marcado, setMarcado] = useState<{ lado: Lado; id: string } | null>(null);
  const tocar = (lado: Lado, id: string) => {
    if (!marcado || marcado.lado === lado) return setMarcado(marcado?.id === id ? null : { lado, id });
    setMarcado(null);
    trocar(marcado.id, id);
  };
  return (
    <div className="space-y-3">
      <p role="status" className="text-secondary">{marcado ? "Agora toque em quem entra no lugar, no outro time." : "Para trocar dois jogadores, toque em um de cada time."}</p>
      <div className="grid gap-4 sm:grid-cols-2">{LADOS.map((l) => (
        <div key={l} className={`lado-${l} rounded-card bg-surface p-5`}><h3 className="titulo mb-3 text-2xl text-(--cor)">{p[l].nome} <LadoCs partida={p} lado={l} /></h3>
          <ul className="space-y-1">{p[l].jogadores.map((j) => (
            <li key={j.steamId}><button type="button" disabled={ocupado} aria-pressed={marcado?.id === j.steamId} onClick={() => tocar(l, j.steamId)} className="flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-componente px-2 text-left font-medium hover:bg-surface-high disabled:opacity-60 aria-pressed:bg-(--cor) aria-pressed:text-(--color-base)"><Avatar jogador={j} className="size-9" /><span className="truncate">{j.nickname}</span></button></li>
          ))}</ul>
        </div>))}
      </div>
    </div>
  );
}
