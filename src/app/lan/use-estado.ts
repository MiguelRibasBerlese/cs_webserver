"use client";
import { useCallback, useEffect, useState } from "react";
import type { EstadoLan } from "@/aplicacao/lan/estado";

const INTERVALO_MS = 2000;

export function useEstado(inicial: EstadoLan) {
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
    const id = setInterval(atualizar, INTERVALO_MS);
    return () => clearInterval(id);
  }, [atualizar]);

  return { estado, conectado, atualizar };
}
