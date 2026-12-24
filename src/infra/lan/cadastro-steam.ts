import { urlBase } from "./url";

export const COOKIE_STEAM = "lan_steam";
export const urlDeRetorno = (req: Request, estado: string): string => `${urlBase(req)}/api/lan/steam/retorno?estado=${estado}`;
