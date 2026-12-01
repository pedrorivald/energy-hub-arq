import type { Alerta } from "../../dominio/alerta.js";

export interface EventoOrigem {
	eventId: string;
	correlationId: string;
}

export interface PublicadorDeAlertas {
	publicar(alerta: Alerta, causadoPor: EventoOrigem): Promise<void>;
}
