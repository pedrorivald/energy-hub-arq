import type { RegistroDeEventosProcessados } from "@energyhub/mensageria";
import type { Pool } from "pg";
import { nomeDeSchema } from "./nome-de-schema.js";

export class RegistroDeEventosProcessadosPostgres implements RegistroDeEventosProcessados {
	private readonly s: string;

	constructor(
		private readonly pool: Pool,
		schema: string,
	) {
		this.s = nomeDeSchema(schema);
	}

	async jaProcessado(eventId: string): Promise<boolean> {
		const { rowCount } = await this.pool.query(
			`SELECT 1 FROM ${this.s}.eventos_processados WHERE event_id = $1`,
			[eventId],
		);
		return (rowCount ?? 0) > 0;
	}

	async registrar(eventId: string): Promise<void> {
		await this.pool.query(
			`INSERT INTO ${this.s}.eventos_processados (event_id) VALUES ($1)
			 ON CONFLICT (event_id) DO NOTHING`,
			[eventId],
		);
	}
}
