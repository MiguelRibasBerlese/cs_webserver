-- AlterEnum
ALTER TYPE "StatusPartidaLan" ADD VALUE 'VETO' AFTER 'ESCOLHA';

-- AlterTable
ALTER TABLE "PartidaLan" ADD COLUMN "veto" JSONB;
