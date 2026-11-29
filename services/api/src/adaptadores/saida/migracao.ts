import type { Pool } from "pg";
import { nomeDeSchema } from "./nome-de-schema.js";

/**
 * Cria as tabelas do schema da API se ainda não existirem. Roda na subida do serviço; cada
 * serviço é dono das tabelas do próprio schema (infra/postgres/init.sql).
 */
export async function migrar(pool: Pool, schema: string): Promise<void> {
	const s = nomeDeSchema(schema);
	await pool.query(`
		CREATE SCHEMA IF NOT EXISTS ${s};

		CREATE TABLE IF NOT EXISTS ${s}.imoveis (
			imovel_id  text PRIMARY KEY,
			nome       text NOT NULL,
			endereco   text NOT NULL,
			criado_em  timestamptz NOT NULL DEFAULT now()
		);

		CREATE TABLE IF NOT EXISTS ${s}.medidores (
			medidor_id text PRIMARY KEY,
			imovel_id  text NOT NULL REFERENCES ${s}.imoveis (imovel_id),
			nome       text NOT NULL,
			essencial  boolean NOT NULL,
			ativo      boolean NOT NULL,
			criado_em  timestamptz NOT NULL DEFAULT now()
		);
		CREATE INDEX IF NOT EXISTS medidores_por_imovel ON ${s}.medidores (imovel_id);

		CREATE TABLE IF NOT EXISTS ${s}.regras (
			regra_id   text PRIMARY KEY,
			medidor_id text NOT NULL REFERENCES ${s}.medidores (medidor_id),
			tipo       text NOT NULL CHECK (tipo IN ('POTENCIA', 'CONSUMO_DIARIO')),
			-- W para POTENCIA, kWh para CONSUMO_DIARIO
			limite     double precision NOT NULL CHECK (limite > 0),
			ativa      boolean NOT NULL,
			criado_em  timestamptz NOT NULL DEFAULT now()
		);
		CREATE INDEX IF NOT EXISTS regras_por_medidor ON ${s}.regras (medidor_id);
	`);
}
