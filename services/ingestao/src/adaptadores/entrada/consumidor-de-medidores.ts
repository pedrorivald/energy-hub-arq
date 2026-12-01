import type { TratadorDeEvento } from "@energyhub/mensageria";
import type { SincronizarMedidor } from "../../aplicacao/sincronizar-medidor.js";

export function criarConsumidorDeMedidores(
	sincronizarMedidor: SincronizarMedidor,
): TratadorDeEvento<"MedidorCadastrado"> {
	return async (evento) => {
		await sincronizarMedidor.executar(evento.payload);
	};
}
