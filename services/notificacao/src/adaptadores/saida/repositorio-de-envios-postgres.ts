import type { Pool } from "pg";
import type { Envio, RepositorioDeEnvios } from "../../aplicacao/portas/repositorio-de-envios.js";
import { nomeDeSchema } from "./nome-de-schema.js";

/** Implementa a porta RepositorioDeEnvios sobre o schema da Notificação no PostgreSQL. */
export class RepositorioDeEnviosPostgres implements RepositorioDeEnvios {
	private readonly s: string;

	constructor(
		private readonly pool: Pool,
		schema: string,
	) {
		this.s = nomeDeSchema(schema);
	}

	async jaEnviado(alertaId: string): Promise<boolean> {
		const { rowCount } = await this.pool.query(
			`SELECT 1 FROM ${this.s}.envios WHERE alerta_id = $1`,
			[alertaId],
		);
		return (rowCount ?? 0) > 0;
	}

	async registrar(envio: Envio): Promise<void> {
		// A chave primária garante um único registro por alerta, mesmo com mensagens duplicadas.
		await this.pool.query(
			`INSERT INTO ${this.s}.envios (alerta_id, destinatario, assunto, enviado_em)
			 VALUES ($1, $2, $3, $4)
			 ON CONFLICT (alerta_id) DO NOTHING`,
			[envio.alertaId, envio.destinatario, envio.assunto, envio.enviadoEm],
		);
	}
}
