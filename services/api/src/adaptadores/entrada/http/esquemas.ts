import { DataHora, Identificador } from "@energyhub/contratos";
import { z } from "zod";

// Mensagens de validação em português nas respostas da API.
z.config(z.locales.pt());

// As descrições (`describe`) aparecem na documentação OpenAPI (openapi.ts).
const Texto = z.string().trim().min(1);
const Limite = z.number().finite().positive();

export const NovoImovel = z.object({
	nome: Texto.describe("Nome do imóvel."),
	endereco: Texto.describe("Endereço ou identificação do imóvel."),
});

export const NovoMedidor = z.object({
	medidorId: Identificador.describe("Identificador do dispositivo, o mesmo que vem nas leituras."),
	nome: Texto.describe("Equipamento ou circuito medido."),
	essencial: z.boolean().describe("Carga essencial nunca recebe comandos de otimização (RN06)."),
});

export const DefinicaoDeRegra = z.discriminatedUnion("tipo", [
	z.object({
		tipo: z.literal("POTENCIA"),
		limiteW: Limite.describe("Limite de potência instantânea, em W (RF06, RN01)."),
	}),
	z.object({
		tipo: z.literal("CONSUMO_DIARIO"),
		limiteKwh: Limite.describe("Limite de consumo do dia, em kWh (RF10, RN07)."),
	}),
]);

export const ParametrosDoImovel = z.object({ imovelId: Identificador });
export const ParametrosDoMedidor = z.object({ medidorId: Identificador });
export const ParametrosDaRegra = z.object({ regraId: Identificador });

const Data = DataHora.transform((texto) => new Date(texto));

export const FiltroDeConsumo = z.object({
	de: Data.optional().describe(
		"Início do período (ISO-8601 com fuso). Padrão: 24 h antes de `ate`.",
	),
	ate: Data.optional().describe("Fim do período, exclusivo (ISO-8601 com fuso). Padrão: agora."),
	limite: z.coerce
		.number()
		.int()
		.min(1)
		.max(5000)
		.default(500)
		.describe("Máximo de leituras devolvidas."),
});

export const FiltroDeAlertas = z.object({
	imovelId: Identificador.optional().describe("Filtra pelo imóvel. Informe este ou `medidorId`."),
	medidorId: Identificador.optional().describe("Filtra pelo medidor. Informe este ou `imovelId`."),
	de: Data.optional().describe("Alertas gerados a partir deste instante (ISO-8601 com fuso)."),
	ate: Data.optional().describe("Alertas gerados antes deste instante (ISO-8601 com fuso)."),
	limite: z.coerce
		.number()
		.int()
		.min(1)
		.max(1000)
		.default(100)
		.describe("Máximo de alertas devolvidos."),
});
