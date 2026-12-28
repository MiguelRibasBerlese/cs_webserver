"use client";
import { Skull, Crosshair } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import type { PartidaVisao } from "@/aplicacao/lan/estado";
import type { ArmaEmJogo, EquipeEmJogo, JogadorEmJogo } from "@/aplicacao/lan/gsi";
import type { JogoNaTela } from "@/aplicacao/lan/leitor";
import { Digitos, Marca, semTime, SUAVE } from "../componentes";
import { TelaDePausa } from "../telao/pausa";
import { BarraDaBomba } from "./bomba";
import { Estatisticas } from "./estatisticas";
import { Arma, Foto, nomeDaEquipe, pessoa } from "./pecas";

const dinheiro = (n: number) => `$ ${n.toLocaleString("pt-BR")}`;
const relogio = (s: number) => `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, "0")}`;
const FASES: Record<string, string> = { freezetime: "Compra", bomb: "Bomba", defuse: "Desarmando", over: "Fim do round", paused: "Pausa", timeout_ct: "Tempo CT", timeout_t: "Tempo TR", warmup: "Aquecimento" };

function Cartao({ jogador: j, partida, observado }: { jogador: JogadorEmJogo; partida: PartidaVisao | null; observado: boolean }) {
  const quem = pessoa(j, partida);
  const morto = j.vida <= 0;
  return (
    <li className={`cartao ${morto ? "morto" : ""} ${observado ? "observado" : ""}`}>
      <span className="tecla">{j.tecla}</span>
      <div className="corpo">
        <span aria-hidden className="vida-cheia" style={{ transform: `scaleX(${Math.min(100, j.vida) / 100})` }} />
        <div className="saude">
          <strong>{morto ? <Skull weight="fill" aria-label="Morto" /> : j.vida}</strong>
          <span className="itens">
            {j.colete > 0 && <Arma nome={j.capacete ? "assaultsuit" : "kevlar"} />}
            {j.kit && <Arma nome="defuser" />}
            {j.bomba && <Arma nome="c4" className="c4" />}
          </span>
        </div>
        <div className="arsenal">
          {j.arma && <Arma nome={j.arma} className="arma" />}
          <span className="itens">{j.granadas.slice(0, 4).map((g, i) => <Arma key={i} nome={g} />)}</span>
        </div>
        <Foto quem={quem} />
        <div className="resumo">
          <span className="nick">{quem.nickname}</span>
          <span className="numeros"><Crosshair weight="bold" aria-label="Kills" />{j.kills}<Skull weight="fill" aria-label="Mortes" />{j.mortes}</span>
          <span className="grana">{dinheiro(j.dinheiro)}</span>
        </div>
      </div>
    </li>
  );
}

function Coluna({ equipe: e, partida, lugar, observado, compra }: { equipe: EquipeEmJogo; partida: PartidaVisao | null; lugar: "esquerda" | "direita"; observado: string | undefined; compra: boolean }) {
  const soma = (campo: "dinheiro" | "equipamento") => e.jogadores.reduce((s, j) => s + j[campo], 0);
  return (
    <section className={`coluna ${lugar} equipe-${e.equipe}`}>
      <h2><span>Time {nomeDaEquipe(e, partida)}</span><small>{compra ? `Equipamento ${dinheiro(soma("equipamento"))}` : e.equipe}</small></h2>
      <ul>{e.jogadores.slice(0, 5).map((j) => <Cartao key={j.steamId} jogador={j} partida={partida} observado={j.steamId === observado} />)}</ul>
    </section>
  );
}

function Topo({ jogo, partida }: { jogo: JogoNaTela; partida: PartidaVisao | null }) {
  const { relogio: r, bombaPlantada } = jogo;
  const meio = (e: EquipeEmJogo, lugar: string) => (
    <div className={`metade ${lugar} equipe-${e.equipe}`}>
      <span className="nome-time">{nomeDaEquipe(e, partida)}</span>
      <Digitos valor={e.placar} className="placar-topo" />
    </div>
  );
  return (
    <header className="topo">
      {meio(jogo.esquerda, "esquerda")}
      <div className={`relogio ${bombaPlantada ? "bomba" : ""}`}>
        <strong>{bombaPlantada && <Arma nome="c4" />}{relogio(jogo.bomba?.restante ?? r.segundos)}</strong>
        <small>{FASES[r.fase] ?? `Round ${jogo.round}`}</small>
      </div>
      {meio(jogo.direita, "direita")}
    </header>
  );
}

