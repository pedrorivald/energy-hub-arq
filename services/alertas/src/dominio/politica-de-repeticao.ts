import { Decisao } from "./decisao.js";
import { EstadoDaRegra } from "./estado-da-regra.js";
import type { RegraDeAlerta } from "./regra-de-alerta.js";

/**
 * RN03: depois de um alerta de potência, alerta de novo só após a espera ou se o medidor voltou
 * ao normal e violou outra vez. RN07: consumo diário, no máximo um alerta por dia.
 */
export class PoliticaDeRepeticao {
	constructor(readonly esperaMs: number = 300_000) {}

	decidir(regra: RegraDeAlerta, estado: EstadoDaRegra, violou: boolean, agora: Date): Decisao {
		if (!violou) return new Decisao(false, this.comViolacao(estado, false, estado.ultimoAlertaEm));

		const primeiraViolacao = !estado.emViolacao;
		// O consumo do dia só cresce e volta a zero na virada do dia (EstadoDaRegra.noDia), então
		// a regra de consumo entra em violação no máximo uma vez por dia: alertar na entrada basta (RN07).
		const esperaTerminou =
			regra.tipo === "POTENCIA" &&
			estado.ultimoAlertaEm !== null &&
			agora.getTime() - estado.ultimoAlertaEm.getTime() >= this.esperaMs;

		if (primeiraViolacao || esperaTerminou) {
			return new Decisao(true, this.comViolacao(estado, true, agora));
		}
		return new Decisao(false, estado);
	}

	private comViolacao(
		estado: EstadoDaRegra,
		emViolacao: boolean,
		ultimoAlertaEm: Date | null,
	): EstadoDaRegra {
		return new EstadoDaRegra(
			estado.regraId,
			emViolacao,
			ultimoAlertaEm,
			estado.dia,
			estado.acumuladoNoInicioDoDiaKwh,
		);
	}
}
