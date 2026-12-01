import type { Pool, PoolClient } from "pg";
import type { RepositorioDeRegras } from "../../aplicacao/portas/repositorio-de-regras.js";
import { EstadoDaRegra } from "../../dominio/estado-da-regra.js";
import { RegraDeAlerta } from "../../dominio/regra-de-alerta.js";
import type { TipoDeRegra } from "../../dominio/tipo-de-regra.js";

type ExecutorSql = Pick<Pool, "query"> | Pick<PoolClient, "query">;

interface LinhaRegra {
	id: string;
	imovel_id: string;
	medidor_id: string;
	tipo: TipoDeRegra;
	limite_w: number | null;
	limite_kwh: number | null;
	ativa: boolean;
}

interface LinhaEstado {
	regra_id: string;
	em_violacao: boolean;
	ultimo_alerta_em: Date | null;
	dia: string | null;
	energia_inicial_dia_kwh: number | null;
	alertado_no_dia: boolean;
}

export class RepositorioDeRegrasPostgres implements RepositorioDeRegras {
	constructor(private readonly db: ExecutorSql) {}

	async salvar(regra: RegraDeAlerta): Promise<void> {
		await this.db.query(
			`
			INSERT INTO alertas.regras (
				id, imovel_id, medidor_id, tipo, limite_w, limite_kwh, ativa, atualizado_em
			)
			VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
			ON CONFLICT (id) DO UPDATE SET
				imovel_id = EXCLUDED.imovel_id,
				medidor_id = EXCLUDED.medidor_id,
				tipo = EXCLUDED.tipo,
				limite_w = EXCLUDED.limite_w,
				limite_kwh = EXCLUDED.limite_kwh,
				ativa = EXCLUDED.ativa,
				atualizado_em = NOW()
			`,
			[
				regra.id,
				regra.imovelId,
				regra.medidorId,
				regra.tipo,
				regra.limiteW,
				regra.limiteKwh,
				regra.ativa,
			],
		);
	}

	async buscarAtivasPorMedidor(medidorId: string): Promise<RegraDeAlerta[]> {
		const resultado = await this.db.query<LinhaRegra>(
			`
			SELECT id, imovel_id, medidor_id, tipo, limite_w, limite_kwh, ativa
			FROM alertas.regras
			WHERE medidor_id = $1 AND ativa = TRUE
			`,
			[medidorId],
		);

		return resultado.rows.map(
			(row) =>
				new RegraDeAlerta({
					id: row.id,
					imovelId: row.imovel_id,
					medidorId: row.medidor_id,
					tipo: row.tipo,
					limiteW: row.limite_w,
					limiteKwh: row.limite_kwh,
					ativa: row.ativa,
				}),
		);
	}

	async buscarEstado(regraId: string): Promise<EstadoDaRegra | null> {
		const resultado = await this.db.query<LinhaEstado>(
			`
			SELECT
				regra_id,
				em_violacao,
				ultimo_alerta_em,
				dia,
				energia_inicial_dia_kwh,
				alertado_no_dia
			FROM alertas.estados_regras
			WHERE regra_id = $1
			`,
			[regraId],
		);

		const row = resultado.rows[0];
		if (!row) {
			return null;
		}

		return new EstadoDaRegra({
			regraId: row.regra_id,
			emViolacao: row.em_violacao,
			ultimoAlertaEm: row.ultimo_alerta_em ? new Date(row.ultimo_alerta_em) : null,
			dia: row.dia,
			energiaInicialDiaKwh: row.energia_inicial_dia_kwh,
			alertadoNoDia: row.alertado_no_dia,
		});
	}

	async salvarEstado(estado: EstadoDaRegra): Promise<void> {
		await this.db.query(
			`
			INSERT INTO alertas.estados_regras (
				regra_id,
				em_violacao,
				ultimo_alerta_em,
				dia,
				energia_inicial_dia_kwh,
				alertado_no_dia,
				atualizado_em
			)
			VALUES ($1, $2, $3, $4, $5, $6, NOW())
			ON CONFLICT (regra_id) DO UPDATE SET
				em_violacao = EXCLUDED.em_violacao,
				ultimo_alerta_em = EXCLUDED.ultimo_alerta_em,
				dia = EXCLUDED.dia,
				energia_inicial_dia_kwh = EXCLUDED.energia_inicial_dia_kwh,
				alertado_no_dia = EXCLUDED.alertado_no_dia,
				atualizado_em = NOW()
			`,
			[
				estado.regraId,
				estado.emViolacao,
				estado.ultimoAlertaEm,
				estado.dia,
				estado.energiaInicialDiaKwh,
				estado.alertadoNoDia,
			],
		);
	}
}
