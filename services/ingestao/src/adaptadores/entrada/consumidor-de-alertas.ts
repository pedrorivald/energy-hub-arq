import type { TratadorDeEvento } from "@energyhub/mensageria";
import type { RegistrarAlerta } from "../../aplicacao/registrar-alerta.js";

export function criarConsumidorDeAlertas(
	registrarAlerta: RegistrarAlerta,
): TratadorDeEvento<"AlertaGerado"> {
	return async (evento) => {
		await registrarAlerta.executar(evento.payload);
	};
}
