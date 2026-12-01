import type { Pool } from "pg";

export async function executarMigracoes(pool: Pool): Promise<void> {
	await pool.query(`
		CREATE SCHEMA IF NOT EXISTS alertas;

		CREATE TABLE IF NOT EXISTS alertas.regras (
			id TEXT PRIMARY KEY,
			imovel_id TEXT NOT NULL,
			medidor_id TEXT NOT NULL,
			tipo TEXT NOT NULL,
			limite_w DOUBLE PRECISION,
			limite_kwh DOUBLE PRECISION,
			ativa BOOLEAN NOT NULL DEFAULT TRUE,
			atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
		);

		CREATE INDEX IF NOT EXISTS idx_regras_medidor_ativas
			ON alertas.regras (medidor_id)
			WHERE ativa = TRUE;

		CREATE TABLE IF NOT EXISTS alertas.estados_regras (
			regra_id TEXT PRIMARY KEY REFERENCES alertas.regras (id),
			em_violacao BOOLEAN NOT NULL DEFAULT FALSE,
			ultimo_alerta_em TIMESTAMPTZ,
			dia TEXT,
			energia_inicial_dia_kwh DOUBLE PRECISION,
			alertado_no_dia BOOLEAN NOT NULL DEFAULT FALSE,
			atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
		);

		CREATE TABLE IF NOT EXISTS alertas.alertas (
			id TEXT PRIMARY KEY,
			regra_id TEXT NOT NULL,
			imovel_id TEXT NOT NULL,
			medidor_id TEXT NOT NULL,
			tipo TEXT NOT NULL,
			potencia_w DOUBLE PRECISION,
			limite_w DOUBLE PRECISION,
			dia TEXT,
			consumo_kwh DOUBLE PRECISION,
			limite_kwh DOUBLE PRECISION,
			ocorrido_em TIMESTAMPTZ NOT NULL,
			criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
		);
	`);
}
