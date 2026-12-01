import type { TratadorDeEvento } from "@energyhub/mensageria";
import type { RegistrarAlerta } from "../../aplicacao/registrar-alerta.js";

export function criarConsumidorDeAlertas(
	registrarAlerta: RegistrarAlerta,
): TratadorDeEvento<"AlertaGerado"> {
	return async (evento, { logger }) => {
		const { alertaId, tipo, medidorId } = evento.payload;
		await registrarAlerta.executar(evento.payload);
		logger.info({ alertaId, tipo, medidorId }, "alerta registrado no histórico");
	};
}
