import type { Metadata } from "next";
import { listarJogadores } from "@/infra/lan/repositorio";
import { Avatar } from "../componentes";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Cadastro na LAN" };

const AVISOS: Record<string, { texto: string; cor: string }> = {
  ok: { texto: "Cadastro feito. Confira seu nome na lista.", cor: "border-victory text-victory" },
  recusado: { texto: "A Steam não confirmou o login. Tente de novo.", cor: "border-defeat text-defeat" },
  falha: { texto: "O cadastro não terminou. Tente de novo em um minuto.", cor: "border-defeat text-defeat" },
};

export default async function PaginaCadastro({ searchParams }: { searchParams: Promise<{ situacao?: string | string[] }> }) {
  const [{ situacao }, jogadores] = await Promise.all([searchParams, listarJogadores()]);
  const aviso = typeof situacao === "string" && Object.hasOwn(AVISOS, situacao) ? AVISOS[situacao] : null;
  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-xl flex-col justify-center gap-8 p-6">
      <div className="space-y-3">
        <h1 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">Entre na LAN</h1>
        <p className="text-lg text-secondary">Use a mesma conta da Steam com que você vai jogar. A senha é digitada no site da Steam e nunca passa por aqui.</p>
      </div>
      {aviso && <p role="status" className={`rounded-componente border px-4 py-3 ${aviso.cor}`}>{aviso.texto}</p>}
      {/* Link comum: o destino é um redirecionamento para fora do site. */}
      <a href="/api/lan/steam/entrar" className="botao-principal min-h-14 text-lg">Entrar com a Steam</a>
      <section className="space-y-3">
        <h2 className="font-display text-2xl font-semibold">Cadastrados <span className="font-mono text-lg text-secondary">{jogadores.length}</span></h2>
        {jogadores.length === 0 && <p className="text-secondary">Ninguém ainda. Seja o primeiro.</p>}
        <ul className="grid gap-2 sm:grid-cols-2">
          {jogadores.map((j) => (
            <li key={j.steamId} className="flex min-h-14 items-center gap-3 rounded-componente border border-border bg-surface px-3">
              <Avatar jogador={j} tamanho="size-9" /><span className="truncate font-medium">{j.nickname}</span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
