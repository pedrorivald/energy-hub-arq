import type { Leitura } from "./leitura.js";

/** O que a política precisa lembrar entre uma leitura e outra (RN03, RN07). */
export class EstadoDaRegra {
	constructor(
		readonly regraId: string,
		readonly emViolacao: boolean,
		readonly ultimoAlertaEm: Date | null,
		/** Dia (AAAA-MM-DD, no fuso configurado) da última leitura avaliada. */
		readonly dia: string | null,
		/** Energia acumulada na primeira leitura do dia, em kWh. */
		readonly acumuladoNoInicioDoDiaKwh: number | null,
	) {}

	static inicial(regraId: string): EstadoDaRegra {
		return new EstadoDaRegra(regraId, false, null, null, null);
	}

	/** Na primeira leitura de um dia novo, guarda a energia acumulada dela como início do dia. */
	noDia(dia: string, leitura: Leitura): EstadoDaRegra {
		if (this.dia === dia) return this;
		return new EstadoDaRegra(
			this.regraId,
			this.emViolacao,
			this.ultimoAlertaEm,
			dia,
			leitura.energiaKwhAcumulada,
		);
	}

	consumoDoDiaKwh(leitura: Leitura): number {
		if (this.acumuladoNoInicioDoDiaKwh === null) return 0;
		const consumo = leitura.energiaKwhAcumulada - this.acumuladoNoInicioDoDiaKwh;
		// Arredonda para não carregar ruído de ponto flutuante (102,3 - 100 = 2,2999...).
		return Math.max(0, Math.round(consumo * 1e6) / 1e6);
	}
}
