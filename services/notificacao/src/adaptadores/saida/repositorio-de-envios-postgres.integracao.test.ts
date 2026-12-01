import { randomUUID } from "node:crypto";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { migrar } from "./migracao.js";
import { RepositorioDeEnviosPostgres } from "./repositorio-de-envios-postgres.js";

/**
 * Testes contra um PostgreSQL real, em schema temporário. Rodam apenas com
 * `DATABASE_URL_TESTE` definido: npm run infra:up && npm run test:integracao
 */
const url = process.env.DATABASE_URL_TESTE;

describe.skipIf(!url)("RepositorioDeEnviosPostgres", () => {
	const schema = `notificacao_teste_${randomUUID().slice(0, 8)}`;
	let pool: pg.Pool;
	let repositorio: RepositorioDeEnviosPostgres;

	const envio = (alertaId: string) => ({
		alertaId,
		destinatario: "morador@energyhub.local",
		assunto: "Alerta",
		enviadoEm: new Date("2026-11-29T17:03:12.000Z"),
	});

	beforeAll(async () => {
		pool = new pg.Pool({ connectionString: url });
		await migrar(pool, schema);
		await migrar(pool, schema); // idempotente
		repositorio = new RepositorioDeEnviosPostgres(pool, schema);
	});

	afterAll(async () => {
		await pool?.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
		await pool?.end();
	});

	it("informa se o alerta já foi enviado", async () => {
		expect(await repositorio.jaEnviado("a1")).toBe(false);

		await repositorio.registrar(envio("a1"));

		expect(await repositorio.jaEnviado("a1")).toBe(true);
		expect(await repositorio.jaEnviado("a2")).toBe(false);
	});

	it("registrar o mesmo alertaId de novo não duplica nem falha", async () => {
		await repositorio.registrar(envio("a3"));
		await repositorio.registrar(envio("a3"));
		await Promise.all([repositorio.registrar(envio("a4")), repositorio.registrar(envio("a4"))]);

		const { rows } = await pool.query(
			`SELECT count(*)::int AS n FROM ${schema}.envios WHERE alerta_id IN ('a3', 'a4')`,
		);
		expect(rows[0].n).toBe(2);
	});
});
