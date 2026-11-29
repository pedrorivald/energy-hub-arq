import { z } from "zod";
import { DataHora, Identificador } from "../comum.js";
import { TipoDeRegra } from "./regra-alerta-definida.js";

const camposDoAlerta = {
	alertaId: Identificador,
	regraId: Identificador,
	medidorId: Identificador,
	imovelId: Identificador,
	geradoEm: DataHora,
};

/**
 * `AlertaGerado` v1 — uma leitura violou uma regra de alerta (RN01, RN03, RN07).
 * O `tipo` é o da regra violada e define a unidade dos valores (W ou kWh).
 * Publicado por: Alertas. Consumido por: Notificação, Ingestão (histórico de alertas, RF09).
 */
export const AlertaGeradoV1 = z.discriminatedUnion("tipo", [
	z.object({
		...camposDoAlerta,
		tipo: z.literal(TipoDeRegra.enum.POTENCIA),
		/** Potência medida que disparou o alerta, em watts (W). */
		potenciaW: z.number().finite().nonnegative(),
		/** Limite configurado na regra, em watts (W). */
		limiteW: z.number().finite().positive(),
	}),
	z.object({
		...camposDoAlerta,
		tipo: z.literal(TipoDeRegra.enum.CONSUMO_DIARIO),
		/** Dia da contagem (AAAA-MM-DD, no fuso configurado em Alertas). */
		dia: z.iso.date(),
		/** Consumo do dia até a leitura que disparou o alerta, em kWh. */
		consumoKwh: z.number().finite().nonnegative(),
		/** Limite configurado na regra, em kWh. */
		limiteKwh: z.number().finite().positive(),
	}),
]);
