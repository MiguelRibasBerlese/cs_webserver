import type { Metadata } from "next";
import Link from "next/link";
import { listarJogadores } from "@/infra/lan/repositorio";
import { Avatar, Marca } from "../componentes";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Cadastro na LAN" };

const AVISOS: Record<string, { texto: string; cor: string }> = {
  ok: { texto: "Cadastro feito. Confira seu nome na lista.", cor: "bg-claro" },
  recusado: { texto: "A Steam não confirmou o login. Tente de novo.", cor: "bg-defeat" },
  falha: { texto: "O cadastro não terminou. Tente de novo em um minuto.", cor: "bg-defeat" },
};

export default async function PaginaCadastro({ searchParams }: { searchParams: Promise<{ situacao?: string | string[] }> }) {
  const [{ situacao }, jogadores] = await Promise.all([searchParams, listarJogadores()]);
  const aviso = typeof situacao === "string" && Object.hasOwn(AVISOS, situacao) ? AVISOS[situacao] : null;
  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-xl flex-col gap-8 p-6 pb-12">
      <Marca versao="vertical" className="chega mx-auto h-72 sm:h-80" />
      <div className="space-y-3 text-center">
        <h1 className="titulo text-5xl sm:text-6xl">Entre na LAN</h1>
        <p className="text-lg text-pretty text-secondary">Use a mesma conta da Steam com que você vai jogar. A senha é digitada no site da Steam e nunca passa por aqui.</p>
      </div>
      {aviso && <p role="status" className={`chega rounded-componente px-4 py-3 text-center text-lg font-bold text-(--color-base) ${aviso.cor}`}>{aviso.texto}</p>}
      {/* Link comum: o destino é um redirecionamento para fora do site. */}
      <a href="/api/lan/steam/entrar" className="botao-principal min-h-16 text-xl">Entrar com a Steam</a>
      <Link href="/lan/estatisticas" className="botao">Ver times e estatísticas</Link>
      <section className="space-y-4">
        <h2 className="titulo text-3xl">Já entraram <span className="text-laranja">{jogadores.length}</span></h2>
        {jogadores.length === 0 && <p className="text-secondary">Ninguém ainda. Seja o primeiro.</p>}
        <ul className="grid gap-2 sm:grid-cols-2">
          {jogadores.map((j) => (
            <li key={j.steamId} className="flex min-h-16 items-center gap-3 rounded-componente bg-surface px-3">
              <Avatar jogador={j} className="size-11" /><span className="truncate text-lg font-semibold">{j.nickname}</span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
