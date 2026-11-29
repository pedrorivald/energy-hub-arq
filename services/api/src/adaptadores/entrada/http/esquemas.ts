import { DataHora, Identificador } from "@energyhub/contratos";
import { z } from "zod";

// Mensagens de validação em português nas respostas da API.
z.config(z.locales.pt());

const Texto = z.string().trim().min(1);
const Limite = z.number().finite().positive();

export const NovoImovel = z.object({ nome: Texto, endereco: Texto });

export const NovoMedidor = z.object({
	/** Identificador do dispositivo, o mesmo que vem nas leituras. */
	medidorId: Identificador,
	nome: Texto,
	essencial: z.boolean(),
});

export const DefinicaoDeRegra = z.discriminatedUnion("tipo", [
	z.object({ tipo: z.literal("POTENCIA"), limiteW: Limite }),
	z.object({ tipo: z.literal("CONSUMO_DIARIO"), limiteKwh: Limite }),
]);

export const ParametrosDoImovel = z.object({ imovelId: Identificador });
export const ParametrosDoMedidor = z.object({ medidorId: Identificador });
export const ParametrosDaRegra = z.object({ regraId: Identificador });

const Data = DataHora.transform((texto) => new Date(texto));

export const FiltroDeConsumo = z.object({
	de: Data.optional(),
	ate: Data.optional(),
	limite: z.coerce.number().int().min(1).max(5000).default(500),
});

export const FiltroDeAlertas = z.object({
	imovelId: Identificador.optional(),
	medidorId: Identificador.optional(),
	de: Data.optional(),
	ate: Data.optional(),
	limite: z.coerce.number().int().min(1).max(1000).default(100),
});
