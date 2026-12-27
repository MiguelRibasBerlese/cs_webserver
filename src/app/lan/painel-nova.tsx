"use client";
import { CaretDown, Check, Crown, Prohibit, Scales, Shuffle, UserPlus } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { useState, type Dispatch, type SetStateAction } from "react";
import type { JogadorLan, ModoEscolha } from "@/dominio/lan/tipos";
import { VETO } from "@/dominio/lan/veto";
import { chamar } from "./chamar";
import { Avatar, LADOS, nomeMapa, SUAVE } from "./componentes";
import { FotoMapa } from "./mapas";
import type { Executar } from "./painel";
import { EditorDePares, paresEntre, type Pares } from "./painel-times";

const MODOS = [
  { valor: "CAPITAES", nome: "Capitães", texto: "Dois capitães escolhem um jogador por vez.", Icone: Crown },
  { valor: "SORTEIO", nome: "Sorteio", texto: "Os times saem na sorte.", Icone: Shuffle },
  { valor: "EQUILIBRIO", nome: "Equilíbrio", texto: "Times parelhos pelo level e pelo que cada um jogou na LAN.", Icone: Scales },
] as const satisfies { valor: ModoEscolha; [campo: string]: unknown }[];

/** Limite da rota que cria a partida. */
const MAXIMO = 12;
const FOTOS_DO_VETO = ["de_mirage", "de_inferno", "de_ancient"];

interface Props {
  jogadores: JogadorLan[]; presentes: string[]; setPresentes: Dispatch<SetStateAction<string[]>>;
  pares: Pares; setPares: (p: Pares) => void; mapas: string[]; ocupado: boolean; executar: Executar; cadastrar: () => void;
}

