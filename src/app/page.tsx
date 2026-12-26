import Link from "next/link";
import { Marca } from "./lan/componentes";

export default function Inicio() {
  return (
    <main className="mx-auto grid min-h-[100dvh] max-w-5xl content-center items-center justify-items-center gap-10 p-6 md:grid-cols-[auto_1fr] md:justify-items-start md:gap-20">
      <Marca versao="vertical" className="chega h-[46dvh] md:h-[78dvh]" />
      <div className="grid w-full max-w-sm gap-8">
        <h1 className="titulo text-center text-6xl md:text-left md:text-8xl">LAN de CS2</h1>
        <nav className="grid gap-3">
          <Link href="/lan/cadastro" className="botao-principal min-h-14 text-lg">Entrar na LAN</Link>
          <Link href="/lan/estatisticas" className="botao min-h-14 text-lg">Times e estatísticas</Link>
          <Link href="/lan/telao" className="botao min-h-14 text-lg">Telão ao vivo</Link>
          <Link href="/lan" className="botao min-h-14 text-lg">Painel do organizador</Link>
        </nav>
      </div>
    </main>
  );
}
