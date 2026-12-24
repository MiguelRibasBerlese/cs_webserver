-- CreateEnum
CREATE TYPE "StatusPartidaLan" AS ENUM ('ESCOLHA', 'PRONTA', 'AO_VIVO', 'ENCERRADA', 'CANCELADA');

-- CreateEnum
CREATE TYPE "ModoEscolha" AS ENUM ('CAPITAES', 'SORTEIO', 'EQUILIBRIO');

-- CreateTable
CREATE TABLE "PartidaLan" (
    "id" SERIAL NOT NULL,
    "status" "StatusPartidaLan" NOT NULL DEFAULT 'ESCOLHA',
    "modo" "ModoEscolha" NOT NULL,
    "mapa" TEXT NOT NULL,
    "escolha" JSONB NOT NULL,
    "placarA" INTEGER NOT NULL DEFAULT 0,
    "placarB" INTEGER NOT NULL DEFAULT 0,
    "estatisticas" JSONB NOT NULL DEFAULT '[]',
    "rounds" JSONB NOT NULL DEFAULT '[]',
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "encerradaEm" TIMESTAMP(3),

    CONSTRAINT "PartidaLan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PartidaLan_status_idx" ON "PartidaLan"("status");


-- Evita colidir com os ids que o MatchZy já criou sozinho no banco do servidor de CS2.
ALTER SEQUENCE "PartidaLan_id_seq" RESTART WITH 1000;
