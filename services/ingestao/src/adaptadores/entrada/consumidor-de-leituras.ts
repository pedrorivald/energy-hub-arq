import type { TratadorDeEvento } from "@energyhub/mensageria";
import type { RegistrarLeitura } from "../../aplicacao/registrar-leitura.js";

export function criarConsumidorDeLeituras(
	registrarLeitura: RegistrarLeitura,
): TratadorDeEvento<"LeituraColetada"> {
	return async (evento, { logger }) => {
		await registrarLeitura.executar(evento.eventId, evento.payload, logger);
	};
}