/** Balas no pente e, ao lado, um desenho por pente cheio que resta. */
function Municao({ arma: a }: { arma: ArmaEmJogo }) {
  return (
    <span>
      <strong>{a.balas}</strong>
      {a.cartuchos !== null && <small>+ {a.cartuchos} cartuchos</small>}
      {a.pentes !== null && (
        <span className="pentes" role="img" aria-label={`${a.pentes} ${a.pentes === 1 ? "pente" : "pentes"} de reserva`}>
          {a.pentes > 0 ? Array.from({ length: Math.min(5, a.pentes) }, (_, i) => <i key={i} />) : <small>último pente</small>}
        </span>
      )}
    </span>
  );
}

function Observado({ jogador: j, partida }: { jogador: JogadorEmJogo; partida: PartidaVisao | null }) {
  const quem = pessoa(j, partida);
  return (
    <aside className={`em-foco equipe-${j.equipe}`}>
      <Foto quem={quem} />
      <div className="quem-foco">
        <strong>{quem.nickname}</strong>
        <span>{j.kills} / {j.mortes} / {j.assists}{j.killsNoRound > 0 && <em>{j.killsNoRound} no round</em>}</span>
      </div>
      <div className="medida"><strong>{j.vida}</strong><small>Vida</small></div>
      <div className="medida"><strong>{j.colete}</strong><small>Colete</small></div>
      {j.naMao && (
        <div className="municao">
          <Arma nome={j.naMao.icone} />
          {j.naMao.capacidade > 0 && <Municao arma={j.naMao} />}
        </div>
      )}
    </aside>
  );
}

export function Hud({ jogo, partida, comEstatisticas }: { jogo: JogoNaTela; partida: PartidaVisao | null; comEstatisticas: boolean }) {
  const compra = jogo.relogio.fase === "freezetime";
  const observado = jogo.observado?.steamId;
  const vencedora = jogo.vitoria && [jogo.esquerda, jogo.direita].find((e) => e.equipe === jogo.vitoria?.equipe);
  // O CS2 avisa a pausa; o registro do servidor diz quem pediu, e cobre se o aviso não vier.
  const pausa = jogo.pausa ?? (partida?.pausa && compra ? { equipe: null, segundos: null } : null);
  const pediu = pausa?.equipe ? nomeDaEquipe(jogo.esquerda.equipe === pausa.equipe ? jogo.esquerda : jogo.direita, partida) : partida?.pausa?.lado ? semTime(partida[partida.pausa.lado].nome) : null;
  const naPausa = (e: EquipeEmJogo) => ({ nome: nomeDaEquipe(e, partida), placar: e.placar, classe: `equipe-${e.equipe}` });
  return (
    <div className={`hud ${comEstatisticas ? "recolhido" : ""}`}>
      <Topo jogo={jogo} partida={partida} />
      {jogo.bomba && <BarraDaBomba bomba={jogo.bomba} partida={partida} />}
      <AnimatePresence>{comEstatisticas && !pausa && <Estatisticas key="estatisticas" jogo={jogo} partida={partida} />}</AnimatePresence>
      <AnimatePresence>
        {vencedora && (
          <motion.div key={jogo.round} className={`fim-do-round equipe-${vencedora.equipe}`} initial={{ opacity: 0, y: -30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.45, ease: SUAVE }}>
            <strong className="titulo">Round do Time {nomeDaEquipe(vencedora, partida)}</strong>
            {jogo.vitoria?.motivo && <span>{jogo.vitoria.motivo}</span>}
          </motion.div>
        )}
      </AnimatePresence>
      <Coluna equipe={jogo.esquerda} partida={partida} lugar="esquerda" observado={observado} compra={compra} />
      <Coluna equipe={jogo.direita} partida={partida} lugar="direita" observado={observado} compra={compra} />
      {jogo.observado && <Observado jogador={jogo.observado} partida={partida} />}
      <AnimatePresence>
        {pausa && <TelaDePausa key="pausa" esquerda={naPausa(jogo.esquerda)} direita={naPausa(jogo.direita)} quem={pediu} segundos={pausa.segundos}><Estatisticas jogo={jogo} partida={partida} /></TelaDePausa>}
      </AnimatePresence>
    </div>
  );
}

/** Sem os dados do CS2, o placar vem do site, round a round, e o resto fica com o HUD do próprio jogo. */
export function PlacarDoSite({ partida: p }: { partida: PartidaVisao }) {
  return (
    <div className="hud">
      <header className="topo">
        <div className="metade esquerda lado-A"><span className="nome-time">{semTime(p.A.nome)}</span><Digitos valor={p.A.placar} className="placar-topo" /></div>
        <div className="relogio"><Marca versao="simbolo" className="marca" /></div>
        <div className="metade direita lado-B"><span className="nome-time">{semTime(p.B.nome)}</span><Digitos valor={p.B.placar} className="placar-topo" /></div>
      </header>
    </div>
  );
}
