import { randomUUID } from "node:crypto";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { migrar } from "./migracao.js";
import { RegistroDeEventosProcessadosPostgres } from "./registro-de-eventos-processados-postgres.js";
import { RepositorioDeMedidoresPostgres } from "./repositorio-de-medidores-postgres.js";
import { RepositorioDoHistoricoPostgres } from "./repositorio-do-historico-postgres.js";

const url = process.env.DATABASE_URL_TESTE;

describe.skipIf(!url)("Adaptadores PostgreSQL da Ingestão", () => {
	const sufixo = randomUUID().slice(0, 8);
	const schema = `ingestao_teste_${sufixo}`;
	let pool: pg.Pool;

	beforeAll(async () => {
		pool = new pg.Pool({ connectionString: url });
		await migrar(pool, schema);
		await migrar(pool, schema);
	});

	afterAll(async () => {
		await pool?.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
		await pool?.end();
	});

	it("sincroniza medidores e grava leituras e alertas com conflito idempotente", async () => {
		const medidores = new RepositorioDeMedidoresPostgres(pool, schema);
		const historico = new RepositorioDoHistoricoPostgres(pool, schema);
		const registro = new RegistroDeEventosProcessadosPostgres(pool, schema);

		await medidores.salvarMedidor({ medidorId: "m1", imovelId: "casa", ativo: true });
		await medidores.salvarMedidor({ medidorId: "m1", imovelId: "casa", ativo: false });
		expect(await medidores.medidor("m1")).toMatchObject({ ativo: false });

		await medidores.salvarMedidor({ medidorId: "m1", imovelId: "casa", ativo: true });
		const eventId = randomUUID();
		const leitura = {
			medidorId: "m1",
			potenciaW: 3000,
			energiaKwhAcumulada: 12.5,
			medidoEm: "2026-11-29T17:00:00.000Z",
		};
		await historico.registrarLeitura(eventId, leitura);
		await historico.registrarLeitura(eventId, { ...leitura, potenciaW: 9999 });

		const alerta = {
			tipo: "POTENCIA" as const,
			alertaId: "a1",
			regraId: "r1",
			medidorId: "m1",
			imovelId: "casa",
			potenciaW: 3000,
			limiteW: 2000,
			geradoEm: "2026-11-29T17:03:00.000Z",
		};
		await historico.registrarAlerta(alerta);
		await historico.registrarAlerta(alerta);

		await registro.registrar(eventId);
		expect(await registro.jaProcessado(eventId)).toBe(true);
		expect(await registro.jaProcessado(randomUUID())).toBe(false);

		const leituras = await pool.query(`SELECT * FROM ${schema}.leituras`);
		const alertas = await pool.query(`SELECT * FROM ${schema}.alertas`);
		expect(leituras.rows).toHaveLength(1);
		expect(leituras.rows[0]?.potencia_w).toBe(3000);
		expect(alertas.rows).toHaveLength(1);
		expect(alertas.rows[0]?.payload).toEqual(alerta);
	});
});
