import type { TratadorDeEvento } from "@energyhub/mensageria";
import type { SincronizarMedidor } from "../../aplicacao/sincronizar-medidor.js";

export function criarConsumidorDeMedidores(
	sincronizarMedidor: SincronizarMedidor,
): TratadorDeEvento<"MedidorCadastrado"> {
	return async (evento, { logger }) => {
		const { medidorId, ativo } = evento.payload;
		await sincronizarMedidor.executar(evento.payload);
		logger.info({ medidorId, ativo }, "medidor sincronizado");
	};
}
