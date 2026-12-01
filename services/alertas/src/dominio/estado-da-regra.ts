import type { Leitura } from "./leitura.js";

export interface DadosEstadoDaRegra {
	regraId: string;
	emViolacao: boolean;
	ultimoAlertaEm: Date | null;
	dia: string | null;
	energiaInicialDiaKwh: number | null;
	alertadoNoDia: boolean;
}

export class EstadoDaRegra {
	readonly regraId: string;
	readonly emViolacao: boolean;
	readonly ultimoAlertaEm: Date | null;
	readonly dia: string | null;
	readonly energiaInicialDiaKwh: number | null;
	readonly alertadoNoDia: boolean;

	constructor(dados: DadosEstadoDaRegra) {
		this.regraId = dados.regraId;
		this.emViolacao = dados.emViolacao;
		this.ultimoAlertaEm = dados.ultimoAlertaEm;
		this.dia = dados.dia;
		this.energiaInicialDiaKwh = dados.energiaInicialDiaKwh;
		this.alertadoNoDia = dados.alertadoNoDia;
	}

	static inicial(regraId: string): EstadoDaRegra {
		return new EstadoDaRegra({
			regraId,
			emViolacao: false,
			ultimoAlertaEm: null,
			dia: null,
			energiaInicialDiaKwh: null,
			alertadoNoDia: false,
		});
	}

	noDia(dia: string, energiaAtualKwh?: number): EstadoDaRegra {
		if (this.dia === dia) {
			if (this.energiaInicialDiaKwh === null && energiaAtualKwh !== undefined) {
				return new EstadoDaRegra({
					...this,
					energiaInicialDiaKwh: energiaAtualKwh,
				});
			}
			return this;
		}

		return new EstadoDaRegra({
			regraId: this.regraId,
			emViolacao: this.emViolacao,
			ultimoAlertaEm: this.ultimoAlertaEm,
			dia,
			energiaInicialDiaKwh: energiaAtualKwh ?? null,
			alertadoNoDia: false,
		});
	}

	consumoDoDiaKwh(leitura: Leitura): number {
		if (this.energiaInicialDiaKwh === null) {
			return 0;
		}
		const diferenca = leitura.energiaAcumuladaKwh - this.energiaInicialDiaKwh;
		return Math.max(0, Number(diferenca.toFixed(6)));
	}

	registrarViolacaoComAlerta(ocorridoEm: Date, dia: string): EstadoDaRegra {
		return new EstadoDaRegra({
			...this,
			emViolacao: true,
			ultimoAlertaEm: ocorridoEm,
			dia,
			alertadoNoDia: true,
		});
	}

	registrarViolacaoSuprimida(): EstadoDaRegra {
		return new EstadoDaRegra({
			...this,
			emViolacao: true,
		});
	}

	registrarNormalizacao(): EstadoDaRegra {
		return new EstadoDaRegra({
			...this,
			emViolacao: false,
		});
	}
}
