import { pino } from "pino";

export type Logger = pino.Logger;

export interface OpcoesLogger {
	/** Nível mínimo (`trace`, `debug`, `info`, `warn`, `error`, `fatal`). Padrão: `LOG_LEVEL` ou `info`. */
	nivel?: string;
	/** Saída legível para humanos (dev local). Padrão: `LOG_PRETTY=true`. Requer `pino-pretty` instalado. */
	legivel?: boolean;
}

/**
 * Cria o logger raiz de um serviço. Todas as linhas saem em JSON com o campo `servico`,
 * para que os logs de todos os containers possam ser filtrados e correlacionados.
 */
export function criarLogger(servico: string, opcoes: OpcoesLogger = {}): Logger {
	const nivel = opcoes.nivel ?? process.env.LOG_LEVEL ?? "info";
	const legivel = opcoes.legivel ?? process.env.LOG_PRETTY === "true";

	return pino({
		level: nivel,
		base: { servico },
		timestamp: pino.stdTimeFunctions.isoTime,
		formatters: {
			level: (label) => ({ level: label }),
		},
		...(legivel ? { transport: { target: "pino-pretty", options: { colorize: true } } } : {}),
	});
}

/** Campos do envelope de evento usados para correlacionar logs. */
export interface IdentificacaoDeEvento {
	eventId: string;
	correlationId: string;
	tipo: string;
}

/** Logger filho que carimba `eventId`, `correlationId` e `tipo` em todas as linhas (RNF05). */
export function loggerDoEvento(logger: Logger, evento: IdentificacaoDeEvento): Logger {
	return logger.child({
		eventId: evento.eventId,
		correlationId: evento.correlationId,
		tipo: evento.tipo,
	});
}
