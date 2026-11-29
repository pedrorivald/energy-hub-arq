import { z } from "zod";
import { Identificador } from "../comum.js";

export const AcaoDeComando = z.enum(["DESLIGAR", "REDUZIR"]);

/**
 * `ComandoDispositivoEmitido` v1 *(fora da implementação parcial: RF12/RF13)* — a Otimização decidiu atuar sobre
 * uma carga não essencial no horário de ponta (RN06).
 * Publicado por: Otimização. Consumido por: Simulador (Medidores).
 */
export const ComandoDispositivoEmitidoV1 = z.object({
	medidorId: Identificador,
	acao: AcaoDeComando,
	motivo: z.string().trim().min(1),
});
