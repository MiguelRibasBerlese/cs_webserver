import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "lan_sessao";
const DURACAO_S = 60 * 60 * 24;

function variavel(nome: string, minimo: number): string {
  const valor = process.env[nome];
  if (!valor || valor.length < minimo) throw new Error(`Defina ${nome} com pelo menos ${minimo} caracteres.`);
  return valor;
}

const assinar = (texto: string) => createHmac("sha256", variavel("SEGREDO_LAN", 32)).update(texto).digest("hex");

function iguais(a: string, b: string): boolean {
  const resumo = (t: string) => createHash("sha256").update(t).digest();
  return timingSafeEqual(resumo(a), resumo(b));
}

/**
 * Um token por partida: o MatchZy 0.8.15 imprime o cabeçalho no console, então
 * se vazar em um print ele só vale para aquela partida.
 */
export const tokenDaPartida = (id: number): string => assinar(`matchzy:${id}`);
export const tokenConfere = (id: number, recebido: string | null): boolean =>
  recebido !== null && iguais(recebido, tokenDaPartida(id));

/** Vai no endereço, porque o CS2 não envia cabeçalho. É outro token: com ele só se mexe em quem está pronto e na pausa. */
export const tokenDoRegistro = (): string => assinar("registro").slice(0, 32);
export const tokenDoRegistroConfere = (recebido: string): boolean => iguais(recebido, tokenDoRegistro());

export const senhaConfere = (senha: string): boolean => iguais(senha, variavel("SENHA_ORGANIZADOR", 12));

export async function abrirSessao(): Promise<void> {
  const expira = String(Math.floor(Date.now() / 1000) + DURACAO_S);
  (await cookies()).set(COOKIE, `${expira}.${assinar(`sessao:${expira}`)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: DURACAO_S,
  });
}

export async function ehOrganizador(): Promise<boolean> {
  const [expira, assinatura] = ((await cookies()).get(COOKIE)?.value ?? "").split(".");
  if (!expira || !assinatura || !iguais(assinatura, assinar(`sessao:${expira}`))) return false;
  return Number(expira) > Date.now() / 1000;
}
