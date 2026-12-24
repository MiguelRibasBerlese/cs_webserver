/** Endereço que o servidor de CS2 vai acessar. Em produção use URL_PUBLICA para não depender do Host recebido. */
export const urlBase = (req: Request): string => (process.env.URL_PUBLICA ?? new URL(req.url).origin).replace(/\/$/, "");
