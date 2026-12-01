import type { PayloadDe } from "@energyhub/contratos";
import type { Logger } from "@energyhub/observabilidade";
import type { RepositorioDeMedidores } from "./portas/repositorio-de-medidores.js";
import type { RepositorioDoHistorico } from "./portas/repositorio-do-historico.js";

export class RegistrarLeitura {
	constructor(
		private readonly medidores: RepositorioDeMedidores,
		private readonly historico: RepositorioDoHistorico,
	) {}

	async executar(
		eventId: string,
		payload: PayloadDe<"LeituraColetada">,
		logger: Logger,
	): Promise<void> {
		const medidor = await this.medidores.medidor(payload.medidorId);
		if (!medidor?.ativo) {
			logger.warn({ medidorId: payload.medidorId }, "leitura descartada: medidor não cadastrado");
			return;
		}
		await this.historico.registrarLeitura(eventId, payload);
	}
}
