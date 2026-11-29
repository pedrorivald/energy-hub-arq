import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import { type FastifyBaseLogger, type FastifyInstance, fastify } from "fastify";
import { ZodError } from "zod";
import {
	Conflito,
	EventoNaoPublicado,
	HistoricoIndisponivel,
	NaoEncontrado,
	RequisicaoInvalida,
} from "../../../aplicacao/erros.js";
import { documentoOpenApi } from "./openapi.js";
import { type CasosDeConsulta, registrarRotasDeConsulta } from "./rotas-de-consulta.js";
import { type CasosDeGestao, registrarRotasDeGestao } from "./rotas-de-gestao.js";

export type CasosDeUso = CasosDeGestao & CasosDeConsulta;

const STATUS_POR_ERRO = new Map<new (...args: never[]) => Error, number>([
	[RequisicaoInvalida, 400],
	[NaoEncontrado, 404],
	[Conflito, 409],
	[EventoNaoPublicado, 503],
	[HistoricoIndisponivel, 503],
]);

/**
 * Adaptador de entrada HTTP da API (REST, JSON). Valida a entrada com zod, chama os casos de
 * uso e traduz os erros deles em status HTTP. Respostas de erro: `{ erro, detalhes? }`.
 * Documentação OpenAPI no Swagger UI em `/docs` (o JSON em `/docs/json`).
 *
 * Na implementação parcial não há autenticação (docs/04-modelo-c4.md, 4.6).
 */
export function criarServidor(
	casos: CasosDeUso,
	opcoes: { logger?: FastifyBaseLogger } = {},
): FastifyInstance {
	const app = fastify({ loggerInstance: opcoes.logger });

	app.register(swagger, { mode: "static", specification: { document: documentoOpenApi() } });
	app.register(swaggerUi, { routePrefix: "/docs" });

	app.get("/health", () => ({ status: "ok" }));
	registrarRotasDeGestao(app, casos);
	registrarRotasDeConsulta(app, casos);

	app.setNotFoundHandler((_requisicao, resposta) =>
		resposta.status(404).send({ erro: "Rota não encontrada." }),
	);

	app.setErrorHandler((erro, requisicao, resposta) => {
		if (erro instanceof ZodError) {
			return resposta.status(400).send({
				erro: "Requisição inválida.",
				detalhes: erro.issues.map((p) => `${p.path.join(".") || "corpo"}: ${p.message}`),
			});
		}
		for (const [tipo, status] of STATUS_POR_ERRO) {
			if (erro instanceof tipo) {
				if (status >= 500) requisicao.log.error({ err: erro }, erro.message);
				return resposta.status(status).send({ erro: erro.message });
			}
		}
		// Erros do próprio Fastify com status de cliente (ex.: JSON malformado).
		if (ehErroDeCliente(erro)) return resposta.status(erro.statusCode).send({ erro: erro.message });
		requisicao.log.error({ err: erro }, "erro inesperado");
		return resposta.status(500).send({ erro: "Erro interno." });
	});

	return app;
}

function ehErroDeCliente(erro: unknown): erro is Error & { statusCode: number } {
	return (
		erro instanceof Error &&
		"statusCode" in erro &&
		typeof erro.statusCode === "number" &&
		erro.statusCode < 500
	);
}
