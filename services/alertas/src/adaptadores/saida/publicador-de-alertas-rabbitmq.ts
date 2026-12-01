import { criarEvento } from "@energyhub/contratos";
import type { Broker } from "@energyhub/mensageria";
import type {
	EventoOrigem,
	PublicadorDeAlertas,
} from "../../aplicacao/portas/publicador-de-alertas.js";
import type { Alerta } from "../../dominio/alerta.js";

export class PublicadorDeAlertasRabbitMQ implements PublicadorDeAlertas {
	constructor(private readonly broker: Pick<Broker, "publicar">) {}

	async publicar(alerta: Alerta, causadoPor: EventoOrigem): Promise<void> {
		const base = {
			alertaId: alerta.id,
			regraId: alerta.regraId,
			medidorId: alerta.medidorId,
			imovelId: alerta.imovelId,
			geradoEm: alerta.ocorridoEm.toISOString(),
		};

		const evento =
			alerta.tipo === "POTENCIA"
				? criarEvento(
						"AlertaGerado",
						{
							...base,
							tipo: "POTENCIA",
							potenciaW: alerta.potenciaW ?? 0,
							limiteW: alerta.limiteW ?? 0,
						},
						{ causadoPor },
					)
				: criarEvento(
						"AlertaGerado",
						{
							...base,
							tipo: "CONSUMO_DIARIO",
							dia: alerta.dia ?? "",
							consumoKwh: alerta.consumoKwh ?? 0,
							limiteKwh: alerta.limiteKwh ?? 0,
						},
						{ causadoPor },
					);

		await this.broker.publicar(evento);
	}
}
