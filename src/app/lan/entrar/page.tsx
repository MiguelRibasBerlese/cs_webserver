"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Marca } from "../componentes";

export default function Entrar() {
  const roteador = useRouter();
  const [mensagem, setMensagem] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setEnviando(true);
    setMensagem("");
    try {
      const senha = new FormData(evento.currentTarget).get("senha");
      const r = await fetch("/api/lan/sessao", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ senha }) });
      if (r.ok) return roteador.replace("/lan");
      setMensagem(((await r.json()) as { erro: string }).erro);
    } catch {
      setMensagem("Sem conexão com o site.");
    }
    setEnviando(false);
  }

  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-sm flex-col justify-center p-6">
      <Marca versao="horizontal" className="mb-10 h-24 self-start" />
      <h1 className="titulo text-5xl">Painel da LAN</h1>
      <form onSubmit={enviar} className="mt-8 space-y-4">
        <label className="block text-secondary">Senha do organizador
          <input name="senha" type="password" required autoComplete="current-password" className="campo mt-2 w-full" />
        </label>
        <button disabled={enviando} className="botao-principal w-full">{enviando ? "Entrando" : "Entrar"}</button>
        <p role="alert" className="min-h-6 text-defeat">{mensagem}</p>
      </form>
    </main>
  );
}
