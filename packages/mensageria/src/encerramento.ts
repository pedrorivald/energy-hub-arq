import type { Logger } from "@energyhub/observabilidade";

/**
 * Registra tarefas de encerramento gracioso para SIGINT/SIGTERM (Ctrl+C, `docker stop`).
 * As tarefas rodam em ordem; o processo termina ao final (ou após `limiteMs`).
 */
export function aoEncerrar(
	logger: Logger,
	tarefas: Array<() => Promise<unknown> | unknown>,
	limiteMs = 10_000,
): void {
	let encerrando = false;
	const encerrar = async (sinal: NodeJS.Signals) => {
		if (encerrando) return;
		encerrando = true;
		logger.info({ sinal }, "encerrando");
		setTimeout(() => process.exit(1), limiteMs).unref();
		for (const tarefa of tarefas) {
			try {
				await tarefa();
			} catch (erro) {
				logger.error({ err: erro }, "falha em tarefa de encerramento");
			}
		}
		process.exit();
	};
	process.once("SIGINT", encerrar);
	process.once("SIGTERM", encerrar);
}
