import type { EstadoDaRegra } from "./estado-da-regra.js";
import type { Leitura } from "./leitura.js";
import type { RegraDeAlerta } from "./regra-de-alerta.js";
import type { TipoDeRegra } from "./tipo-de-regra.js";

/** Alerta gerado por uma leitura que violou uma regra. */
export class Alerta {
	constructor(
		readonly alertaId: string,
		readonly regraId: string,
		readonly medidorId: string,
		readonly imovelId: string,
		readonly tipo: TipoDeRegra,
		/** Valor que violou o limite: potência (W) ou consumo do dia (kWh). */
		readonly medido: number,
		readonly limite: number,
		/** Dia da contagem, só em CONSUMO_DIARIO. */
		readonly dia: string | null,
		readonly geradoEm: Date,
	) {}

	/**
	 * O `alertaId` vem da regra e da leitura, então reprocessar a mesma leitura gera o mesmo id.
	 * É o que permite publicar antes de gravar: Ingestão e Notificação ignoram `alertaId` repetido.
	 */
	static gerar(regra: RegraDeAlerta, estado: EstadoDaRegra, leitura: Leitura, agora: Date): Alerta {
		const potencia = regra.tipo === "POTENCIA";
		return new Alerta(
			`${regra.regraId}@${leitura.medidoEm.toISOString()}`,
			regra.regraId,
			regra.medidorId,
			regra.imovelId,
			regra.tipo,
			potencia ? leitura.potenciaW : estado.consumoDoDiaKwh(leitura),
			regra.limite,
			potencia ? null : estado.dia,
			agora,
		);
	}
}
