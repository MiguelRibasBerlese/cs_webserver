-- CreateEnum
CREATE TYPE "Papel" AS ENUM ('ADMIN', 'MEMBRO');

-- CreateEnum
CREATE TYPE "Origem" AS ENUM ('GAMERSCLUB', 'DEMO', 'MANUAL');

-- CreateTable
CREATE TABLE "Jogador" (
    "id" TEXT NOT NULL,
    "steamId" TEXT NOT NULL,
    "gcPlayerId" TEXT,
    "nickname" TEXT NOT NULL,
    "avatarUrl" TEXT,
    "nivelGc" INTEGER,
    "ratingGc" INTEGER,
    "papel" "Papel" NOT NULL DEFAULT 'MEMBRO',
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Jogador_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Partida" (
    "id" TEXT NOT NULL,
    "idExterno" TEXT NOT NULL,
    "origem" "Origem" NOT NULL,
    "mapa" TEXT NOT NULL,
    "dataHora" TIMESTAMP(3) NOT NULL,
    "duracaoMin" INTEGER NOT NULL,
    "placarA" INTEGER NOT NULL,
    "placarB" INTEGER NOT NULL,
    "ehCampeonato" BOOLEAN NOT NULL DEFAULT false,
    "temporadaId" TEXT NOT NULL,
    "sessaoId" TEXT,
    "importadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Partida_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Desempenho" (
    "id" TEXT NOT NULL,
    "partidaId" TEXT NOT NULL,
    "jogadorId" TEXT NOT NULL,
    "time" TEXT NOT NULL,
    "kills" INTEGER NOT NULL,
    "assists" INTEGER NOT NULL,
    "deaths" INTEGER NOT NULL,
    "adr" DECIMAL(6,2) NOT NULL,
    "kast" DECIMAL(5,2) NOT NULL,
    "headshotPct" DECIMAL(5,2) NOT NULL,
    "entryKills" INTEGER NOT NULL DEFAULT 0,
    "clutches" INTEGER NOT NULL DEFAULT 0,
    "pontos" DECIMAL(8,2) NOT NULL,
    "ehMvp" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Desempenho_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Round" (
    "id" TEXT NOT NULL,
    "partidaId" TEXT NOT NULL,
    "numero" INTEGER NOT NULL,
    "vencedor" TEXT NOT NULL,

    CONSTRAINT "Round_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Temporada" (
    "id" TEXT NOT NULL,
    "ano" INTEGER NOT NULL,
    "mes" INTEGER NOT NULL,
    "iniciadaEm" TIMESTAMP(3) NOT NULL,
    "encerradaEm" TIMESTAMP(3),
    "configId" TEXT NOT NULL,

    CONSTRAINT "Temporada_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Jogador_steamId_key" ON "Jogador"("steamId");

-- CreateIndex
CREATE UNIQUE INDEX "Jogador_gcPlayerId_key" ON "Jogador"("gcPlayerId");

-- CreateIndex
CREATE INDEX "Jogador_steamId_idx" ON "Jogador"("steamId");

-- CreateIndex
CREATE UNIQUE INDEX "Partida_idExterno_key" ON "Partida"("idExterno");

-- CreateIndex
CREATE INDEX "Partida_temporadaId_dataHora_idx" ON "Partida"("temporadaId", "dataHora");

-- CreateIndex
CREATE INDEX "Partida_idExterno_idx" ON "Partida"("idExterno");

-- CreateIndex
CREATE INDEX "Desempenho_jogadorId_idx" ON "Desempenho"("jogadorId");

-- CreateIndex
CREATE UNIQUE INDEX "Desempenho_partidaId_jogadorId_key" ON "Desempenho"("partidaId", "jogadorId");

-- CreateIndex
CREATE UNIQUE INDEX "Round_partidaId_numero_key" ON "Round"("partidaId", "numero");

-- CreateIndex
CREATE UNIQUE INDEX "Temporada_ano_mes_key" ON "Temporada"("ano", "mes");

-- AddForeignKey
ALTER TABLE "Desempenho" ADD CONSTRAINT "Desempenho_partidaId_fkey" FOREIGN KEY ("partidaId") REFERENCES "Partida"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Desempenho" ADD CONSTRAINT "Desempenho_jogadorId_fkey" FOREIGN KEY ("jogadorId") REFERENCES "Jogador"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Round" ADD CONSTRAINT "Round_partidaId_fkey" FOREIGN KEY ("partidaId") REFERENCES "Partida"("id") ON DELETE CASCADE ON UPDATE CASCADE;
