import { Pool } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { Alerta } from "../../../dominio/alerta.js";
import { EstadoDaRegra } from "../../../dominio/estado-da-regra.js";
import { RegraDeAlerta } from "../../../dominio/regra-de-alerta.js";
import { executarMigracoes } from "../migracao.js";
import { RepositorioDeRegrasPostgres } from "../repositorio-de-regras-postgres.js";
import { UnidadeDeTrabalhoPostgres } from "../unidade-de-trabalho-postgres.js";

const url = process.env.DATABASE_URL_TESTE ?? process.env.DATABASE_URL;

describe.skipIf(!url)("Adaptadores PostgreSQL (Alertas)", () => {
	const pool = new Pool({ connectionString: url });

	beforeAll(async () => {
		await executarMigracoes(pool);
	});

	beforeEach(async () => {
		await pool.query(
			"TRUNCATE TABLE alertas.alertas, alertas.estados_regras, alertas.regras CASCADE",
		);
	});

	afterAll(async () => {
		await pool.end();
	});

	it("persiste regra, grava estado e alerta na mesma transação e mantém idempotência", async () => {
		const repoRegras = new RepositorioDeRegrasPostgres(pool);
		const uow = new UnidadeDeTrabalhoPostgres(pool);

		const regra = new RegraDeAlerta({
			id: "regra-pg-1",
			imovelId: "imovel-pg-1",
			medidorId: "medidor-pg-1",
			tipo: "POTENCIA",
			limiteW: 2000,
			ativa: true,
		});
		await repoRegras.salvar(regra);

		const estado = EstadoDaRegra.inicial(regra.id).registrarViolacaoComAlerta(
			new Date("2026-12-01T12:00:00Z"),
			"2026-12-01",
		);
		const alerta = new Alerta({
			id: "alerta-pg-1",
			regraId: regra.id,
			imovelId: regra.imovelId,
			medidorId: regra.medidorId,
			tipo: "POTENCIA",
			potenciaW: 3100,
			limiteW: 2000,
			ocorridoEm: new Date("2026-12-01T12:00:00Z"),
		});

		await uow.executar(async ({ regras, alertas }) => {
			await regras.salvarEstado(estado);
			await alertas.salvar(alerta);
			await alertas.salvar(alerta);
		});

		const estadoSalvo = await repoRegras.buscarEstado(regra.id);
		expect(estadoSalvo?.emViolacao).toBe(true);

		const totalAlertas = await pool.query<{ count: string }>(
			"SELECT COUNT(*) FROM alertas.alertas WHERE id = $1",
			[alerta.id],
		);
		expect(Number(totalAlertas.rows[0]?.count)).toBe(1);
	});
});
