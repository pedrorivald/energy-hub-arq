import type { TratadorDeEvento } from "@energyhub/mensageria";
import type { AvaliarLeitura } from "../../aplicacao/avaliar-leitura.js";
import { Leitura } from "../../dominio/leitura.js";

export function criarConsumidorDeLeituras(
	avaliarLeitura: AvaliarLeitura,
): TratadorDeEvento<"LeituraColetada"> {
	return async (evento, { logger }) => {
		const leitura = new Leitura({
			medidorId: evento.payload.medidorId,
			potenciaW: evento.payload.potenciaW,
			energiaAcumuladaKwh: evento.payload.energiaKwhAcumulada,
			ocorridoEm: evento.payload.medidoEm,
		});

		const alertas = await avaliarLeitura.executar(leitura, evento.correlationId, {
			eventId: evento.eventId,
			correlationId: evento.correlationId,
		});

		if (alertas.length > 0) {
			logger.info(
				{
					medidorId: leitura.medidorId,
					quantidadeAlertas: alertas.length,
					alertasIds: alertas.map((a) => a.id),
				},
				"Alertas gerados para a leitura avaliada",
			);
		}
	};
}
