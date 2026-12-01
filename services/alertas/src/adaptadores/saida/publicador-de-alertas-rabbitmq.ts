import { criarEvento, type PayloadDe } from "@energyhub/contratos";
import type { Broker } from "@energyhub/mensageria";
import type { Logger } from "@energyhub/observabilidade";
import type { PublicadorDeAlertas } from "../../aplicacao/portas/publicador-de-alertas.js";
import type { Alerta } from "../../dominio/alerta.js";

/** Implementa a porta PublicadorDeAlertas: monta o `AlertaGerado` e publica no broker. */
export class PublicadorDeAlertasRabbitMQ implements PublicadorDeAlertas {
	constructor(
		private readonly broker: Pick<Broker, "publicar">,
		private readonly logger: Logger,
	) {}

	async publicar(alerta: Alerta, correlationId: string): Promise<void> {
		const evento = criarEvento("AlertaGerado", payloadDe(alerta), { correlationId });
		await this.broker.publicar(evento);
		this.logger.info(
			{
				eventId: evento.eventId,
				correlationId,
				alertaId: alerta.alertaId,
				tipo: alerta.tipo,
				medidorId: alerta.medidorId,
				medido: alerta.medido,
				limite: alerta.limite,
			},
			"alerta publicado",
		);
	}
}

/** O payload depende do tipo: W em POTENCIA; dia e kWh em CONSUMO_DIARIO. */
function payloadDe(alerta: Alerta): PayloadDe<"AlertaGerado"> {
	const base = {
		alertaId: alerta.alertaId,
		regraId: alerta.regraId,
		medidorId: alerta.medidorId,
		imovelId: alerta.imovelId,
		geradoEm: alerta.geradoEm.toISOString(),
	};
	if (alerta.tipo === "POTENCIA") {
		return { ...base, tipo: "POTENCIA", potenciaW: alerta.medido, limiteW: alerta.limite };
	}
	// Sem `dia`, o criarEvento recusa o payload (ErroDeContrato), em vez de publicar um alerta inválido.
	return {
		...base,
		tipo: "CONSUMO_DIARIO",
		dia: alerta.dia ?? "",
		consumoKwh: alerta.medido,
		limiteKwh: alerta.limite,
	};
}
