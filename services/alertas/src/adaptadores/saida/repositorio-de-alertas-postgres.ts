import type { Pool, PoolClient } from "pg";
import type { RepositorioDeAlertas } from "../../aplicacao/portas/repositorio-de-alertas.js";
import type { Alerta } from "../../dominio/alerta.js";

type ExecutorSql = Pick<Pool, "query"> | Pick<PoolClient, "query">;

export class RepositorioDeAlertasPostgres implements RepositorioDeAlertas {
	constructor(private readonly db: ExecutorSql) {}

	async salvar(alerta: Alerta): Promise<void> {
		await this.db.query(
			`
			INSERT INTO alertas.alertas (
				id,
				regra_id,
				imovel_id,
				medidor_id,
				tipo,
				potencia_w,
				limite_w,
				dia,
				consumo_kwh,
				limite_kwh,
				ocorrido_em
			)
			VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
			ON CONFLICT (id) DO NOTHING
			`,
			[
				alerta.id,
				alerta.regraId,
				alerta.imovelId,
				alerta.medidorId,
				alerta.tipo,
				alerta.potenciaW ?? null,
				alerta.limiteW ?? null,
				alerta.dia ?? null,
				alerta.consumoKwh ?? null,
				alerta.limiteKwh ?? null,
				alerta.ocorridoEm,
			],
		);
	}
}
