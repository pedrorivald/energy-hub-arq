import type { Pool } from "pg";
import type {
	Medidor,
	RepositorioDeMedidores,
} from "../../aplicacao/portas/repositorio-de-medidores.js";
import { nomeDeSchema } from "./nome-de-schema.js";

export class RepositorioDeMedidoresPostgres implements RepositorioDeMedidores {
	private readonly s: string;

	constructor(
		private readonly pool: Pool,
		schema: string,
	) {
		this.s = nomeDeSchema(schema);
	}

	async medidor(medidorId: string): Promise<Medidor | null> {
		const { rows } = await this.pool.query<Medidor>(
			`SELECT medidor_id AS "medidorId", imovel_id AS "imovelId", ativo
			 FROM ${this.s}.medidores WHERE medidor_id = $1`,
			[medidorId],
		);
		return rows[0] ?? null;
	}

	async salvarMedidor(medidor: Medidor): Promise<void> {
		await this.pool.query(
			`INSERT INTO ${this.s}.medidores (medidor_id, imovel_id, ativo)
			 VALUES ($1, $2, $3)
			 ON CONFLICT (medidor_id) DO UPDATE
			 SET imovel_id = EXCLUDED.imovel_id, ativo = EXCLUDED.ativo`,
			[medidor.medidorId, medidor.imovelId, medidor.ativo],
		);
	}
}
