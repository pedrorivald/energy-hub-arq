import type { PayloadDe } from "@energyhub/contratos";
import type { Pool } from "pg";
import type { RepositorioDoHistorico } from "../../aplicacao/portas/repositorio-do-historico.js";
import { nomeDeSchema } from "./nome-de-schema.js";

export class RepositorioDoHistoricoPostgres implements RepositorioDoHistorico {
	private readonly s: string;

	constructor(
		private readonly pool: Pool,
		schema: string,
	) {
		this.s = nomeDeSchema(schema);
	}

	async registrarLeitura(eventId: string, leitura: PayloadDe<"LeituraColetada">): Promise<void> {
		await this.pool.query(
			`INSERT INTO ${this.s}.leituras
			 (event_id, medidor_id, potencia_w, energia_kwh_acumulada, medido_em)
			 VALUES ($1, $2, $3, $4, $5)
			 ON CONFLICT (event_id) DO NOTHING`,
			[
				eventId,
				leitura.medidorId,
				leitura.potenciaW,
				leitura.energiaKwhAcumulada,
				leitura.medidoEm,
			],
		);
	}

	async registrarAlerta(alerta: PayloadDe<"AlertaGerado">): Promise<void> {
		await this.pool.query(
			`INSERT INTO ${this.s}.alertas
			 (alerta_id, imovel_id, medidor_id, gerado_em, payload)
			 VALUES ($1, $2, $3, $4, $5)
			 ON CONFLICT (alerta_id) DO NOTHING`,
			[alerta.alertaId, alerta.imovelId, alerta.medidorId, alerta.geradoEm, JSON.stringify(alerta)],
		);
	}
}
