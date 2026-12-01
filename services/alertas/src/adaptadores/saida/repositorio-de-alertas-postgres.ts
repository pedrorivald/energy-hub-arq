import type { Pool } from "pg";
import type { RepositorioDeAlertas } from "../../aplicacao/portas/repositorio-de-alertas.js";
import type { Alerta } from "../../dominio/alerta.js";
import { EstadoDaRegra } from "../../dominio/estado-da-regra.js";
import { nomeDeSchema } from "./nome-de-schema.js";

interface LinhaDoEstado {
	regra_id: string;
	em_violacao: boolean;
	ultimo_alerta_em: Date | null;
	dia: string | null;
	acumulado_no_inicio_do_dia_kwh: number | null;
}

/** Implementa a porta RepositorioDeAlertas: estado das regras e alertas, no schema de Alertas. */
export class RepositorioDeAlertasPostgres implements RepositorioDeAlertas {
	private readonly s: string;

	constructor(
		private readonly pool: Pool,
		schema: string,
	) {
		this.s = nomeDeSchema(schema);
	}

	async estadoDa(regraId: string): Promise<EstadoDaRegra> {
		const { rows } = await this.pool.query<LinhaDoEstado>(
			`SELECT regra_id, em_violacao, ultimo_alerta_em, dia, acumulado_no_inicio_do_dia_kwh
			 FROM ${this.s}.estados WHERE regra_id = $1`,
			[regraId],
		);
		const e = rows[0];
		if (!e) return EstadoDaRegra.inicial(regraId);
		return new EstadoDaRegra(
			e.regra_id,
			e.em_violacao,
			e.ultimo_alerta_em,
			e.dia,
			e.acumulado_no_inicio_do_dia_kwh,
		);
	}

	async registrar(estado: EstadoDaRegra, alerta: Alerta | null): Promise<void> {
		const cliente = await this.pool.connect();
		try {
			await cliente.query("BEGIN");
			await cliente.query(
				`INSERT INTO ${this.s}.estados
				 (regra_id, em_violacao, ultimo_alerta_em, dia, acumulado_no_inicio_do_dia_kwh)
				 VALUES ($1, $2, $3, $4, $5)
				 ON CONFLICT (regra_id) DO UPDATE SET
					em_violacao = EXCLUDED.em_violacao, ultimo_alerta_em = EXCLUDED.ultimo_alerta_em,
					dia = EXCLUDED.dia, acumulado_no_inicio_do_dia_kwh = EXCLUDED.acumulado_no_inicio_do_dia_kwh`,
				[
					estado.regraId,
					estado.emViolacao,
					estado.ultimoAlertaEm,
					estado.dia,
					estado.acumuladoNoInicioDoDiaKwh,
				],
			);
			if (alerta) {
				await cliente.query(
					`INSERT INTO ${this.s}.alertas
					 (alerta_id, regra_id, medidor_id, imovel_id, tipo, medido, limite, dia, gerado_em)
					 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
					 ON CONFLICT (alerta_id) DO NOTHING`,
					[
						alerta.alertaId,
						alerta.regraId,
						alerta.medidorId,
						alerta.imovelId,
						alerta.tipo,
						alerta.medido,
						alerta.limite,
						alerta.dia,
						alerta.geradoEm,
					],
				);
			}
			await cliente.query("COMMIT");
		} catch (erro) {
			await cliente.query("ROLLBACK");
			throw erro;
		} finally {
			cliente.release();
		}
	}
}
