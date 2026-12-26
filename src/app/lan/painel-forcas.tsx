"use client";
import { useCallback, useState, type FormEvent } from "react";
import { TIERS, type Forca } from "@/dominio/lan/forca";
import { chamar } from "./chamar";

interface LinhaForca extends Forca { steamId: string; nickname: string }

const numero = (texto: FormDataEntryValue | null) => (texto ? Number(String(texto).replace(",", ".")) : null);

/** Avaliação do grupo, usada só no equilíbrio. Nenhuma tela aberta mostra estes números. */
export function Niveis() {
  const [linhas, setLinhas] = useState<LinhaForca[] | null>(null);
  const [aviso, setAviso] = useState("");
  const falhou = (e: unknown) => setAviso(e instanceof Error ? e.message : "Algo deu errado.");
  const carregar = useCallback(() => chamar<LinhaForca[]>("/api/lan/forcas").then(setLinhas, falhou), []);

  async function importar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    try {
      const r = await chamar<{ salvos: string[]; naoEncontrados: string[] }>("/api/lan/forcas", "POST", { texto: new FormData(evento.currentTarget).get("texto") });
      setAviso(`${r.salvos.length} ${r.salvos.length === 1 ? "jogador salvo" : "jogadores salvos"}.${r.naoEncontrados.length ? ` Sem cadastro com este apelido: ${r.naoEncontrados.join(", ")}.` : ""}`);
      await carregar();
    } catch (e) { falhou(e); }
  }

  async function salvar(antes: LinhaForca, form: HTMLFormElement) {
    const dados = new FormData(form);
    const nova = { steamId: antes.steamId, nivel: numero(dados.get("nivel")), tier: (dados.get("tier") || null) as LinhaForca["tier"], hltv: numero(dados.get("hltv")) };
    if (nova.nivel === antes.nivel && nova.tier === antes.tier && nova.hltv === antes.hltv) return;
    try {
      await chamar("/api/lan/forcas", "PATCH", nova);
      setLinhas((l) => l && l.map((x) => (x.steamId === antes.steamId ? { ...x, ...nova } : x)));
      setAviso(`${antes.nickname} salvo.`);
    } catch (e) { falhou(e); }
  }

  return (
    <details className="rounded-card bg-surface p-5" onToggle={(e) => { if (e.currentTarget.open) void carregar(); }}>
      <summary className="titulo cursor-pointer text-2xl">Níveis para o equilíbrio</summary>
      <div className="mt-5 space-y-6">
        <p className="text-secondary">Só você vê estes números. Eles servem para montar times parelhos no modo Equilíbrio.</p>
        <p role="status" className={aviso ? "rounded-componente bg-surface-high px-4 py-3 font-semibold" : "sr-only"}>{aviso}</p>
        <form onSubmit={importar} className="space-y-3">
          <label className="block text-sm text-secondary">Cole a lista, uma linha por jogador: apelido | tier | level | hltv
            <textarea name="texto" required rows={8} maxLength={20000} spellCheck={false} placeholder={"apelido, outro apelido | B | 15 | 1,05\noutro jogador | C | 12 |"} className="campo mt-1 block w-full py-3 font-mono text-sm" />
          </label>
          <button className="botao-principal">Importar lista</button>
        </form>
        {linhas && (
          <ul className="grid gap-x-8 gap-y-2 lg:grid-cols-2">
            {linhas.map((l) => (
              // A chave muda depois de importar, para os campos receberem os valores novos.
              <li key={`${l.steamId} ${l.nivel} ${l.tier} ${l.hltv}`}>
                <form onSubmit={(e) => { e.preventDefault(); void salvar(l, e.currentTarget); }} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) void salvar(l, e.currentTarget); }} className="grid grid-cols-[1fr_4.5rem_4.5rem_5rem] items-end gap-2">
                  <span className="flex min-h-12 min-w-0 items-center font-medium"><span className="truncate">{l.nickname}</span></span>
                  <label className="text-xs text-secondary">Tier<select name="tier" defaultValue={l.tier ?? ""} className="campo w-full"><option value="" />{TIERS.map((t) => <option key={t}>{t}</option>)}</select></label>
                  <label className="text-xs text-secondary">Level<input name="nivel" inputMode="decimal" defaultValue={l.nivel?.toString().replace(".", ",") ?? ""} className="campo w-full" /></label>
                  <label className="text-xs text-secondary">HLTV<input name="hltv" inputMode="decimal" defaultValue={l.hltv?.toString().replace(".", ",") ?? ""} className="campo w-full" /></label>
                  <button className="sr-only">Salvar {l.nickname}</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </div>
    </details>
  );
}
