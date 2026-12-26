/** Identifica a publicação no ar. O telão fica aberto por horas e usa isto para se atualizar sozinho. */
export const dynamic = "force-static";
export const GET = () => Response.json({ versao: process.env.VERCEL_GIT_COMMIT_SHA ?? "local" });
