"use client";
import { useCallback, useEffect, useState } from "react";
import { chamar } from "./chamar";
import { nomeMapa } from "./componentes";
import type { Confirmar } from "./confirmar";
import type { Executar } from "./painel";

interface Fora { id: number; mapa: string; criadaEm: string; placarA: number; placarB: number; nomeA: string; nomeB: string }
const DATA = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });

/** Partidas canceladas depois de começar. Some da tela quando não há nenhuma. */
export function ForaDoRanking({ ocupado, executar, confirmar }: { ocupado: boolean; executar: Executar; confirmar: Confirmar }) {
  const [partidas, setPartidas] = useState<Fora[]>([]);
  const [erro, setErro] = useState("");
  const carregar = useCallback(() => {
    chamar<Fora[]>("/api/lan/partidas").then((l) => { setPartidas(l); setErro(""); }, (e: unknown) => setErro(e instanceof Error ? e.message : "Não deu para carregar as partidas."));
  }, []);
  useEffect(carregar, [carregar]);

  const contar = (p: Fora) => confirmar({
    pergunta: `Contar ${nomeMapa(p.mapa)}, ${p.placarA} a ${p.placarB}, no ranking?`, acao: "Contar no ranking",
    aoConfirmar: async () => { if (await executar(() => chamar(`/api/lan/partidas/${p.id}`, "PATCH", { acao: "contar" }))) carregar(); },
  });

  if (erro) return <p role="alert" className="font-semibold text-defeat">{erro}</p>;
  if (!partidas.length) return null;
  return (
    <section className="space-y-4 pt-6">
      <h3 className="titulo text-3xl">Fora do ranking</h3>
      <p className="text-secondary">Partidas canceladas depois de começar. Os dados continuam guardados.</p>
      <ul className="space-y-3">
        {partidas.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-4 rounded-card bg-surface p-4">
            <div className="min-w-0">
              <p className="text-lg font-semibold">{nomeMapa(p.mapa)}: {p.nomeA} {p.placarA} a {p.placarB} {p.nomeB}</p>
              <p className="text-sm text-secondary">Criada em {DATA.format(new Date(p.criadaEm))}</p>
            </div>
            <button type="button" disabled={ocupado} className="botao" onClick={() => contar(p)}>Contar no ranking</button>
          </li>
        ))}
      </ul>
    </section>
  );
}
