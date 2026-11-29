import {
	AlertaGeradoV1,
	DataHora,
	Identificador,
	MedidorCadastradoV1,
	RegraAlertaDefinidaV1,
} from "@energyhub/contratos";
import type { StaticDocumentSpec } from "@fastify/swagger";
import { z } from "zod";
import {
	DefinicaoDeRegra,
	FiltroDeAlertas,
	FiltroDeConsumo,
	NovoImovel,
	NovoMedidor,
} from "./esquemas.js";

/*
 * Documento OpenAPI da API, servido pelo Swagger UI em /docs. Os esquemas vêm dos mesmos zod que
 * validam as requisições (esquemas.ts) e dos contratos dos eventos; assim a documentação não
 * fica diferente do que a API aceita e devolve.
 */

const Imovel = NovoImovel.extend({
	imovelId: Identificador.describe("Identificador gerado pela API."),
});

const Leitura = z.object({
	medidorId: Identificador,
	potenciaW: z.number().describe("Potência instantânea, em W."),
	energiaKwhAcumulada: z.number().describe("Energia acumulada pelo medidor, em kWh."),
	medidoEm: DataHora,
});

const Consumo = z.object({
	medidorId: Identificador,
	de: DataHora,
	ate: DataHora,
	consumoKwh: z
		.number()
		.describe(
			"Energia consumida no período, em kWh: energia acumulada da última leitura menos a da primeira (RF05).",
		),
	potenciaMaximaW: z.number().nullable().describe("Maior potência do período (pico), em W."),
	quantidadeDeLeituras: z.number().int().describe("Total de leituras no período."),
	leituras: z.array(Leitura).describe("Leituras em ordem cronológica, no máximo `limite`."),
});

const Erro = z.object({
	erro: z.string().describe("Mensagem para o usuário."),
	detalhes: z.array(z.string()).optional().describe("Campos inválidos, nas respostas 400."),
});

/** Converte um esquema zod em JSON Schema (draft 2020-12, o do OpenAPI 3.1), sem ruído. */
function jsonSchema(esquema: z.ZodType, io: "input" | "output" = "output") {
	const { $schema: _, ...resto } = z.toJSONSchema(esquema, { io, target: "draft-2020-12" });
	return limpar(resto) as Record<string, unknown>;
}

/** Remove a regex que o zod gera para datas (o `format` já diz) e os limites de inteiro seguro. */
function limpar(valor: unknown): unknown {
	if (Array.isArray(valor)) return valor.map(limpar);
	if (!valor || typeof valor !== "object") return valor;
	const objeto = Object.fromEntries(
		Object.entries(valor).map(([chave, item]) => [chave, limpar(item)]),
	);
	if (objeto.format === "date-time" || objeto.format === "date") delete objeto.pattern;
	if (objeto.maximum === Number.MAX_SAFE_INTEGER) delete objeto.maximum;
	if (objeto.minimum === Number.MIN_SAFE_INTEGER) delete objeto.minimum;
	return objeto;
}

const ref = (nome: string) => ({ $ref: `#/components/schemas/${nome}` });
const lista = (nome: string) => ({ type: "array", items: ref(nome) });

const resposta = (descricao: string, schema?: object) => ({
	description: descricao,
	...(schema ? { content: { "application/json": { schema } } } : {}),
});

const ERROS = {
	400: "Dados inválidos.",
	404: "Não encontrado.",
	409: "O medidor já está cadastrado em outro imóvel (RN02).",
	503: "Cadastro gravado, mas o evento não chegou ao broker. Repita a mesma requisição.",
} as const;

function erros(...codigos: Array<keyof typeof ERROS | "503-historico">) {
	return Object.fromEntries(
		codigos.map((codigo) =>
			codigo === "503-historico"
				? ["503", resposta("O histórico gravado pela Ingestão ainda não existe.", ref("Erro"))]
				: [String(codigo), resposta(ERROS[codigo], ref("Erro"))],
		),
	);
}

const corpo = (nome: string, examples: Record<string, { summary: string; value: unknown }>) => ({
	required: true,
	content: { "application/json": { schema: ref(nome), examples } },
});

