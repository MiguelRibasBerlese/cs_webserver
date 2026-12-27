import { Broadcast, UserList } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { Agora } from "./agora";
import { Granada } from "./granada";
import { Marca } from "./lan/componentes";
import "./lan/telao/telao.css";
import "./inicio.css";

export default function Inicio() {
  return (
    <main className="inicio">
      <Granada />
      <header>
        <Marca versao="horizontal" className="h-14 sm:h-20" />
        <nav aria-label="Telas da LAN">
          <Link href="/lan/telao"><Broadcast aria-hidden size={22} weight="bold" />Telão ao vivo</Link>
          <Link href="/lan"><UserList aria-hidden size={22} weight="bold" />Painel do organizador</Link>
        </nav>
      </header>
      <div className="chamada">
        <h1 className="titulo">LAN de CS2</h1>
        <Agora />
        <div className="acoes">
          <Link href="/lan/cadastro" className="botao-principal min-h-16 px-8 text-xl">Entrar na LAN</Link>
          <Link href="/lan/estatisticas" className="botao min-h-16 px-8 text-xl">Times e estatísticas</Link>
        </div>
      </div>
    </main>
  );
}
