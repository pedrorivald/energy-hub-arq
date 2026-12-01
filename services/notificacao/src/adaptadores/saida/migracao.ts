import type { Pool } from "pg";
import { nomeDeSchema } from "./nome-de-schema.js";

/** Cria as tabelas do schema da Notificação se ainda não existirem. */
export async function migrar(pool: Pool, schema: string): Promise<void> {
	const s = nomeDeSchema(schema);
	await pool.query(`
		CREATE SCHEMA IF NOT EXISTS ${s};

		CREATE TABLE IF NOT EXISTS ${s}.envios (
			alerta_id    text PRIMARY KEY,
			destinatario text NOT NULL,
			assunto      text NOT NULL,
			enviado_em   timestamptz NOT NULL
		);
	`);
}
