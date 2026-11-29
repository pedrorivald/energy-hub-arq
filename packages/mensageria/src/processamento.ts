import { type Envelope, type TipoDeEvento, validarEvento } from "@energyhub/contratos";
import { type Logger, loggerDoEvento } from "@energyhub/observabilidade";
import type { RegistroDeEventosProcessados } from "./idempotencia.js";
import type { DefinicaoDeFila } from "./topologia.js";

/**
 * Resultado do processamento de uma mensagem:
 * - `confirmar`: processada (ou duplicada, já processada antes).
 * - `tentar-novamente`: falha possivelmente temporária (ex.: banco fora do ar).
 * - `rejeitar`: contrato inválido ou erro definitivo — não adianta tentar de novo.
 */
export type Desfecho = "confirmar" | "tentar-novamente" | "rejeitar";

/** O que o adaptador do broker faz com a mensagem. */
export type Passo = "ack" | "reagendar" | "mensagem-morta";

/**
 * Decide o destino da mensagem. Novas tentativas são contadas pelo próprio consumidor
 * (cabeçalho `x-tentativa`), porque no RabbitMQ 4 o `nack` com *requeue* não incrementa o
 * contador de entregas da fila quorum — devolver a mensagem geraria um laço infinito.
 */
export function proximoPasso(desfecho: Desfecho, tentativa: number, limite: number): Passo {
	if (desfecho === "confirmar") return "ack";
	if (desfecho === "tentar-novamente" && tentativa < limite) return "reagendar";
	return "mensagem-morta";
}

export interface ContextoDoTratador {
	/** Logger já carimbado com `eventId`, `correlationId` e `tipo`. */
	logger: Logger;
	/** Número desta tentativa de entrega (1 na primeira). */
	tentativa: number;
}

export type TratadorDeEvento<T extends TipoDeEvento> = (
	evento: Envelope<T>,
	contexto: ContextoDoTratador,
) => Promise<void>;

/**
 * Lançado por um tratador quando repetir não adianta (ex.: dado incoerente).
 * A mensagem vai direto para a DLQ, sem novas tentativas.
 */
export class ErroNaoRecuperavel extends Error {
	override readonly name = "ErroNaoRecuperavel";
}

export interface DependenciasDoProcessamento<F extends DefinicaoDeFila> {
	fila: F;
	tratar: TratadorDeEvento<F["eventos"][number]>;
	logger: Logger;
	registro?: RegistroDeEventosProcessados | undefined;
	/**
	 * `eventId`s sendo processados agora por este consumidor. Com *prefetch* > 1, duas cópias
	 * do mesmo evento podem chegar juntas; sem esta guarda, ambas passariam pela consulta ao
	 * registro antes de qualquer uma ser registrada.
	 */
	emAndamento?: Set<string> | undefined;
	tentativa: number;
}

/**
 * Processa o corpo de uma mensagem recebida, sem depender do RabbitMQ: decodifica, valida o
 * contrato (RNF04), descarta duplicatas (RN04), chama o tratador e decide o desfecho.
 */
export async function processarMensagem<F extends DefinicaoDeFila>(
	conteudo: Buffer,
	{
		fila,
		tratar,
		logger,
		registro,
		emAndamento = new Set(),
		tentativa,
	}: DependenciasDoProcessamento<F>,
): Promise<Desfecho> {
	const resultado = validarEvento(decodificar(conteudo));
	if (!resultado.ok) {
		logger.error(
			{ fila: fila.nome, erro: resultado.erro.message, detalhes: resultado.erro.detalhes },
			"mensagem fora do contrato enviada para a DLQ",
		);
		return "rejeitar";
	}

	const evento = resultado.evento;
	const log = loggerDoEvento(logger, evento).child({ fila: fila.nome, tentativa });

	if (!(fila.eventos as readonly TipoDeEvento[]).includes(evento.tipo)) {
		log.error("evento não esperado nesta fila enviado para a DLQ");
		return "rejeitar";
	}

	// Verificar e marcar sem `await` no meio: a guarda precisa ser atômica no event loop.
	if (emAndamento.has(evento.eventId)) {
		log.info("evento duplicado (em processamento) ignorado");
		return "confirmar";
	}
	emAndamento.add(evento.eventId);

	try {
		if (registro && (await registro.jaProcessado(evento.eventId))) {
			log.info("evento duplicado ignorado");
			return "confirmar";
		}
		await tratar(evento as Envelope<F["eventos"][number]>, { logger: log, tentativa });
		await registro?.registrar(evento.eventId);
		log.debug("evento processado");
		return "confirmar";
	} catch (erro) {
		if (erro instanceof ErroNaoRecuperavel) {
			log.error({ err: erro }, "falha não recuperável; evento enviado para a DLQ");
			return "rejeitar";
		}
		log.warn({ err: erro }, "falha ao processar evento");
		return "tentar-novamente";
	} finally {
		emAndamento.delete(evento.eventId);
	}
}

function decodificar(conteudo: Buffer): unknown {
	try {
		return JSON.parse(conteudo.toString("utf8"));
	} catch {
		return undefined;
	}
}
