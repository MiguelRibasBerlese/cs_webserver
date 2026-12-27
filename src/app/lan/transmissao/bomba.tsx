import type { PartidaVisao } from "@/aplicacao/lan/estado";
import type { BombaAoVivo } from "@/aplicacao/lan/leitor";
import { decimal } from "../componentes";
import { Arma, pessoa } from "./pecas";

const CHANCES = { DA_TEMPO: "Dá para desarmar", SO_COM_KIT: "Só com kit", NAO_DA: "Não dá mais tempo" };

const Barra = ({ parte, className }: { parte: number; className: string }) => <span aria-hidden className={`trilho ${className}`}><i style={{ transform: `scaleX(${Math.min(1, parte)})` }} /></span>;

/** As duas barras usam a mesma escala: se a do desarme é menor que a da bomba, dá tempo. */
export function BarraDaBomba({ bomba: b, partida }: { bomba: BombaAoVivo; partida: PartidaVisao | null }) {
  const d = b.desarme;
  const situacao = d ? (d.daTempo ? "DA_TEMPO" : "NAO_DA") : b.chance;
  return (
    <section aria-label="Bomba" className={`painel-bomba ${situacao}`}>
      <div className="linha">
        <Arma nome="c4" />
        <Barra parte={b.restante / b.escala} className="da-bomba" />
        <strong>{decimal(b.restante)}</strong>
      </div>
      {d && (
        <div className="linha">
          <Arma nome="defuser" />
          <Barra parte={d.restante / b.escala} className="do-desarme" />
          <strong>{decimal(d.restante)}</strong>
        </div>
      )}
      <p>
        {d && <span>{d.quem ? pessoa(d.quem, partida).nickname : "CT"} desarmando {d.kit ? "com kit" : "sem kit"}</span>}
        <strong role="status">{d ? (d.daTempo ? "Dá tempo!" : "Não dá tempo!") : CHANCES[b.chance]}</strong>
      </p>
    </section>
  );
}
