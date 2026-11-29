import { setTimeout as esperar } from "node:timers/promises";
import {
	type Envelope,
	EXCHANGE_EVENTOS,
	routingKeyDe,
	type TipoDeEvento,
	validarEvento,
} from "@energyhub/contratos";
import type { Logger } from "@energyhub/observabilidade";
import amqp, {
	type Channel,
	type ChannelModel,
	type ConfirmChannel,
	type ConsumeMessage,
} from "amqplib";
import type { RegistroDeEventosProcessados } from "./idempotencia.js";
import {
	type Desfecho,
	processarMensagem,
	proximoPasso,
	type TratadorDeEvento,
} from "./processamento.js";
import {
	argumentosDaFila,
	type DefinicaoDeFila,
	EXCHANGE_MENSAGENS_MORTAS,
	LIMITE_DE_TENTATIVAS,
	ligacoesDaFila,
	nomeDaFilaDeMensagensMortas,
} from "./topologia.js";

export interface OpcoesDeConexao {
	/** Ex.: `amqp://energyhub:energyhub@localhost:5672`. */
	url: string;
	logger: Logger;
	/** Tentativas de conexão inicial (o broker pode ainda estar subindo). Padrão: 30. */
	tentativas?: number;
	/** Intervalo entre tentativas, em ms. Padrão: 2000. */
	intervaloMs?: number;
	/**
	 * Chamado se a conexão cair inesperadamente. Padrão: encerra o processo com código 1 para
	 * que o orquestrador (Docker `restart`) suba o serviço de novo — mensagens não confirmadas
	 * voltam para a fila e são reentregues.
	 */
	aoPerderConexao?: (erro?: Error) => void;
}

export interface OpcoesDeConsumo {
	/** Mensagens em processamento simultâneo por consumidor. Padrão: 10. */
	prefetch?: number;
	/** Porta de idempotência; sem ela o tratador deve ser idempotente por conta própria. */
	registro?: RegistroDeEventosProcessados;
	/** Espera antes da tentativa N+1 = `atrasoBaseMs * N` (backoff linear). Padrão: 1000. */
	atrasoBaseMs?: number;
}

/** Cabeçalho com o número da tentativa de processamento (1 na publicação original). */
const CABECALHO_TENTATIVA = "x-tentativa";

/**
 * Fachada sobre o RabbitMQ usada pelos serviços. Fica na camada de **adaptadores**: casos de
 * uso e domínio devem depender de portas próprias, nunca deste pacote (ADR 0002).
 */
export class Broker {
	private encerrando = false;
	private readonly canaisDeConsumo: Channel[] = [];

	private constructor(
		private readonly conexao: ChannelModel,
		private readonly canalDePublicacao: ConfirmChannel,
		private readonly logger: Logger,
	) {}

	static async conectar(opcoes: OpcoesDeConexao): Promise<Broker> {
		const { logger, tentativas = 30, intervaloMs = 2000 } = opcoes;
		const conexao = await conectarComRetentativa(opcoes.url, logger, tentativas, intervaloMs);

		const canalDePublicacao = await conexao.createConfirmChannel();
		await canalDePublicacao.assertExchange(EXCHANGE_EVENTOS, "topic", { durable: true });

		const broker = new Broker(conexao, canalDePublicacao, logger);
		const aoPerderConexao =
			opcoes.aoPerderConexao ??
			(() => {
				process.exitCode = 1;
				process.kill(process.pid, "SIGTERM");
			});

		conexao.on("error", (erro) => logger.error({ err: erro }, "erro na conexão com o broker"));
		conexao.on("close", (erro?: Error) => {
			if (broker.encerrando) return;
			logger.fatal({ err: erro }, "conexão com o broker perdida");
			aoPerderConexao(erro);
		});

		logger.info("conectado ao broker");
		return broker;
	}

	/**
	 * Publica um evento no exchange de eventos e aguarda a confirmação do broker
	 * (*publisher confirm*). Mensagens são persistentes. O produtor não sabe quem consome.
	 */
	async publicar<T extends TipoDeEvento>(evento: Envelope<T>): Promise<void> {
		const validacao = validarEvento(evento);
		if (!validacao.ok) throw validacao.erro;

		await this.confirmar((callback) =>
			this.canalDePublicacao.publish(
				EXCHANGE_EVENTOS,
				routingKeyDe(evento.tipo),
				Buffer.from(JSON.stringify(evento)),
				{
					persistent: true,
					contentType: "application/json",
					messageId: evento.eventId,
					correlationId: evento.correlationId,
					type: evento.tipo,
					timestamp: Math.floor(Date.parse(evento.ocorridoEm) / 1000),
					headers: { versao: evento.versao },
				},
				callback,
			),
		);

		this.logger.debug(
			{ eventId: evento.eventId, correlationId: evento.correlationId, tipo: evento.tipo },
			"evento publicado",
		);
	}

