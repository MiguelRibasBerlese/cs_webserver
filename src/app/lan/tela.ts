"use client";
import { useSyncExternalStore } from "react";

const TELA_LARGA = "(min-width: 1024px) and (orientation: landscape)";
const observar = (avisar: () => void) => {
  const m = window.matchMedia(TELA_LARGA);
  m.addEventListener("change", avisar);
  return () => m.removeEventListener("change", avisar);
};

/** Verdadeiro na TV e no computador; falso no celular e em tela em pé. */
export const useTelaLarga = () => useSyncExternalStore(observar, () => window.matchMedia(TELA_LARGA).matches, () => true);
