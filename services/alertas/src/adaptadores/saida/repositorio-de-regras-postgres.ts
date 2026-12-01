import type { Pool } from "pg";
import type { RepositorioDeRegras } from "../../aplicacao/portas/repositorio-de-regras.js";
import { RegraDeAlerta } from "../../dominio/regra-de-alerta.js";
import type { TipoDeRegra } from "../../dominio/tipo-de-regra.js";
import { nomeDeSchema } from "./nome-de-schema.js";

interface LinhaDaRegra {
	regra_id: string;
	medidor_id: string;
	imovel_id: string;
	tipo: TipoDeRegra;
	limite: number;
	ativa: boolean;
}

/** Implementa a porta RepositorioDeRegras sobre o schema de Alertas no PostgreSQL. */
export class RepositorioDeRegrasPostgres implements RepositorioDeRegras {
	private readonly s: string;

	constructor(
		private readonly pool: Pool,
		schema: string,
	) {
		this.s = nomeDeSchema(schema);
	}

	async ativasDoMedidor(medidorId: string): Promise<RegraDeAlerta[]> {
		const { rows } = await this.pool.query<LinhaDaRegra>(
			`SELECT regra_id, medidor_id, imovel_id, tipo, limite, ativa
			 FROM ${this.s}.regras WHERE medidor_id = $1 AND ativa`,
			[medidorId],
		);
		return rows.map(
			(r) => new RegraDeAlerta(r.regra_id, r.medidor_id, r.imovel_id, r.tipo, r.limite, r.ativa),
		);
	}

	async salvar(regra: RegraDeAlerta): Promise<void> {
		await this.pool.query(
			`INSERT INTO ${this.s}.regras (regra_id, medidor_id, imovel_id, tipo, limite, ativa)
			 VALUES ($1, $2, $3, $4, $5, $6)
			 ON CONFLICT (regra_id) DO UPDATE SET
				medidor_id = EXCLUDED.medidor_id, imovel_id = EXCLUDED.imovel_id, tipo = EXCLUDED.tipo,
				limite = EXCLUDED.limite, ativa = EXCLUDED.ativa, atualizada_em = now()`,
			[regra.regraId, regra.medidorId, regra.imovelId, regra.tipo, regra.limite, regra.ativa],
		);
	}
}
