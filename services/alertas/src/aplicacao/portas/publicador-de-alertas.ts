import type { Alerta } from "../../dominio/alerta.js";

/** Porta de saída: publica `AlertaGerado` no fluxo da leitura que o causou (`correlationId`). */
export interface PublicadorDeAlertas {
	publicar(alerta: Alerta, correlationId: string): Promise<void>;
}
