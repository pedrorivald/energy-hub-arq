import { z } from "zod";
import { Identificador } from "../comum.js";

/** Tipos de regra de alerta: potência instantânea (RF06) ou consumo do dia (RF10). */
export const TipoDeRegra = z.enum(["POTENCIA", "CONSUMO_DIARIO"]);

const camposDaRegra = {
	regraId: Identificador,
	medidorId: Identificador,
	/** Imóvel do medidor (RN02); segue no alerta para a Notificação achar o responsável. */
	imovelId: Identificador,
	ativa: z.boolean(),
};

/**
 * `RegraAlertaDefinida` v1 — o usuário criou ou alterou uma regra de alerta de um medidor.
 * Alertas mantém uma cópia local das regras a partir deste evento (docs/04-modelo-c4.md, 4.7).
 * Publicado por: API. Consumido por: Alertas.
 */
export const RegraAlertaDefinidaV1 = z.discriminatedUnion("tipo", [
	z.object({
		...camposDaRegra,
		tipo: z.literal(TipoDeRegra.enum.POTENCIA),
		/** Limite de potência instantânea, em watts (W). Deve ser > 0 (RF06, RN01). */
		limiteW: z.number().finite().positive(),
	}),
	z.object({
		...camposDaRegra,
		tipo: z.literal(TipoDeRegra.enum.CONSUMO_DIARIO),
		/** Limite de consumo do dia, em kWh. Deve ser > 0 (RF10, RN07). */
		limiteKwh: z.number().finite().positive(),
	}),
]);
