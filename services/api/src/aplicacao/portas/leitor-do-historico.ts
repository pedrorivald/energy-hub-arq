import type { AlertaRegistrado, Leitura, Periodo } from "../modelos.js";

/** Resumo das leituras de um medidor em um período. */
export interface ResumoDoPeriodo {
	quantidade: number;
	/** Leitura mais antiga do período, ou `null` se não houver leituras. */
	primeira: Leitura | null;
	/** Leitura mais recente do período, ou `null` se não houver leituras. */
	ultima: Leitura | null;
	/** Maior potência registrada no período, em W (pico de potência). */
	potenciaMaximaW: number | null;
}

export interface FiltroDeAlertas {
	imovelId?: string;
	medidorId?: string;
	de?: Date;
	ate?: Date;
	limite: number;
}

/**
 * Porta de consulta ao histórico gravado pela Ingestão (Banco de Histórico). Somente leitura:
 * a API nunca grava no histórico (docs/04-modelo-c4.md, 4.7).
 */
export interface LeitorDoHistorico {
	resumoDoPeriodo(medidorId: string, periodo: Periodo): Promise<ResumoDoPeriodo>;
	/** Leituras do período em ordem cronológica, no máximo `limite`. */
	leiturasDoPeriodo(medidorId: string, periodo: Periodo, limite: number): Promise<Leitura[]>;
	/** Alertas mais recentes primeiro, no máximo `filtro.limite`. */
	alertas(filtro: FiltroDeAlertas): Promise<AlertaRegistrado[]>;
}
