import { randomUUID } from "node:crypto";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { HistoricoIndisponivel } from "../../aplicacao/erros.js";
import { LeitorDoHistoricoPostgres } from "./leitor-do-historico-postgres.js";
import { migrar } from "./migracao.js";
import { RepositorioDeCadastrosPostgres } from "./repositorio-de-cadastros-postgres.js";

/**
 * Testes contra um PostgreSQL real, em schemas temporários. Rodam apenas com
 * `DATABASE_URL_TESTE` definido: npm run infra:up && npm run test:integracao
 */
const url = process.env.DATABASE_URL_TESTE;

/** Tabelas do histórico que a API lê; quem as cria e grava é a Ingestão (services/api/README.md). */
const historicoDaIngestao = (s: string) => `
	CREATE TABLE ${s}.leituras (
		event_id               uuid PRIMARY KEY,
		medidor_id             text NOT NULL,
		potencia_w             double precision NOT NULL,
		energia_kwh_acumulada  double precision NOT NULL,
		medido_em              timestamptz NOT NULL
	);
	CREATE TABLE ${s}.alertas (
		alerta_id   text PRIMARY KEY,
		imovel_id   text NOT NULL,
		medidor_id  text NOT NULL,
		gerado_em   timestamptz NOT NULL,
		payload     jsonb NOT NULL
	);`;

describe.skipIf(!url)("Adaptadores PostgreSQL da API", () => {
	const sufixo = randomUUID().slice(0, 8);
	const schemaDaApi = `api_teste_${sufixo}`;
	const schemaDoHistorico = `historico_teste_${sufixo}`;
	let pool: pg.Pool;
	let cadastros: RepositorioDeCadastrosPostgres;
	let historico: LeitorDoHistoricoPostgres;

	beforeAll(async () => {
		pool = new pg.Pool({ connectionString: url });
		await migrar(pool, schemaDaApi);
		await migrar(pool, schemaDaApi); // idempotente
		await pool.query(
			`CREATE SCHEMA ${schemaDoHistorico}; ${historicoDaIngestao(schemaDoHistorico)}`,
		);
		cadastros = new RepositorioDeCadastrosPostgres(pool, schemaDaApi);
		historico = new LeitorDoHistoricoPostgres(pool, schemaDoHistorico);
	});

	afterAll(async () => {
		await pool?.query(`DROP SCHEMA IF EXISTS ${schemaDaApi}, ${schemaDoHistorico} CASCADE`);
		await pool?.end();
	});

	it("grava e lê imóveis, medidores e regras (com upsert)", async () => {
		await cadastros.salvarImovel({ imovelId: "casa", nome: "Casa", endereco: "Rua A, 1" });
		const medidor = {
			medidorId: "m1",
			imovelId: "casa",
			nome: "Chuveiro",
			essencial: true,
			ativo: true,
		};
		await cadastros.salvarMedidor(medidor);
		await cadastros.salvarMedidor({ ...medidor, essencial: false });
		const regra = {
			regraId: "r1",
			medidorId: "m1",
			imovelId: "casa",
			tipo: "POTENCIA" as const,
			limiteW: 2000,
			ativa: true,
		};
		await cadastros.salvarRegra(regra);
		await cadastros.salvarRegra({ ...regra, tipo: "CONSUMO_DIARIO", limiteKwh: 9.5, ativa: false });

		expect(await cadastros.imoveis()).toEqual([
			{ imovelId: "casa", nome: "Casa", endereco: "Rua A, 1" },
		]);
		expect(await cadastros.medidor("m1")).toEqual({ ...medidor, essencial: false });
		expect(await cadastros.medidoresDoImovel("casa")).toHaveLength(1);
		expect(await cadastros.regra("r1")).toEqual({
			regraId: "r1",
			medidorId: "m1",
			imovelId: "casa",
			tipo: "CONSUMO_DIARIO",
			limiteKwh: 9.5,
			ativa: false,
		});
		expect(await cadastros.regrasDoMedidor("m1")).toHaveLength(1);
		expect(await cadastros.medidor("x")).toBeNull();
	});

	it("resume as leituras do período e lista os alertas filtrados", async () => {
		const leitura = (hora: string, potencia: number, acumulada: number) =>
			pool.query(`INSERT INTO ${schemaDoHistorico}.leituras VALUES ($1, 'm1', $2, $3, $4)`, [
				randomUUID(),
				potencia,
				acumulada,
				`2026-11-17T${hora}:00Z`,
			]);
		await leitura("09:00", 700, 99);
		await leitura("10:00", 800, 100);
		await leitura("11:00", 3100, 101.5);
		await leitura("12:00", 900, 102.25);

		const periodo = { de: new Date("2026-11-17T10:00:00Z"), ate: new Date("2026-11-17T13:00:00Z") };
		const resumo = await historico.resumoDoPeriodo("m1", periodo);
		const leituras = await historico.leiturasDoPeriodo("m1", periodo, 2);

		expect(resumo.quantidade).toBe(3);
		expect(resumo.potenciaMaximaW).toBe(3100);
		expect(resumo.primeira?.energiaKwhAcumulada).toBe(100);
		expect(resumo.ultima?.energiaKwhAcumulada).toBe(102.25);
		expect(leituras.map((l) => l.potenciaW)).toEqual([800, 3100]);
		expect(leituras[0]?.medidoEm).toBeInstanceOf(Date);

		const alerta = {
			tipo: "POTENCIA",
			alertaId: "a1",
			regraId: "r1",
			medidorId: "m1",
			imovelId: "casa",
			potenciaW: 3100,
			limiteW: 2000,
			geradoEm: "2026-11-17T11:00:01.000Z",
		};
		await pool.query(`INSERT INTO ${schemaDoHistorico}.alertas VALUES ($1, $2, $3, $4, $5)`, [
			alerta.alertaId,
			alerta.imovelId,
			alerta.medidorId,
			alerta.geradoEm,
			alerta,
		]);

		expect(await historico.alertas({ imovelId: "casa", limite: 10 })).toEqual([alerta]);
		expect(
			await historico.alertas({
				medidorId: "m1",
				de: new Date("2026-11-17T12:00:00Z"),
				limite: 10,
			}),
		).toEqual([]);
	});

	it("avisa quando a Ingestão ainda não criou o histórico", async () => {
		const semHistorico = new LeitorDoHistoricoPostgres(pool, `sem_historico_${sufixo}`);

		await expect(semHistorico.alertas({ imovelId: "casa", limite: 10 })).rejects.toThrow(
			HistoricoIndisponivel,
		);
	});
});
