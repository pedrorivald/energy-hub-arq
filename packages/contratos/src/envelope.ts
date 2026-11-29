import { randomUUID } from "node:crypto";
import { z } from "zod";
import { type Catalogo, catalogoDeEventos, type PayloadDe, type TipoDeEvento } from "./catalogo.js";
import { DataHora } from "./comum.js";

/**
 * Envelope comum a todos os eventos (seção 2.3 das specs).
 * - `eventId`: único por evento; base da idempotência (RN04).
 * - `correlationId`: igual em todos os eventos de um mesmo fluxo (ex.: leitura → alerta).
 */
export interface Envelope<T extends TipoDeEvento = TipoDeEvento> {
	eventId: string;
	tipo: T;
	versao: Catalogo[T]["versao"];
	ocorridoEm: string;
	correlationId: string;
	payload: PayloadDe<T>;
}

/** União discriminada (por `tipo`) de todos os eventos de domínio. */
export type EventoDeDominio = { [T in TipoDeEvento]: Envelope<T> }[TipoDeEvento];

/** Esquema do envelope sem conhecer o payload — primeira etapa da validação na entrada. */
export const EnvelopeGenerico = z.object({
	eventId: z.uuid(),
	tipo: z.string().min(1),
	versao: z.number().int().positive(),
	ocorridoEm: DataHora,
	correlationId: z.string().trim().min(1),
	payload: z.unknown(),
});

export class ErroDeContrato extends Error {
	override readonly name = "ErroDeContrato";

	constructor(
		mensagem: string,
		readonly tipo?: string,
		readonly detalhes?: readonly string[],
	) {
		super(mensagem);
	}
}

export interface OpcoesDeCriacao {
	/** Evento que causou este; propaga o `correlationId` do fluxo. */
	causadoPor?: Pick<Envelope, "correlationId">;
	/** `correlationId` explícito. Sem ele (e sem `causadoPor`), um novo fluxo começa com `correlationId = eventId`. */
	correlationId?: string;
	eventId?: string;
	ocorridoEm?: Date;
}

/**
 * Cria um envelope válido para publicação. Lança `ErroDeContrato` se o payload não respeitar
 * o esquema da versão atual — um produtor nunca publica um evento inválido.
 */
export function criarEvento<T extends TipoDeEvento>(
	tipo: T,
	payload: PayloadDe<T>,
	opcoes: OpcoesDeCriacao = {},
): Envelope<T> {
	const definicao = catalogoDeEventos[tipo];
	const resultado = definicao.payload.safeParse(payload);
	if (!resultado.success) {
		throw new ErroDeContrato(
			`Payload inválido para ${tipo}`,
			tipo,
			formatarProblemas(resultado.error),
		);
	}

	const eventId = opcoes.eventId ?? randomUUID();
	return {
		eventId,
		tipo,
		versao: definicao.versao,
		ocorridoEm: (opcoes.ocorridoEm ?? new Date()).toISOString(),
		correlationId: opcoes.causadoPor?.correlationId ?? opcoes.correlationId ?? eventId,
		payload: resultado.data as PayloadDe<T>,
	};
}

export type ResultadoDaValidacao =
	| { ok: true; evento: EventoDeDominio }
	| { ok: false; erro: ErroDeContrato };

/**
 * Valida um dado desconhecido (ex.: corpo de mensagem do broker) contra o catálogo:
 * envelope → tipo conhecido → versão suportada → payload. Nunca lança.
 */
export function validarEvento(dado: unknown): ResultadoDaValidacao {
	const envelope = EnvelopeGenerico.safeParse(dado);
	if (!envelope.success) {
		return falha("Envelope de evento inválido", undefined, formatarProblemas(envelope.error));
	}

	const { tipo, versao, payload } = envelope.data;
	if (!Object.hasOwn(catalogoDeEventos, tipo)) {
		return falha(`Tipo de evento desconhecido: ${tipo}`, tipo);
	}

	const definicao = catalogoDeEventos[tipo as TipoDeEvento];
	if (versao !== definicao.versao) {
		return falha(`Versão ${versao} de ${tipo} não suportada (esperada: ${definicao.versao})`, tipo);
	}

	const payloadValidado = definicao.payload.safeParse(payload);
	if (!payloadValidado.success) {
		return falha(`Payload inválido para ${tipo}`, tipo, formatarProblemas(payloadValidado.error));
	}

	return {
		ok: true,
		evento: { ...envelope.data, payload: payloadValidado.data } as EventoDeDominio,
	};
}

function falha(mensagem: string, tipo?: string, detalhes?: string[]): ResultadoDaValidacao {
	return { ok: false, erro: new ErroDeContrato(mensagem, tipo, detalhes) };
}

function formatarProblemas(erro: z.ZodError): string[] {
	return erro.issues.map((problema) => {
		const caminho = problema.path.join(".");
		return caminho ? `${caminho}: ${problema.message}` : problema.message;
	});
}
