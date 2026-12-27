"use client";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import type { VetoVisao } from "@/aplicacao/lan/estado";
import type { Lado } from "@/dominio/lan/tipos";
import { nomeMapa, semTime } from "./componentes";

/** Ponto da foto que não pode sair do quadro quando o cartão é estreito. */
const FOCO: Record<string, string> = { de_mirage: "46%", de_inferno: "50%", de_dust2: "44%", de_nuke: "43%", de_ancient: "50%", de_anubis: "55%", de_cache: "28%", de_overpass: "50%", de_train: "57%", de_vertigo: "52%", de_cbble: "42%" };

export const TODOS_OS_MAPAS = Object.keys(FOCO);

const caminho = (mapa: string) => `/mapas/${mapa}.webp`;

/** Deixa as fotos no cache, para nenhuma aparecer pela metade no meio de uma animação. */
export function carregarFotos() {
  for (const mapa of TODOS_OS_MAPAS) new Image().src = caminho(mapa);
}

/** Imagens do jogo, da Valve, pelo repositório MurkyYT/cs2-map-icons. */
export function FotoMapa({ mapa, className = "" }: { mapa: string; className?: string }) {
  if (!FOCO[mapa]) return null;
  // eslint-disable-next-line @next/next/no-img-element -- já está no tamanho e no formato certos
  return <img src={caminho(mapa)} alt="" className={`foto-mapa ${className}`} style={{ objectPosition: `${FOCO[mapa]} 50%` }} />;
}

const DURACAO_MS = 2600;
const FATIAS = 11;

/** Cacos em volta do tiro: um anel de triângulos no centro e um de placas até a borda. Semente fixa, para o servidor e o navegador desenharem igual. */
function cortar(mapa: string) {
  let s = [...mapa].reduce((n, c) => n * 31 + c.charCodeAt(0), 7) % 2147483647;
  const sorte = () => (s = (s * 48271) % 2147483647) / 2147483647;
  const [cx, cy] = [42 + sorte() * 16, 34 + sorte() * 12];
  const angulos = Array.from({ length: FATIAS }, (_, i) => ((i + sorte() * 0.7) / FATIAS) * Math.PI * 2);
  const raios = angulos.map(() => 14 + sorte() * 16);
  const ponto = (i: number, r: number) => [cx + Math.cos(angulos[i % FATIAS]) * r, cy + Math.sin(angulos[i % FATIAS]) * r * 0.6];
  const texto = (ps: number[][]) => `polygon(${ps.map(([x, y]) => `${x.toFixed(1)}% ${y.toFixed(1)}%`).join(",")})`;
  return angulos.flatMap((a, i) => {
    const j = (i + 1) % FATIAS;
    const dentro = [ponto(i, raios[i]), ponto(j, raios[j])];
    const giro = (sorte() - 0.5) * 90;
    const meio = a + Math.PI / FATIAS;
    return [
      { corte: texto([[cx, cy], ...dentro]), x: Math.cos(meio) * 70, y: 60 + sorte() * 60, giro: giro * 2, atraso: 0 },
      { corte: texto([dentro[0], ponto(i, 260), ponto(j, 260), dentro[1]]), x: Math.cos(meio) * 34, y: 90 + sorte() * 50, giro, atraso: 0.08 + sorte() * 0.22 },
    ];
  }).map((c) => ({ ...c, foco: `${cx.toFixed(0)}% ${cy.toFixed(0)}%` }));
}

/** O vidro com a foto leva um tiro, racha e cai. Ideia dos cacos independentes: "Broken by Design" (21st.dev/@gughigug/components/broken-by-design). */
export function Estilhacos({ mapa }: { mapa: string }) {
  const cacos = useMemo(() => cortar(mapa), [mapa]);
  const [acabou, setAcabou] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setAcabou(true), DURACAO_MS);
    return () => clearTimeout(id);
  }, []);
  if (acabou) return null;
  return (
    <span aria-hidden className="cacos">
      {cacos.map((c, i) => (
        <motion.span
          key={i} style={{ clipPath: c.corte, transformOrigin: c.foco }}
          initial={{ x: "0%", y: "0%", scale: 1, rotate: 0, opacity: 1 }}
          animate={{ x: ["0%", `${c.x * 0.03}%`, `${c.x}%`], y: ["0%", "0.4%", `${c.y}%`], scale: [1, 0.985, 0.8], rotate: [0, c.giro * 0.015, c.giro], opacity: [1, 1, 0] }}
          transition={{ duration: 1.7 + c.atraso, times: [0, 0.06, 1], ease: ["easeOut", [0.5, 0, 0.9, 0.6]], delay: 0.12 }}
        ><FotoMapa mapa={mapa} /></motion.span>
      ))}
      <motion.i className="clarao" style={{ left: cacos[0].foco.split(" ")[0], top: cacos[0].foco.split(" ")[1] }} initial={{ scale: 0, opacity: 1 }} animate={{ scale: 1, opacity: 0 }} transition={{ duration: 0.5, ease: "easeOut" }} />
    </span>
  );
}

const POR_FILEIRA = 7;

/** Um cartão por mapa, em duas fileiras quando são muitos. O conteúdo extra (botão do painel) entra em `acao`; `estatico` mostra um veto antigo sem a animação. */
export function MapasDoVeto({ veto, nomes, acao, estatico = false }: { veto: VetoVisao; nomes: Record<Lado, string>; estatico?: boolean; acao?: (mapa: string, banido: boolean) => React.ReactNode }) {
  const sobraram = veto.mapas.filter((m) => !m.banidoPor).length;
  const meio = veto.mapas.length > POR_FILEIRA ? Math.ceil(veto.mapas.length / 2) : veto.mapas.length;
  const fileiras = [veto.mapas.slice(0, meio), veto.mapas.slice(meio)].filter((f) => f.length);
  const fileira = (mapas: VetoVisao["mapas"]) => (
    <ul key={mapas[0].mapa} className={`mapas ${mapas.every((m) => m.banidoPor) ? "so-banidos" : ""}`}>
      {mapas.map(({ mapa, banidoPor }) => (
        <li key={mapa} className={banidoPor ? `banido lado-${banidoPor}` : sobraram === 1 ? "decidido" : ""}>
          <span className="quadro"><FotoMapa mapa={mapa} /></span>
          {banidoPor && !estatico && <Estilhacos mapa={mapa} />}
          <span className="nome-mapa titulo">{nomeMapa(mapa)}</span>
          {banidoPor && (
            <motion.span className="carimbo" initial={estatico ? false : { scale: 2.4, opacity: 0, rotate: -14 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={{ delay: 1, duration: 0.35, ease: [0.16, 1, 0.3, 1] }}>
              <span className="sr-only">Banido por </span>{semTime(nomes[banidoPor])}
            </motion.span>
          )}
          {acao?.(mapa, banidoPor !== null)}
        </li>
      ))}
    </ul>
  );
  return fileiras.length > 1 ? <div className="fileiras">{fileiras.map(fileira)}</div> : fileira(veto.mapas);
}
