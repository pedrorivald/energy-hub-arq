import { EXCHANGE_EVENTOS, routingKeyDe, type TipoDeEvento } from "@energyhub/contratos";

/** Exchange (`direct`) que recebe as mensagens mortas de todas as filas. */
export const EXCHANGE_MENSAGENS_MORTAS = "energyhub.mensagens-mortas";

/**
 * Tentativas de processamento de uma mensagem antes de ela ir para a fila de mensagens
 * mortas (DLQ). Contadas pelo consumidor; também usada como `x-delivery-limit` da fila, que
 * protege contra mensagens que derrubam o consumidor repetidamente (*poison messages*).
 */
export const LIMITE_DE_TENTATIVAS = 5;

export interface DefinicaoDeFila {
	/** Nome da fila no broker: `<servico>.<evento-em-kebab-case>`. */
	readonly nome: string;
	/** Serviço dono (único consumidor) da fila. */
	readonly servico: string;
	/** Eventos que chegam nesta fila (cada um vira um binding pela sua routing key). */
	readonly eventos: readonly TipoDeEvento[];
}

/**
 * Topologia de consumo: **uma fila durável por consumidor** (ADR 0004, RNF03). Cada serviço
 * recebe sua própria cópia do evento (fan-out pelo exchange `topic`).
 *
 * Adicionar um consumidor novo = adicionar uma entrada aqui. Produtores e demais
 * consumidores não mudam (checklist 3.7).
 */
export const filas = {
	ingestaoLeituras: {
		nome: "ingestao.leitura-coletada",
		servico: "ingestao",
		eventos: ["LeituraColetada"],
	},
	/** Os alertas gerados também vão para o histórico de consulta da Ingestão (RF09). */
	ingestaoAlertas: {
		nome: "ingestao.alerta-gerado",
		servico: "ingestao",
		eventos: ["AlertaGerado"],
	},
	/** Lista local de medidores cadastrados, para descartar leituras dos demais (RN05). */
	ingestaoMedidores: {
		nome: "ingestao.medidor-cadastrado",
		servico: "ingestao",
		eventos: ["MedidorCadastrado"],
	},
	alertasLeituras: {
		nome: "alertas.leitura-coletada",
		servico: "alertas",
		eventos: ["LeituraColetada"],
	},
	/** Alertas mantém uma cópia local das regras definidas na API (docs/04-modelo-c4.md, 4.7). */
	alertasRegras: {
		nome: "alertas.regra-alerta-definida",
		servico: "alertas",
		eventos: ["RegraAlertaDefinida"],
	},
	notificacaoAlertas: {
		nome: "notificacao.alerta-gerado",
		servico: "notificacao",
		eventos: ["AlertaGerado"],
	},
	otimizacaoLeituras: {
		nome: "otimizacao.leitura-coletada",
		servico: "otimizacao",
		eventos: ["LeituraColetada"],
	},
	simuladorComandos: {
		nome: "simulador.comando-dispositivo-emitido",
		servico: "simulador",
		eventos: ["ComandoDispositivoEmitido"],
	},
} as const satisfies Record<string, DefinicaoDeFila>;

export function nomeDaFilaDeMensagensMortas(fila: DefinicaoDeFila): string {
	return `${fila.nome}.dlq`;
}

/**
 * Argumentos da fila principal. Filas *quorum* são duráveis e replicáveis; mensagens
 * rejeitadas (ou que estouram o limite de entregas) vão para a DLQ da fila.
 */
export function argumentosDaFila(fila: DefinicaoDeFila): Record<string, unknown> {
	return {
		"x-queue-type": "quorum",
		"x-delivery-limit": LIMITE_DE_TENTATIVAS,
		"x-dead-letter-exchange": EXCHANGE_MENSAGENS_MORTAS,
		"x-dead-letter-routing-key": fila.nome,
	};
}

export interface Ligacao {
	exchange: string;
	fila: string;
	routingKey: string;
}

/** Bindings da fila principal (exchange de eventos) e da sua DLQ (exchange de mensagens mortas). */
export function ligacoesDaFila(fila: DefinicaoDeFila): Ligacao[] {
	return [
		...fila.eventos.map((tipo) => ({
			exchange: EXCHANGE_EVENTOS,
			fila: fila.nome,
			routingKey: routingKeyDe(tipo),
		})),
		{
			exchange: EXCHANGE_MENSAGENS_MORTAS,
			fila: nomeDaFilaDeMensagensMortas(fila),
			routingKey: fila.nome,
		},
	];
}
