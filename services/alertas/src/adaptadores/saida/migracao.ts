import type { Pool } from "pg";
import { nomeDeSchema } from "./nome-de-schema.js";

/** Cria as tabelas do schema de Alertas se ainda não existirem. */
export async function migrar(pool: Pool, schema: string): Promise<void> {
	const s = nomeDeSchema(schema);
	await pool.query(`
		CREATE SCHEMA IF NOT EXISTS ${s};

		CREATE TABLE IF NOT EXISTS ${s}.regras (
			regra_id      text PRIMARY KEY,
			medidor_id    text NOT NULL,
			imovel_id     text NOT NULL,
			tipo          text NOT NULL,
			limite        double precision NOT NULL,
			ativa         boolean NOT NULL,
			atualizada_em timestamptz NOT NULL DEFAULT now()
		);
		CREATE INDEX IF NOT EXISTS regras_ativas_por_medidor ON ${s}.regras (medidor_id) WHERE ativa;

		CREATE TABLE IF NOT EXISTS ${s}.estados (
			regra_id                       text PRIMARY KEY,
			em_violacao                    boolean NOT NULL,
			ultimo_alerta_em               timestamptz,
			dia                            text,
			acumulado_no_inicio_do_dia_kwh double precision
		);

		CREATE TABLE IF NOT EXISTS ${s}.alertas (
			alerta_id  text PRIMARY KEY,
			regra_id   text NOT NULL,
			medidor_id text NOT NULL,
			imovel_id  text NOT NULL,
			tipo       text NOT NULL,
			medido     double precision NOT NULL,
			limite     double precision NOT NULL,
			dia        text,
			gerado_em  timestamptz NOT NULL
		);
	`);
}
