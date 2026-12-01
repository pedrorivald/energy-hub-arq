import type { TratadorDeEvento } from "@energyhub/mensageria";
import type { NotificarAlerta } from "../../aplicacao/notificar-alerta.js";

/**
 * Adaptador de entrada: recebe `AlertaGerado` da fila do serviço (já validado e deduplicado pelo
 * pacote de mensageria) e repassa ao caso de uso NotificarAlerta. Erros sobem para o broker, que
 * aplica as tentativas e a DLQ.
 */
export function criarConsumidorDeAlertas(
	notificarAlerta: NotificarAlerta,
): TratadorDeEvento<"AlertaGerado"> {
	return async (evento, { logger }) => {
		const { alertaId, tipo, medidorId } = evento.payload;
		const resultado = await notificarAlerta.executar(evento.payload);
		logger.info(
			{ alertaId, tipo, medidorId, resultado },
			resultado === "enviado" ? "e-mail de alerta enviado" : "alerta já notificado; ignorado",
		);
	};
}
