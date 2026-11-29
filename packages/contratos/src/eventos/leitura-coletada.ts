import { z } from "zod";
import { DataHora, Identificador } from "../comum.js";

/**
 * `LeituraColetada` v1 — um medidor inteligente realizou uma leitura de consumo.
 * Publicado por: Simulador (Medidores). Consumido por: Ingestão, Alertas, Otimização.
 */
export const LeituraColetadaV1 = z.object({
	medidorId: Identificador,
	/** Potência instantânea no momento da leitura, em watts (W). */
	potenciaW: z.number().finite().nonnegative(),
	/** Energia acumulada pelo medidor até o momento da leitura, em kWh. */
	energiaKwhAcumulada: z.number().finite().nonnegative(),
	/** Instante em que a leitura foi feita no medidor (pode diferir de `ocorridoEm` do envelope). */
	medidoEm: DataHora,
});
