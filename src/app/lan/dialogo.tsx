"use client";
import { X } from "@phosphor-icons/react";
import type { ReactNode, RefObject } from "react";

/** Janela com título e botão de fechar. Quem usa abre com `ref.current.showModal()`. */
export function Dialogo({ ref, titulo, aoFechar, children }: { ref: RefObject<HTMLDialogElement | null>; titulo: string; aoFechar?: () => void; children: ReactNode }) {
  return (
    <dialog ref={ref} onClose={aoFechar} aria-label={titulo} className="confirma max-h-[calc(100dvh-2rem)] w-[min(34rem,calc(100vw-2rem))] overflow-y-auto rounded-card bg-surface-high p-6 text-primary">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 className="titulo text-3xl">{titulo}</h2>
        <button type="button" aria-label="Fechar" onClick={() => ref.current?.close()} className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-componente hover:bg-border"><X aria-hidden size={22} weight="bold" /></button>
      </div>
      {children}
    </dialog>
  );
}
