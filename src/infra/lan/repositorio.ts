import { Prisma, type PartidaLan } from "@prisma/client";
import { esquemaEscolha, esquemaEstatisticas, esquemaRounds, esquemaSala, esquemaTier, esquemaVeto } from "../../aplicacao/lan/esquemas";
import type { PartidaCompleta } from "../../aplicacao/lan/visao";
import type { Forca } from "../../dominio/lan/forca";
import type { Escolha, JogadorLan, ModoEscolha, Veto } from "../../dominio/lan/tipos";
import { prisma } from "../prisma";

export class ErroDeConflito extends Error {}

const ATIVAS: PartidaLan["status"][] = ["ESCOLHA", "VETO", "PRONTA", "AO_VIVO"];
const json = (valor: unknown) => valor as Prisma.InputJsonValue;
const jsonOuNulo = (valor: unknown) => (valor === null ? Prisma.DbNull : json(valor));

function montar(linha: PartidaLan): PartidaCompleta {
  return {
    id: linha.id, modo: linha.modo, mapa: linha.mapa, status: linha.status,
    placarA: linha.placarA, placarB: linha.placarB,
    escolha: esquemaEscolha.parse(linha.escolha),
    veto: linha.veto === null ? null : esquemaVeto.parse(linha.veto),
    estatisticas: esquemaEstatisticas.parse(linha.estatisticas),
    rounds: esquemaRounds.parse(linha.rounds),
    sala: esquemaSala.parse(linha.sala),
  };
}

export const listarJogadores = (): Promise<JogadorLan[]> =>
  prisma.jogador.findMany({ select: { steamId: true, nickname: true, avatarUrl: true }, orderBy: { nickname: "asc" } });

export async function salvarJogador(j: JogadorLan): Promise<void> {
  const dados = { nickname: j.nickname, avatarUrl: j.avatarUrl };
  await prisma.jogador.upsert({ where: { steamId: j.steamId }, create: { steamId: j.steamId, ...dados }, update: dados });
}

/** Quem já existe mantém o apelido, porque o organizador pode ter ajustado. */
export async function registrarPelaSteam(j: JogadorLan): Promise<void> {
  await prisma.jogador.upsert({ where: { steamId: j.steamId }, create: j, update: j.avatarUrl ? { avatarUrl: j.avatarUrl } : {} });
}

/** Só apaga quem não tem histórico na plataforma principal. Devolve se apagou. */
export async function removerJogador(steamId: string): Promise<boolean> {
  return (await prisma.jogador.deleteMany({ where: { steamId, desempenhos: { none: {} } } })).count > 0;
}

/** Level, tier e HLTV são opinião do grupo: nunca saem em rota pública. */
export async function listarForcas(): Promise<(Forca & { steamId: string; nickname: string })[]> {
  const linhas = await prisma.jogador.findMany({ select: { steamId: true, nickname: true, nivelLan: true, tierLan: true, hltvLan: true }, orderBy: { nickname: "asc" } });
  return linhas.map((l) => ({ steamId: l.steamId, nickname: l.nickname, nivel: l.nivelLan, tier: esquemaTier.nullable().parse(l.tierLan), hltv: l.hltvLan }));
}

export async function salvarForcas(forcas: (Forca & { steamId: string })[]): Promise<number> {
  const resultados = await prisma.$transaction(forcas.map((f) =>
    prisma.jogador.updateMany({ where: { steamId: f.steamId }, data: { nivelLan: f.nivel, tierLan: f.tier, hltvLan: f.hltv } })));
  return resultados.reduce((soma, r) => soma + r.count, 0);
}

/** Canceladas, da mais nova para a mais antiga, com a data em que foram criadas. */
export async function listarCanceladas(): Promise<(PartidaCompleta & { criadaEm: Date })[]> {
  const linhas = await prisma.partidaLan.findMany({ where: { status: "CANCELADA" }, orderBy: { id: "desc" } });
  return linhas.map((l) => ({ ...montar(l), criadaEm: l.criadaEm }));
}

/** Inclui a cancelada: cancelar e criar de novo é o jeito de pedir outra divisão. */
export async function ultimaEscolha(): Promise<Escolha | null> {
  const linha = await prisma.partidaLan.findFirst({ orderBy: { id: "desc" }, select: { escolha: true } });
  return linha && esquemaEscolha.parse(linha.escolha);
}

export async function buscarPartida(id: number): Promise<PartidaCompleta | null> {
  const linha = await prisma.partidaLan.findUnique({ where: { id } });
  return linha && montar(linha);
}

export async function partidaMaisRecente(): Promise<PartidaCompleta | null> {
  const linha = await prisma.partidaLan.findFirst({ where: { status: { not: "CANCELADA" } }, orderBy: { id: "desc" } });
  return linha && montar(linha);
}

export async function listarEncerradas(): Promise<PartidaCompleta[]> {
  return (await prisma.partidaLan.findMany({ where: { status: "ENCERRADA" }, orderBy: { id: "asc" } })).map(montar);
}

export async function criarPartida(dados: { modo: ModoEscolha; mapa: string; escolha: Escolha; veto: Veto | null; status: "ESCOLHA" | "VETO" | "PRONTA" }): Promise<void> {
  await prisma.$transaction(async (tx) => {
    // Trava global: dois cliques simultâneos não podem abrir duas partidas.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(7301)`;
    if (await tx.partidaLan.count({ where: { status: { in: ATIVAS } } })) {
      throw new ErroDeConflito("Já existe uma partida em andamento. Encerre ou cancele antes.");
    }
    await tx.partidaLan.create({ data: { ...dados, escolha: json(dados.escolha), veto: jsonOuNulo(dados.veto) } });
  });
}

/** Lê, transforma e grava com a linha travada, porque o MatchZy envia eventos em paralelo. */
export async function alterarPartida(id: number, transformar: (p: PartidaCompleta) => PartidaCompleta): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "PartidaLan" WHERE id = ${id} FOR UPDATE`;
    const linha = await tx.partidaLan.findUnique({ where: { id } });
    if (!linha) return false;
    const nova = transformar(montar(linha));
    await tx.partidaLan.update({
      where: { id },
      data: {
        status: nova.status, mapa: nova.mapa, veto: jsonOuNulo(nova.veto), placarA: nova.placarA, placarB: nova.placarB,
        escolha: json(nova.escolha), estatisticas: json(nova.estatisticas), rounds: json(nova.rounds), sala: json(nova.sala),
        encerradaEm: nova.status === "ENCERRADA" ? (linha.encerradaEm ?? new Date()) : null,
      },
    });
    return true;
  });
}
