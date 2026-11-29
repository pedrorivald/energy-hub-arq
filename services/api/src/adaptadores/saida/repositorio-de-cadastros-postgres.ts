import type { Pool } from "pg";
import type { Imovel, Medidor, RegraDeAlerta } from "../../aplicacao/modelos.js";
import type { RepositorioDeCadastros } from "../../aplicacao/portas/repositorio-de-cadastros.js";
import { nomeDeSchema } from "./nome-de-schema.js";

interface LinhaDeRegra {
	regra_id: string;
	medidor_id: string;
	imovel_id: string;
	tipo: RegraDeAlerta["tipo"];
	limite: number;
	ativa: boolean;
}

/** Implementa a porta RepositorioDeCadastros sobre o schema da API no PostgreSQL. */
export class RepositorioDeCadastrosPostgres implements RepositorioDeCadastros {
	private readonly s: string;

	constructor(
		private readonly pool: Pool,
		schema: string,
	) {
		this.s = nomeDeSchema(schema);
	}

	async salvarImovel(imovel: Imovel): Promise<void> {
		await this.pool.query(
			`INSERT INTO ${this.s}.imoveis (imovel_id, nome, endereco) VALUES ($1, $2, $3)`,
			[imovel.imovelId, imovel.nome, imovel.endereco],
		);
	}

	async imovel(imovelId: string): Promise<Imovel | null> {
		const { rows } = await this.pool.query<Imovel>(
			`SELECT imovel_id AS "imovelId", nome, endereco FROM ${this.s}.imoveis WHERE imovel_id = $1`,
			[imovelId],
		);
		return rows[0] ?? null;
	}

	async imoveis(): Promise<Imovel[]> {
		const { rows } = await this.pool.query<Imovel>(
			`SELECT imovel_id AS "imovelId", nome, endereco FROM ${this.s}.imoveis ORDER BY criado_em`,
		);
		return rows;
	}

	async salvarMedidor(medidor: Medidor): Promise<void> {
		await this.pool.query(
			`INSERT INTO ${this.s}.medidores (medidor_id, imovel_id, nome, essencial, ativo)
			 VALUES ($1, $2, $3, $4, $5)
			 ON CONFLICT (medidor_id) DO UPDATE
			 SET imovel_id = EXCLUDED.imovel_id, nome = EXCLUDED.nome,
			     essencial = EXCLUDED.essencial, ativo = EXCLUDED.ativo`,
			[medidor.medidorId, medidor.imovelId, medidor.nome, medidor.essencial, medidor.ativo],
		);
	}

	async medidor(medidorId: string): Promise<Medidor | null> {
		const { rows } = await this.pool.query<Medidor>(
			`${this.selecaoDeMedidores()} WHERE medidor_id = $1`,
			[medidorId],
		);
		return rows[0] ?? null;
	}

	async medidoresDoImovel(imovelId: string): Promise<Medidor[]> {
		const { rows } = await this.pool.query<Medidor>(
			`${this.selecaoDeMedidores()} WHERE imovel_id = $1 ORDER BY criado_em`,
			[imovelId],
		);
		return rows;
	}

	async salvarRegra(regra: RegraDeAlerta): Promise<void> {
		const limite = regra.tipo === "POTENCIA" ? regra.limiteW : regra.limiteKwh;
		await this.pool.query(
			`INSERT INTO ${this.s}.regras (regra_id, medidor_id, tipo, limite, ativa)
			 VALUES ($1, $2, $3, $4, $5)
			 ON CONFLICT (regra_id) DO UPDATE
			 SET tipo = EXCLUDED.tipo, limite = EXCLUDED.limite, ativa = EXCLUDED.ativa`,
			[regra.regraId, regra.medidorId, regra.tipo, limite, regra.ativa],
		);
	}

	async regra(regraId: string): Promise<RegraDeAlerta | null> {
		const { rows } = await this.pool.query<LinhaDeRegra>(
			`${this.selecaoDeRegras()} WHERE r.regra_id = $1`,
			[regraId],
		);
		return rows[0] ? paraRegra(rows[0]) : null;
	}

	async regrasDoMedidor(medidorId: string): Promise<RegraDeAlerta[]> {
		const { rows } = await this.pool.query<LinhaDeRegra>(
			`${this.selecaoDeRegras()} WHERE r.medidor_id = $1 ORDER BY r.criado_em`,
			[medidorId],
		);
		return rows.map(paraRegra);
	}

	private selecaoDeMedidores(): string {
		return `SELECT medidor_id AS "medidorId", imovel_id AS "imovelId", nome, essencial, ativo
		        FROM ${this.s}.medidores`;
	}

	private selecaoDeRegras(): string {
		return `SELECT r.regra_id, r.medidor_id, m.imovel_id, r.tipo, r.limite, r.ativa
		        FROM ${this.s}.regras r JOIN ${this.s}.medidores m USING (medidor_id)`;
	}
}

function paraRegra(linha: LinhaDeRegra): RegraDeAlerta {
	const comum = {
		regraId: linha.regra_id,
		medidorId: linha.medidor_id,
		imovelId: linha.imovel_id,
		ativa: linha.ativa,
	};
	return linha.tipo === "POTENCIA"
		? { ...comum, tipo: "POTENCIA", limiteW: linha.limite }
		: { ...comum, tipo: "CONSUMO_DIARIO", limiteKwh: linha.limite };
}
