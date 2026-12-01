import { randomUUID } from "node:crypto";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Alerta } from "../../dominio/alerta.js";
import { EstadoDaRegra } from "../../dominio/estado-da-regra.js";
import { RegraDeAlerta } from "../../dominio/regra-de-alerta.js";
import { migrar } from "./migracao.js";
import { RepositorioDeAlertasPostgres } from "./repositorio-de-alertas-postgres.js";
import { RepositorioDeRegrasPostgres } from "./repositorio-de-regras-postgres.js";

/**
 * Testes contra um PostgreSQL real, em schema temporário. Rodam apenas com
 * `DATABASE_URL_TESTE` definido: npm run infra:up && npm run test:integracao
 */
const url = process.env.DATABASE_URL_TESTE;

describe.skipIf(!url)("Adaptadores PostgreSQL de Alertas", () => {
	const schema = `alertas_teste_${randomUUID().slice(0, 8)}`;
	let pool: pg.Pool;
	let regras: RepositorioDeRegrasPostgres;
	let alertas: RepositorioDeAlertasPostgres;

	beforeAll(async () => {
		pool = new pg.Pool({ connectionString: url });
		await migrar(pool, schema);
		await migrar(pool, schema); // idempotente
		regras = new RepositorioDeRegrasPostgres(pool, schema);
		alertas = new RepositorioDeAlertasPostgres(pool, schema);
	});

	afterAll(async () => {
		await pool?.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
		await pool?.end();
	});

	it("lista só as regras ativas do medidor e aplica a desativação", async () => {
		await regras.salvar(new RegraDeAlerta("r1", "m1", "casa", "POTENCIA", 2000, true));
		await regras.salvar(new RegraDeAlerta("r2", "m1", "casa", "CONSUMO_DIARIO", 10, true));
		await regras.salvar(new RegraDeAlerta("r3", "m2", "casa", "POTENCIA", 1000, true));
		await regras.salvar(new RegraDeAlerta("r2", "m1", "casa", "CONSUMO_DIARIO", 10, false));

		const ativas = await regras.ativasDoMedidor("m1");

		expect(ativas.map((r) => [r.regraId, r.tipo, r.limite])).toEqual([["r1", "POTENCIA", 2000]]);
	});

	it("grava estado e alerta juntos; alerta repetido não duplica", async () => {
		expect(await alertas.estadoDa("r1")).toEqual(EstadoDaRegra.inicial("r1"));

		const agora = new Date("2026-12-01T17:03:00.000Z");
		const estado = new EstadoDaRegra("r1", true, agora, "2026-12-01", 12.5);
		const alerta = new Alerta("r1@x", "r1", "m1", "casa", "POTENCIA", 2797, 2000, null, agora);
		await alertas.registrar(estado, alerta);
		await alertas.registrar(estado, alerta);

		expect(await alertas.estadoDa("r1")).toEqual(estado);
		const { rows } = await pool.query(`SELECT count(*)::int AS n FROM ${schema}.alertas`);
		expect(rows[0].n).toBe(1);
	});

	it("desfaz o estado se o alerta não puder ser gravado", async () => {
		const antes = await alertas.estadoDa("r1");
		const novo = new EstadoDaRegra("r1", false, null, "2026-12-02", 99);
		const invalido = new Alerta(
			"r1@y",
			"r1",
			"m1",
			"casa",
			"POTENCIA",
			Number.NaN,
			2000,
			null,
			new Date("invalida"),
		);

		await expect(alertas.registrar(novo, invalido)).rejects.toThrow();

		expect(await alertas.estadoDa("r1")).toEqual(antes);
	});
});