const parametroDeCaminho = (name: string, description: string) => ({
	name,
	in: "path",
	required: true,
	description,
	schema: { type: "string" },
});

const IMOVEL = parametroDeCaminho("imovelId", "Identificador do imóvel.");
const MEDIDOR = parametroDeCaminho("medidorId", "Identificador do medidor (do dispositivo).");
const REGRA = parametroDeCaminho("regraId", "Identificador da regra.");

/** Um parâmetro de query para cada campo do esquema de filtro. */
function parametrosDeConsulta(esquema: z.ZodType) {
	const { properties = {} } = jsonSchema(esquema, "input") as {
		properties?: Record<string, { description?: string }>;
	};
	return Object.entries(properties).map(([name, { description, ...schema }]) => ({
		name,
		in: "query",
		required: false,
		description,
		schema,
	}));
}

const EXEMPLOS_DE_REGRA = {
	potencia: { summary: "Potência acima de 2.000 W", value: { tipo: "POTENCIA", limiteW: 2000 } },
	consumoDiario: {
		summary: "Consumo do dia acima de 10 kWh",
		value: { tipo: "CONSUMO_DIARIO", limiteKwh: 10 },
	},
};

export function documentoOpenApi(): StaticDocumentSpec["document"] {
	const documento = {
		openapi: "3.1.0",
		info: {
			title: "EnergyHub: API de Gestão e Consulta",
			version: "0.1.0",
			description: [
				"Cadastros (imóveis, medidores e regras de alerta) e consultas (consumo e alertas) do EnergyHub.",
				"",
				"- Cadastrar um medidor publica `MedidorCadastrado`; criar, alterar ou desativar uma regra publica `RegraAlertaDefinida`.",
				"- O consumo de um período é a diferença da energia acumulada, e não a soma das potências.",
				"- As consultas leem o histórico gravado pela Ingestão e respondem 503 enquanto ele não existe.",
				"- Na implementação parcial não há autenticação.",
			].join("\n"),
		},
		tags: [
			{
				name: "Gestão",
				description: "Imóveis, medidores e regras de alerta (RF01, RF02, RF06, RF10).",
			},
			{ name: "Consulta", description: "Consumo por período e histórico de alertas (RF05, RF09)." },
			{ name: "Operação", description: "Saúde do serviço." },
		],
		paths: {
			"/imoveis": {
				post: {
					tags: ["Gestão"],
					operationId: "cadastrarImovel",
					summary: "Cadastra um imóvel (RF01)",
					requestBody: corpo("NovoImovel", {
						casa: { summary: "Uma casa", value: { nome: "Casa", endereco: "Rua A, 1" } },
					}),
					responses: { 201: resposta("Imóvel criado.", ref("Imovel")), ...erros(400) },
				},
				get: {
					tags: ["Gestão"],
					operationId: "listarImoveis",
					summary: "Lista os imóveis",
					responses: { 200: resposta("Imóveis cadastrados.", lista("Imovel")) },
				},
			},
			"/imoveis/{imovelId}": {
				get: {
					tags: ["Gestão"],
					operationId: "buscarImovel",
					summary: "Busca um imóvel",
					parameters: [IMOVEL],
					responses: { 200: resposta("O imóvel.", ref("Imovel")), ...erros(404) },
				},
			},
			"/imoveis/{imovelId}/medidores": {
				post: {
					tags: ["Gestão"],
					operationId: "cadastrarMedidor",
					summary: "Cadastra um medidor no imóvel (RF02) e publica MedidorCadastrado",
					description:
						"O `medidorId` é o identificador do dispositivo. Cadastrar de novo o mesmo medidor no mesmo imóvel atualiza os dados e publica o evento outra vez.",
					parameters: [IMOVEL],
					requestBody: corpo("NovoMedidor", {
						arCondicionado: {
							summary: "Ar-condicionado (carga não essencial)",
							value: { medidorId: "medidor-demo-2", nome: "Ar-condicionado", essencial: false },
						},
					}),
					responses: {
						201: resposta("Medidor criado.", ref("Medidor")),
						200: resposta("Medidor já existia neste imóvel e foi atualizado.", ref("Medidor")),
						...erros(400, 404, 409, 503),
					},
				},
				get: {
					tags: ["Gestão"],
					operationId: "listarMedidores",
					summary: "Lista os medidores do imóvel",
					parameters: [IMOVEL],
					responses: { 200: resposta("Medidores do imóvel.", lista("Medidor")), ...erros(404) },
				},
			},
			"/medidores/{medidorId}/regras": {
				post: {
					tags: ["Gestão"],
					operationId: "criarRegra",
					summary: "Cria uma regra de alerta (RF06, RF10) e publica RegraAlertaDefinida",
					description:
						"O `tipo` define a unidade do limite: `POTENCIA` usa `limiteW` (W) e `CONSUMO_DIARIO` usa `limiteKwh` (kWh).",
					parameters: [MEDIDOR],
					requestBody: corpo("DefinicaoDeRegra", EXEMPLOS_DE_REGRA),
					responses: {
						201: resposta("Regra criada.", ref("Regra")),
						...erros(400, 404, 503),
					},
				},
				get: {
					tags: ["Gestão"],
					operationId: "listarRegras",
					summary: "Lista as regras do medidor",
					parameters: [MEDIDOR],
					responses: { 200: resposta("Regras do medidor.", lista("Regra")), ...erros(404) },
				},
			},
			"/regras/{regraId}": {
				put: {
					tags: ["Gestão"],
					operationId: "alterarRegra",
					summary: "Altera o tipo e o limite de uma regra (e a reativa)",
					parameters: [REGRA],
					requestBody: corpo("DefinicaoDeRegra", EXEMPLOS_DE_REGRA),
					responses: {
						200: resposta("Regra alterada.", ref("Regra")),
						...erros(400, 404, 503),
					},
				},
				delete: {
					tags: ["Gestão"],
					operationId: "desativarRegra",
					summary: "Desativa uma regra",
					parameters: [REGRA],
					responses: {
						200: resposta("Regra desativada (`ativa: false`).", ref("Regra")),
						...erros(404, 503),
					},
				},
			},
			"/medidores/{medidorId}/consumo": {
				get: {
					tags: ["Consulta"],
					operationId: "consultarConsumo",
					summary: "Consumo e leituras do medidor no período (RF05)",
					parameters: [MEDIDOR, ...parametrosDeConsulta(FiltroDeConsumo)],
					responses: {
						200: resposta("Consumo do período.", ref("Consumo")),
						...erros(400, 404, "503-historico"),
					},
				},
			},
			"/alertas": {
				get: {
					tags: ["Consulta"],
					operationId: "consultarAlertas",
					summary: "Histórico de alertas por imóvel ou medidor (RF09)",
					description: "Informe `imovelId` ou `medidorId`. Os mais recentes vêm primeiro.",
					parameters: parametrosDeConsulta(FiltroDeAlertas),
					responses: {
						200: resposta("Alertas, mais recentes primeiro.", lista("Alerta")),
						...erros(400, "503-historico"),
					},
				},
			},
			"/health": {
				get: {
					tags: ["Operação"],
					operationId: "health",
					summary: "Healthcheck",
					responses: {
						200: resposta("Serviço no ar.", {
							type: "object",
							properties: { status: { const: "ok" } },
						}),
					},
				},
			},
		},
		components: {
			schemas: {
				NovoImovel: jsonSchema(NovoImovel, "input"),
				Imovel: jsonSchema(Imovel),
				NovoMedidor: jsonSchema(NovoMedidor, "input"),
				Medidor: jsonSchema(MedidorCadastradoV1),
				DefinicaoDeRegra: jsonSchema(DefinicaoDeRegra, "input"),
				Regra: jsonSchema(RegraAlertaDefinidaV1),
				Consumo: jsonSchema(Consumo),
				Alerta: jsonSchema(AlertaGeradoV1),
				Erro: jsonSchema(Erro),
			},
		},
	};
	return documento as unknown as StaticDocumentSpec["document"];
}
