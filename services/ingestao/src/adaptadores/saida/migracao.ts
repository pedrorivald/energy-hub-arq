import type { Pool } from "pg";
import { nomeDeSchema } from "./nome-de-schema.js";

export async function migrar(pool: Pool, schema: string): Promise<void> {
	const s = nomeDeSchema(schema);
	await pool.query(`
		CREATE SCHEMA IF NOT EXISTS ${s};

		CREATE TABLE IF NOT EXISTS ${s}.medidores (
			medidor_id text PRIMARY KEY,
			imovel_id  text NOT NULL,
			ativo      boolean NOT NULL
		);

		CREATE TABLE IF NOT EXISTS ${s}.leituras (
			event_id               uuid PRIMARY KEY,
			medidor_id             text NOT NULL,
			potencia_w             double precision NOT NULL,
			energia_kwh_acumulada  double precision NOT NULL,
			medido_em              timestamptz NOT NULL
		);
		CREATE INDEX IF NOT EXISTS leituras_por_medidor_data
			ON ${s}.leituras (medidor_id, medido_em);

		CREATE TABLE IF NOT EXISTS ${s}.alertas (
			alerta_id   text PRIMARY KEY,
			imovel_id   text NOT NULL,
			medidor_id  text NOT NULL,
			gerado_em   timestamptz NOT NULL,
			payload     jsonb NOT NULL
		);
		CREATE INDEX IF NOT EXISTS alertas_por_imovel_data
			ON ${s}.alertas (imovel_id, gerado_em);
		CREATE INDEX IF NOT EXISTS alertas_por_medidor_data
			ON ${s}.alertas (medidor_id, gerado_em);

		CREATE TABLE IF NOT EXISTS ${s}.eventos_processados (
			event_id text PRIMARY KEY,
			processado_em timestamptz NOT NULL DEFAULT now()
		);
	`);
}
