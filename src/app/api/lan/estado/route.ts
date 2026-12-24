import { obterEstado } from "@/aplicacao/lan/estado";
import { responder } from "@/infra/lan/http";

export const dynamic = "force-dynamic";
export const GET = () => responder(async () => Response.json(await obterEstado(), { headers: { "Cache-Control": "no-store" } }));
