import { RequisicaoInvalida } from "./erros.js";
import type { AlertaRegistrado } from "./modelos.js";
import type { FiltroDeAlertas, LeitorDoHistorico } from "./portas/leitor-do-historico.js";

/** Caso de uso RF09: lista o histórico de alertas por imóvel ou medidor e período. */
export class ConsultarAlertas {
	constructor(private readonly historico: LeitorDoHistorico) {}

	async executar(filtro: FiltroDeAlertas): Promise<AlertaRegistrado[]> {
		if (!filtro.imovelId && !filtro.medidorId) {
			throw new RequisicaoInvalida("Informe imovelId ou medidorId.");
		}
		if (filtro.de && filtro.ate && filtro.de >= filtro.ate) {
			throw new RequisicaoInvalida("O início do período (de) deve ser anterior ao fim (ate).");
		}
		return this.historico.alertas(filtro);
	}
}
