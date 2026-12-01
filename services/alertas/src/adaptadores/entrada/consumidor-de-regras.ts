import type { TratadorDeEvento } from "@energyhub/mensageria";
import type { SincronizarRegra } from "../../aplicacao/sincronizar-regra.js";

export function criarConsumidorDeRegras(
	sincronizarRegra: SincronizarRegra,
): TratadorDeEvento<"RegraAlertaDefinida"> {
	return async (evento, { logger }) => {
		const { payload } = evento;

		await sincronizarRegra.executar({
			id: payload.regraId,
			imovelId: payload.imovelId,
			medidorId: payload.medidorId,
			tipo: payload.tipo,
			limiteW: payload.tipo === "POTENCIA" ? payload.limiteW : null,
			limiteKwh: payload.tipo === "CONSUMO_DIARIO" ? payload.limiteKwh : null,
			ativa: payload.ativa,
		});

		logger.info(
			{
				regraId: payload.regraId,
				medidorId: payload.medidorId,
				tipo: payload.tipo,
				ativa: payload.ativa,
			},
			"Regra de alerta sincronizada",
		);
	};
}