export function NovaPartida({ jogadores, presentes, setPresentes, pares, setPares, mapas, ocupado, executar, cadastrar }: Props) {
  const [modo, setModo] = useState<ModoEscolha>("CAPITAES");
  const [mapa, setMapa] = useState(VETO);
  const [capitaes, setCapitaes] = useState({ A: "", B: "" });
  const marcados = jogadores.filter((j) => presentes.includes(j.steamId));
  const todos = marcados.length === jogadores.length;
  const alternar = (id: string) => setPresentes((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  const capitao = { A: marcados.find((j) => j.steamId === capitaes.A), B: marcados.find((j) => j.steamId === capitaes.B) };

  const falta = marcados.length < 2 ? "Marque pelo menos dois jogadores."
    : marcados.length > MAXIMO ? `Marque no máximo ${MAXIMO} jogadores.`
    : modo === "CAPITAES" && !(capitao.A && capitao.B) ? "Escolha os dois capitães."
    : "";
  const resumo = `${marcados.length} jogadores, ${mapa === VETO ? "mapa no veto" : nomeMapa(mapa)}`;

  const criar = () => executar(() => chamar("/api/lan/partidas", "POST", {
    modo, mapa, presentes: marcados.map((j) => j.steamId),
    ...(modo === "CAPITAES" ? { capitaoA: capitao.A?.steamId, capitaoB: capitao.B?.steamId } : {}),
    ...(modo === "EQUILIBRIO" ? paresEntre(pares, marcados.map((j) => j.steamId)) : {}),
  }));

  // Escolher para um lado quem já era capitão do outro troca os dois de lugar.
  const escolherCapitao = (l: "A" | "B", id: string) => {
    const outro = l === "A" ? "B" : "A";
    setCapitaes((c) => ({ ...c, [l]: id, ...(id && c[outro] === id ? { [outro]: c[l] } : {}) }));
  };

  return (
    <div className="space-y-12">
      <section className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="titulo text-4xl">Quem joga <span className="text-laranja">{marcados.length}</span><span className="text-2xl text-secondary"> de {jogadores.length}</span></h2>
          <div className="acoes-secao">
            {jogadores.length > 0 && <button type="button" className="botao" onClick={() => setPresentes(todos ? [] : jogadores.map((j) => j.steamId))}>{todos ? "Desmarcar todos" : "Marcar todos"}</button>}
            <button type="button" className="botao" onClick={cadastrar}><UserPlus aria-hidden size={20} weight="bold" />Cadastrar jogador</button>
          </div>
        </div>
        {jogadores.length === 0 && <p className="max-w-prose text-lg text-secondary">Ninguém se cadastrou ainda. Mande a página de cadastro para os jogadores: quem entrar com a Steam aparece aqui sozinho.</p>}
        <ul className="fichas">
          <AnimatePresence initial={false}>
            {jogadores.map((j) => {
              const vai = presentes.includes(j.steamId);
              return (
                <motion.li key={j.steamId} layout initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} transition={{ duration: 0.3, ease: SUAVE }}>
                  <button type="button" aria-pressed={vai} onClick={() => alternar(j.steamId)} className="ficha-jogador">
                    <span className="foto"><Avatar jogador={j} className="size-full" />{vai && <motion.span className="marca-certo" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ duration: 0.25, ease: SUAVE }}><Check aria-hidden size={16} weight="bold" /></motion.span>}</span>
                    <span className="nick">{j.nickname}</span>
                  </button>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      </section>

      <div className="grid gap-12 lg:grid-cols-[5fr_6fr] lg:gap-14">
        <section className="space-y-5">
          <h2 className="titulo text-4xl">Times</h2>
          <fieldset className="modos"><legend className="sr-only">Como dividir os times</legend>
            {MODOS.map(({ valor, nome, texto, Icone }) => (
              <label key={valor}>
                <input type="radio" name="modo" className="sr-only" checked={modo === valor} onChange={() => setModo(valor)} />
                <Icone aria-hidden size={26} weight="bold" />
                <span><strong>{nome}</strong><span>{texto}</span></span>
              </label>
            ))}
          </fieldset>
          {modo === "CAPITAES" && (
            <div className="grid grid-cols-2 gap-2">{LADOS.map((l) => (
              <label key={l} className={`vaga-capitao lado-${l}`}>
                {capitao[l] ? <Avatar key={capitao[l].steamId} jogador={capitao[l]} className="chega size-14" /> : <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-full border-2 border-dashed"><Crown size={24} weight="bold" /></span>}
                <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{l === "A" ? "Capitão 1" : "Capitão 2"}</span><span className="titulo block truncate pb-0.5 text-2xl">{capitao[l]?.nickname ?? "Quem?"}</span></span>
                <CaretDown aria-hidden size={20} weight="bold" className="shrink-0" />
                <select aria-label={l === "A" ? "Capitão 1" : "Capitão 2"} value={capitao[l]?.steamId ?? ""} onChange={(e) => escolherCapitao(l, e.target.value)}>
                  <option value="">{marcados.length ? "Escolha" : "Marque quem joga primeiro"}</option>{marcados.map((j) => <option key={j.steamId} value={j.steamId}>{j.nickname}</option>)}
                </select>
              </label>))}
            </div>
          )}
          {modo === "EQUILIBRIO" && <EditorDePares jogadores={marcados} pares={pares} mudar={setPares} />}
        </section>

        <section className="space-y-5">
          <h2 className="titulo text-4xl">Mapa</h2>
          <fieldset className="mapas-escolha"><legend className="sr-only">Mapa da partida</legend>
            <label className="opcao-veto">
              <input type="radio" name="mapa" className="sr-only" checked={mapa === VETO} onChange={() => setMapa(VETO)} />
              <span className="fotos">{FOTOS_DO_VETO.map((m) => <FotoMapa key={m} mapa={m} />)}</span>
              <span className="nome titulo"><Prohibit aria-hidden size={22} weight="bold" />Decidir no veto</span>
            </label>
            {mapas.map((m) => (
              <label key={m}>
                <input type="radio" name="mapa" className="sr-only" checked={mapa === m} onChange={() => setMapa(m)} />
                <FotoMapa mapa={m} /><span className="nome titulo">{nomeMapa(m)}</span>
              </label>
            ))}
          </fieldset>
        </section>
      </div>

      <div className="barra-criar">
        <p role="status">{falta || resumo}</p>
        <button type="button" disabled={ocupado || falta !== ""} onClick={criar} className="botao-principal min-h-14 px-8 text-lg">{modo === "CAPITAES" ? "Começar escolha" : "Montar times"}</button>
      </div>
    </div>
  );
}
