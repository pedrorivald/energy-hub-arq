import type { EstadoDaRegra } from "./estado-da-regra.js";

export type MotivoDecisao =
	| "PRIMEIRA_VIOLACAO"
	| "TEMPO_ESPERA_ATINGIDO"
	| "CONSUMO_DIARIO_EXCEDIDO"
	| "SUPRIMIDO_ESPERA"
	| "SUPRIMIDO_JA_ALERTADO_NO_DIA"
	| "DENTRO_DO_LIMITE"
	| "REGRA_INATIVA";

export class Decisao {
	readonly deveAlertar: boolean;
	readonly novoEstado: EstadoDaRegra;
	readonly motivo: MotivoDecisao;

	private constructor(deveAlertar: boolean, novoEstado: EstadoDaRegra, motivo: MotivoDecisao) {
		this.deveAlertar = deveAlertar;
		this.novoEstado = novoEstado;
		this.motivo = motivo;
	}

	static alertar(novoEstado: EstadoDaRegra, motivo: MotivoDecisao): Decisao {
		return new Decisao(true, novoEstado, motivo);
	}

	static naoAlertar(novoEstado: EstadoDaRegra, motivo: MotivoDecisao): Decisao {
		return new Decisao(false, novoEstado, motivo);
	}
}
