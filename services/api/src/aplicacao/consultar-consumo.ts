import { NaoEncontrado, RequisicaoInvalida } from "./erros.js";
import type { Leitura, Periodo } from "./modelos.js";
import type { LeitorDoHistorico } from "./portas/leitor-do-historico.js";
import type { RepositorioDeCadastros } from "./portas/repositorio-de-cadastros.js";

export interface ConsumoDoPeriodo {
	medidorId: string;
	de: Date;
	ate: Date;
	/** Energia consumida no período: diferença da energia acumulada entre a última e a primeira leitura. */
	consumoKwh: number;
	/** Maior potência do período (pico de potência), em W. */
	potenciaMaximaW: number | null;
	quantidadeDeLeituras: number;
	/** Leituras em ordem cronológica, no máximo o limite pedido. */
	leituras: Leitura[];
}

/**
 * Caso de uso RF05: lista as leituras de um medidor no período e informa o consumo, que é a
 * diferença da energia acumulada (docs/01-definicao-do-aplicativo.md, 1.1), e não a soma das
 * potências.
 */
export class ConsultarConsumo {
	constructor(
		private readonly cadastros: RepositorioDeCadastros,
		private readonly historico: LeitorDoHistorico,
	) {}

	async executar(medidorId: string, periodo: Periodo, limite: number): Promise<ConsumoDoPeriodo> {
		if (periodo.de >= periodo.ate) {
			throw new RequisicaoInvalida("O início do período (de) deve ser anterior ao fim (ate).");
		}
		if (!(await this.cadastros.medidor(medidorId))) {
			throw new NaoEncontrado(`Medidor ${medidorId} não encontrado.`);
		}

		const [resumo, leituras] = await Promise.all([
			this.historico.resumoDoPeriodo(medidorId, periodo),
			this.historico.leiturasDoPeriodo(medidorId, periodo, limite),
		]);
		const consumo =
			resumo.primeira && resumo.ultima
				? resumo.ultima.energiaKwhAcumulada - resumo.primeira.energiaKwhAcumulada
				: 0;

		return {
			medidorId,
			...periodo,
			consumoKwh: arredondar(Math.max(consumo, 0)),
			potenciaMaximaW: resumo.potenciaMaximaW,
			quantidadeDeLeituras: resumo.quantidade,
			leituras,
		};
	}
}

function arredondar(kwh: number): number {
	return Math.round(kwh * 1000) / 1000;
}
