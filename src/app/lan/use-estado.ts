"use client";
import { useCallback, useEffect, useState } from "react";
import type { EstadoLan } from "@/aplicacao/lan/estado";

const INTERVALO_MS = 2000;
const INTERVALO_DA_VERSAO_MS = 60000;

export function useEstado(inicial: EstadoLan, intervalo = INTERVALO_MS) {
  const [estado, setEstado] = useState(inicial);
  const [conectado, setConectado] = useState(true);

  const atualizar = useCallback(async () => {
    try {
      const r = await fetch("/api/lan/estado", { cache: "no-store" });
      if (r.ok) setEstado((await r.json()) as EstadoLan);
      setConectado(r.ok);
    } catch {
      setConectado(false); // mantém o último placar na tela e avisa
    }
  }, []);

  useEffect(() => {
    const id = setInterval(atualizar, intervalo);
    return () => clearInterval(id);
  }, [atualizar, intervalo]);

  return { estado, conectado, atualizar };
}

/** Recarrega a página quando uma versão nova do site é publicada: a TV não fica presa no visual antigo. */
export function useVersaoNova() {
  useEffect(() => {
    let atual: string | null = null;
    const conferir = async () => {
      try {
        const { versao } = (await (await fetch("/lan/versao", { cache: "no-store" })).json()) as { versao: string };
        if (atual && versao !== atual) window.location.reload();
        atual = versao;
      } catch { /* sem conexão: tenta de novo na próxima volta */ }
    };
    void conferir();
    const id = setInterval(conferir, INTERVALO_DA_VERSAO_MS);
    return () => clearInterval(id);
  }, []);
}
