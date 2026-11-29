import type { Pool, QueryResultRow } from "pg";
import { HistoricoIndisponivel } from "../../aplicacao/erros.js";
import type { AlertaRegistrado, Leitura, Periodo } from "../../aplicacao/modelos.js";
import type {
	FiltroDeAlertas,
	LeitorDoHistorico,
	ResumoDoPeriodo,
} from "../../aplicacao/portas/leitor-do-historico.js";
import { nomeDeSchema } from "./nome-de-schema.js";

const COLUNAS_DA_LEITURA = `medidor_id AS "medidorId", potencia_w AS "potenciaW",
	energia_kwh_acumulada AS "energiaKwhAcumulada", medido_em AS "medidoEm"`;

/**
 * Implementa a porta LeitorDoHistorico com consultas **somente leitura** às tabelas que a
 * Ingestão grava no schema dela (`leituras` e `alertas`, descritas em services/api/README.md).
 */
export class LeitorDoHistoricoPostgres implements LeitorDoHistorico {
	private readonly s: string;

	constructor(
		private readonly pool: Pool,
		schemaDoHistorico: string,
	) {
		this.s = nomeDeSchema(schemaDoHistorico);
	}

	async resumoDoPeriodo(medidorId: string, periodo: Periodo): Promise<ResumoDoPeriodo> {
		const filtro = `FROM ${this.s}.leituras WHERE medidor_id = $1 AND medido_em >= $2 AND medido_em < $3`;
		const parametros = [medidorId, periodo.de, periodo.ate];
		const [agregado, primeira, ultima] = await Promise.all([
			this.consultar<{ quantidade: number; potenciaMaximaW: number | null }>(
				`SELECT count(*)::int AS quantidade, max(potencia_w) AS "potenciaMaximaW" ${filtro}`,
				parametros,
			),
			this.consultar<Leitura>(
				`SELECT ${COLUNAS_DA_LEITURA} ${filtro} ORDER BY medido_em ASC LIMIT 1`,
				parametros,
			),
			this.consultar<Leitura>(
				`SELECT ${COLUNAS_DA_LEITURA} ${filtro} ORDER BY medido_em DESC LIMIT 1`,
				parametros,
			),
		]);
		return {
			quantidade: agregado.rows[0]?.quantidade ?? 0,
			potenciaMaximaW: agregado.rows[0]?.potenciaMaximaW ?? null,
			primeira: primeira.rows[0] ?? null,
			ultima: ultima.rows[0] ?? null,
		};
	}

	async leiturasDoPeriodo(medidorId: string, periodo: Periodo, limite: number): Promise<Leitura[]> {
		const { rows } = await this.consultar<Leitura>(
			`SELECT ${COLUNAS_DA_LEITURA} FROM ${this.s}.leituras
			 WHERE medidor_id = $1 AND medido_em >= $2 AND medido_em < $3
			 ORDER BY medido_em ASC LIMIT $4`,
			[medidorId, periodo.de, periodo.ate, limite],
		);
		return rows;
	}

	async alertas(filtro: FiltroDeAlertas): Promise<AlertaRegistrado[]> {
		const condicoes: string[] = [];
		const parametros: unknown[] = [];
		const condicao = (sql: string, valor: unknown) => {
			parametros.push(valor);
			condicoes.push(`${sql} $${parametros.length}`);
		};
		if (filtro.imovelId) condicao("imovel_id =", filtro.imovelId);
		if (filtro.medidorId) condicao("medidor_id =", filtro.medidorId);
		if (filtro.de) condicao("gerado_em >=", filtro.de);
		if (filtro.ate) condicao("gerado_em <", filtro.ate);
		parametros.push(filtro.limite);

		const { rows } = await this.consultar<{ payload: AlertaRegistrado }>(
			`SELECT payload FROM ${this.s}.alertas
			 ${condicoes.length ? `WHERE ${condicoes.join(" AND ")}` : ""}
			 ORDER BY gerado_em DESC LIMIT $${parametros.length}`,
			parametros,
		);
		return rows.map((linha) => linha.payload);
	}

	private async consultar<T extends QueryResultRow>(sql: string, parametros: unknown[]) {
		try {
			return await this.pool.query<T>(sql, parametros);
		} catch (erro) {
			// 42P01: tabela inexistente, ou seja, a Ingestão ainda não criou o histórico.
			if ((erro as { code?: string }).code === "42P01") {
				throw new HistoricoIndisponivel(
					`O histórico (schema ${this.s}) ainda não foi criado pela Ingestão.`,
					{ cause: erro },
				);
			}
			throw erro;
		}
	}
}
