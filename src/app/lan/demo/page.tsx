import type { Metadata } from "next";
import { Demonstracao } from "./demonstracao";

export const metadata: Metadata = { title: "Demonstração do telão", robots: { index: false } };

/** Não lê o banco: serve para ver o visual na TV sem partida no servidor. */
export default function PaginaDemo() {
  return <Demonstracao />;
}
