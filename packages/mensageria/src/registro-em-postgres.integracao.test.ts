import { randomUUID } from "node:crypto";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { RegistroEmPostgres } from "./registro-em-postgres.js";

/**
 * Testes contra um PostgreSQL real, em schema temporário. Rodam apenas com
 * `DATABASE_URL_TESTE` definido: npm run infra:up && npm run test:integracao
 */
const url = process.env.DATABASE_URL_TESTE;

describe.skipIf(!url)("RegistroEmPostgres", () => {
	const schema = `mensageria_teste_${randomUUID().slice(0, 8)}`;
	let pool: pg.Pool;

	beforeAll(() => {
		pool = new pg.Pool({ connectionString: url });
	});

	afterAll(async () => {
		await pool?.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
		await pool?.end();
	});

	it("lembra os eventos processados, inclusive depois de um reinício", async () => {
		const registro = await RegistroEmPostgres.criar(pool, schema);
		const eventId = randomUUID();

		expect(await registro.jaProcessado(eventId)).toBe(false);
		await registro.registrar(eventId);
		await registro.registrar(eventId); // repetido: não falha
		expect(await registro.jaProcessado(eventId)).toBe(true);

		const depoisDoReinicio = await RegistroEmPostgres.criar(pool, schema);
		expect(await depoisDoReinicio.jaProcessado(eventId)).toBe(true);
		expect(await depoisDoReinicio.jaProcessado(randomUUID())).toBe(false);
	});
});
