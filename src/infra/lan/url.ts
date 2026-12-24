/** Endereço que o servidor de CS2 vai acessar: o de produção, porque os de preview podem pedir login. */
export function urlBase(req: Request): string {
  const producao = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const base = process.env.URL_PUBLICA || (producao ? `https://${producao}` : new URL(req.url).origin);
  return base.replace(/\/$/, "");
}
