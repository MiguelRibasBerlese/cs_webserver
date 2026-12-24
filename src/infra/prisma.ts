import { PrismaClient } from "@prisma/client";

const global = globalThis as unknown as { prisma?: PrismaClient };
export const prisma = global.prisma ?? new PrismaClient();
// O recarregamento do `next dev` recria módulos; sem isto cada um abriria conexões novas.
if (process.env.NODE_ENV !== "production") global.prisma = prisma;
