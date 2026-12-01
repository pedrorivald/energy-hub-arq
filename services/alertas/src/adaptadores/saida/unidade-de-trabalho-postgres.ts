import type { Pool } from "pg";
import type {
	ContextoTransacional,
	UnidadeDeTrabalho,
} from "../../aplicacao/portas/unidade-de-trabalho.js";
import { RepositorioDeAlertasPostgres } from "./repositorio-de-alertas-postgres.js";
import { RepositorioDeRegrasPostgres } from "./repositorio-de-regras-postgres.js";

export class UnidadeDeTrabalhoPostgres implements UnidadeDeTrabalho {
	constructor(private readonly pool: Pool) {}

	async executar<T>(trabalho: (ctx: ContextoTransacional) => Promise<T>): Promise<T> {
		const client = await this.pool.connect();
		try {
			await client.query("BEGIN");
			const resultado = await trabalho({
				regras: new RepositorioDeRegrasPostgres(client),
				alertas: new RepositorioDeAlertasPostgres(client),
			});
			await client.query("COMMIT");
			return resultado;
		} catch (erro) {
			await client.query("ROLLBACK");
			throw erro;
		} finally {
			client.release();
		}
	}
}
