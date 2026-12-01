import { Decisao } from "./decisao.js";
import type { EstadoDaRegra } from "./estado-da-regra.js";
import type { Leitura } from "./leitura.js";
import type { RegraDeAlerta } from "./regra-de-alerta.js";

export class PoliticaDeRepeticao {
	private readonly esperaMs: number;

	constructor(esperaMs = 300_000) {
		this.esperaMs = esperaMs;
	}

	decidir(
		regra: RegraDeAlerta,
		leitura: Leitura,
		estadoAtual: EstadoDaRegra,
		dia: string,
	): Decisao {
		if (!regra.ativa) {
			return Decisao.naoAlertar(estadoAtual, "REGRA_INATIVA");
		}

		const estado = estadoAtual.noDia(dia, leitura.energiaAcumuladaKwh);
		const violada = regra.violadaPor(leitura, estado);

		if (regra.tipo === "POTENCIA") {
			if (!violada) {
				return Decisao.naoAlertar(estado.registrarNormalizacao(), "DENTRO_DO_LIMITE");
			}

			if (!estado.emViolacao) {
				return Decisao.alertar(
					estado.registrarViolacaoComAlerta(leitura.ocorridoEm, dia),
					"PRIMEIRA_VIOLACAO",
				);
			}

			const decorridoMs = estado.ultimoAlertaEm
				? leitura.ocorridoEm.getTime() - estado.ultimoAlertaEm.getTime()
				: this.esperaMs;

			if (decorridoMs >= this.esperaMs) {
				return Decisao.alertar(
					estado.registrarViolacaoComAlerta(leitura.ocorridoEm, dia),
					"TEMPO_ESPERA_ATINGIDO",
				);
			}

			return Decisao.naoAlertar(estado.registrarViolacaoSuprimida(), "SUPRIMIDO_ESPERA");
		}

		if (!violada) {
			return Decisao.naoAlertar(estado, "DENTRO_DO_LIMITE");
		}

		if (estado.alertadoNoDia) {
			return Decisao.naoAlertar(estado, "SUPRIMIDO_JA_ALERTADO_NO_DIA");
		}

		return Decisao.alertar(
			estado.registrarViolacaoComAlerta(leitura.ocorridoEm, dia),
			"CONSUMO_DIARIO_EXCEDIDO",
		);
	}
}
