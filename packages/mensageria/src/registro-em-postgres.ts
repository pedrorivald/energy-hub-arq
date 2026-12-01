import type { RegistroDeEventosProcessados } from "./idempotencia.js";

/**
 * O mínimo do driver que o registro usa. Um `pg.Pool` serve; a tipagem é estrutural para o
 * pacote não depender do `pg`.
 */
export interface ExecutorDeSql {
	query(texto: string, valores?: unknown[]): Promise<{ rowCount: number | null }>;
}

const NOME_DE_SCHEMA = /^[a-z_][a-z0-9_]*$/;

/**
 * Registro de eventos processados persistente (RN04): tabela `eventos_processados` no schema do
 * serviço. Ao contrário do RegistroEmMemoria, sobrevive a reinícios. Use `criar`, que também cria
 * a tabela se ela ainda não existir.
 */
export class RegistroEmPostgres implements RegistroDeEventosProcessados {
	private constructor(
		private readonly banco: ExecutorDeSql,
		private readonly tabela: string,
	) {}

	static async criar(banco: ExecutorDeSql, schema: string): Promise<RegistroEmPostgres> {
		if (!NOME_DE_SCHEMA.test(schema)) throw new Error(`Nome de schema inválido: ${schema}`);
		const tabela = `${schema}.eventos_processados`;
		await banco.query(`
			CREATE SCHEMA IF NOT EXISTS ${schema};

			CREATE TABLE IF NOT EXISTS ${tabela} (
				event_id      text PRIMARY KEY,
				processado_em timestamptz NOT NULL DEFAULT now()
			);
		`);
		return new RegistroEmPostgres(banco, tabela);
	}

	async jaProcessado(eventId: string): Promise<boolean> {
		const { rowCount } = await this.banco.query(
			`SELECT 1 FROM ${this.tabela} WHERE event_id = $1`,
			[eventId],
		);
		return (rowCount ?? 0) > 0;
	}

	async registrar(eventId: string): Promise<void> {
		await this.banco.query(
			`INSERT INTO ${this.tabela} (event_id) VALUES ($1) ON CONFLICT (event_id) DO NOTHING`,
			[eventId],
		);
	}
}