	/**
	 * Consome a fila do serviço com *ack* manual. Cada mensagem é validada contra o contrato,
	 * deduplicada pelo `eventId` e entregue ao tratador. Falhas temporárias são reagendadas
	 * (até `LIMITE_DE_TENTATIVAS`, com backoff); depois disso, ou em erro definitivo, a mensagem
	 * vai para a DLQ da fila.
	 */
	async consumir<F extends DefinicaoDeFila>(
		fila: F,
		tratar: TratadorDeEvento<F["eventos"][number]>,
		opcoes: OpcoesDeConsumo = {},
	): Promise<void> {
		const canal = await this.conexao.createChannel();
		this.canaisDeConsumo.push(canal);
		await declararFila(canal, fila);
		await canal.prefetch(opcoes.prefetch ?? 10);

		const logger = this.logger.child({ fila: fila.nome });
		const atrasoBaseMs = opcoes.atrasoBaseMs ?? 1000;
		const emAndamento = new Set<string>();

		const finalizar = async (mensagem: ConsumeMessage, tentativa: number, desfecho: Desfecho) => {
			const passo = proximoPasso(desfecho, tentativa, LIMITE_DE_TENTATIVAS);
			if (passo === "ack") return canal.ack(mensagem);
			if (passo === "mensagem-morta") {
				if (desfecho === "tentar-novamente") {
					logger.error({ tentativa }, "tentativas esgotadas; mensagem enviada para a DLQ");
				}
				return canal.nack(mensagem, false, false);
			}
			await esperar(atrasoBaseMs * tentativa);
			await this.reagendar(fila, mensagem, tentativa + 1);
			canal.ack(mensagem);
		};

		await canal.consume(
			fila.nome,
			(mensagem) => {
				if (!mensagem) {
					logger.warn("consumo cancelado pelo broker");
					return;
				}
				const tentativa = Number(mensagem.properties.headers?.[CABECALHO_TENTATIVA] ?? 1);
				void processarMensagem(mensagem.content, {
					fila,
					tratar,
					logger: this.logger,
					registro: opcoes.registro,
					emAndamento,
					tentativa,
				})
					.catch((erro: unknown): Desfecho => {
						logger.error({ err: erro }, "erro inesperado no processamento");
						return "tentar-novamente";
					})
					.then((desfecho) => finalizar(mensagem, tentativa, desfecho))
					.catch((erro: unknown) => {
						// Canal/conexão fechados no meio do caminho: a mensagem não confirmada volta
						// para a fila e o broker a entrega de novo.
						logger.warn({ err: erro }, "não foi possível finalizar a mensagem");
					});
			},
			{ noAck: false },
		);

		logger.info({ eventos: fila.eventos }, "consumindo fila");
	}

	/** Republica a mensagem no fim da própria fila, com o contador de tentativas incrementado. */
	private async reagendar(
		fila: DefinicaoDeFila,
		mensagem: ConsumeMessage,
		tentativa: number,
	): Promise<void> {
		const { properties } = mensagem;
		await this.confirmar((callback) =>
			this.canalDePublicacao.sendToQueue(
				fila.nome,
				mensagem.content,
				{
					persistent: true,
					contentType: properties.contentType,
					messageId: properties.messageId,
					correlationId: properties.correlationId,
					type: properties.type,
					timestamp: properties.timestamp,
					headers: { ...properties.headers, [CABECALHO_TENTATIVA]: tentativa },
				},
				callback,
			),
		);
	}

	private confirmar(publicar: (callback: (erro: unknown) => void) => void): Promise<void> {
		return new Promise((resolver, rejeitar) => {
			publicar((erro) => (erro ? rejeitar(erro) : resolver()));
		});
	}

	/** Declara exchanges, filas, DLQs e bindings (idempotente). */
	async declararTopologia(filasParaDeclarar: readonly DefinicaoDeFila[]): Promise<void> {
		const canal = await this.conexao.createChannel();
		try {
			for (const fila of filasParaDeclarar) {
				await declararFila(canal, fila);
				this.logger.info({ fila: fila.nome, eventos: fila.eventos }, "fila declarada");
			}
		} finally {
			await canal.close();
		}
	}

	/** Encerramento gracioso: mensagens não confirmadas voltam para a fila. */
	async fechar(): Promise<void> {
		if (this.encerrando) return;
		this.encerrando = true;
		for (const canal of this.canaisDeConsumo) {
			await canal.close().catch(() => undefined);
		}
		await this.canalDePublicacao.close().catch(() => undefined);
		await this.conexao.close().catch(() => undefined);
		this.logger.info("conexão com o broker encerrada");
	}
}

async function declararFila(canal: Channel, fila: DefinicaoDeFila): Promise<void> {
	await canal.assertExchange(EXCHANGE_EVENTOS, "topic", { durable: true });
	await canal.assertExchange(EXCHANGE_MENSAGENS_MORTAS, "direct", { durable: true });
	await canal.assertQueue(fila.nome, { durable: true, arguments: argumentosDaFila(fila) });
	await canal.assertQueue(nomeDaFilaDeMensagensMortas(fila), {
		durable: true,
		arguments: { "x-queue-type": "quorum" },
	});
	for (const { exchange, fila: nome, routingKey } of ligacoesDaFila(fila)) {
		await canal.bindQueue(nome, exchange, routingKey);
	}
}

async function conectarComRetentativa(
	url: string,
	logger: Logger,
	tentativas: number,
	intervaloMs: number,
): Promise<ChannelModel> {
	for (let tentativa = 1; ; tentativa++) {
		try {
			return await amqp.connect(url);
		} catch (erro) {
			if (tentativa >= tentativas) throw erro;
			logger.warn(
				{ tentativa, de: tentativas, erro: (erro as Error).message },
				"broker indisponível; tentando novamente",
			);
			await esperar(intervaloMs);
		}
	}
}
