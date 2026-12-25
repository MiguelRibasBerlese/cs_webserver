"use client";
import { useRef, useState, type ReactNode } from "react";

interface Pedido { pergunta: string; acao: string; aoConfirmar: () => unknown }
export type Confirmar = (pedido: Pedido) => void;

/** Confirmação dentro da página, no lugar do `confirm` do navegador. */
export function useConfirmar(): [Confirmar, ReactNode] {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const abrir: Confirmar = (novo) => { setPedido(novo); dialogo.current?.showModal(); };
  return [abrir, (
    <dialog key="confirma" ref={dialogo} aria-labelledby="pergunta" className="confirma w-[min(26rem,calc(100vw-2rem))] rounded-card bg-surface-high p-6 text-primary">
      <form method="dialog" className="space-y-6">
        <p id="pergunta" className="text-xl font-semibold text-balance">{pedido?.pergunta}</p>
        <div className="flex flex-wrap justify-end gap-3">
          <button className="botao">Voltar</button>
          <button className="botao border-defeat bg-defeat text-(--color-base)" onClick={() => pedido?.aoConfirmar()}>{pedido?.acao}</button>
        </div>
      </form>
    </dialog>
  )];
}
