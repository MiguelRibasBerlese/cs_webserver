"use client";
import { useEffect, useMemo, useState } from "react";
import { TelaoVisual } from "../telao/telao";
import { montarRoteiro } from "./roteiro";

export function Demonstracao() {
  const passos = useMemo(montarRoteiro, []);
  const [indice, setIndice] = useState(0);
  const [rodando, setRodando] = useState(true);
  const passo = passos[indice];
  const capitulos = [...new Set(passos.map((p) => p.capitulo))];

  useEffect(() => {
    if (!rodando) return;
    const id = setTimeout(() => setIndice((i) => (i + 1) % passos.length), passo.esperaMs);
    return () => clearTimeout(id);
  }, [rodando, passo, passos.length]);

  return (
    <>
      <TelaoVisual estado={passo.estado} />
      <nav aria-label="Controles da demonstração" className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-1.5 overflow-x-auto bg-black/85 p-1.5 text-sm opacity-100 transition-opacity lg:opacity-0 lg:focus-within:opacity-100 lg:hover:opacity-100">
        <span className="px-2 whitespace-nowrap">Demonstração, números inventados</span>
        {capitulos.map((c) => (
          <button key={c} type="button" aria-current={c === passo.capitulo} onClick={() => setIndice(passos.findIndex((p) => p.capitulo === c))}
            className="min-h-11 cursor-pointer rounded-componente px-3 font-semibold whitespace-nowrap hover:bg-white/15 aria-[current=true]:bg-laranja aria-[current=true]:text-(--color-base)">{c}</button>
        ))}
        <button type="button" onClick={() => setIndice((i) => (i + 1) % passos.length)} className="ml-auto min-h-11 cursor-pointer rounded-componente px-3 font-semibold whitespace-nowrap hover:bg-white/15">Próximo passo</button>
        <button type="button" onClick={() => setRodando((r) => !r)} className="min-h-11 cursor-pointer rounded-componente px-3 font-semibold whitespace-nowrap hover:bg-white/15">{rodando ? "Pausar" : "Continuar"}</button>
      </nav>
    </>
  );
}
