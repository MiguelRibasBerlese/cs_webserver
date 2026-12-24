import Link from "next/link";

// Placeholder. A landing page real é a Etapa 8 (Seção 4 do prompt).
export default function Inicio() {
  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-xl flex-col justify-center gap-6 p-6">
      <h1 className="font-display text-5xl font-semibold tracking-tight">LAN de CS2</h1>
      <nav className="flex flex-wrap gap-3">
        <Link href="/lan/cadastro" className="botao-principal">Entrar na LAN</Link>
        <Link href="/lan/telao" className="botao">Telão</Link>
        <Link href="/lan" className="botao">Painel do organizador</Link>
      </nav>
    </main>
  );
}
