import type { TratadorDeEvento } from "@energyhub/mensageria";

/**
 * Adaptador de entrada: recebe `AlertaGerado` da fila do serviço (já validado e deduplicado pelo
 * pacote de mensageria) e repassa ao caso de uso.
 *
 * TODO(Luiz): caso de uso NotificarAlerta: enviar o e-mail de alerta via SMTP uma única vez (RF08).
 * O texto depende do `tipo`: POTENCIA traz `potenciaW` e `limiteW` (W); CONSUMO_DIARIO traz `dia`,
 * `consumoKwh` e `limiteKwh` (kWh). Componentes: C3 da Notificação em docs/04-modelo-c4.md.
 */
export const tratarAlertaGerado: TratadorDeEvento<"AlertaGerado"> = async (evento, { logger }) => {
	logger.info({ payload: evento.payload }, "evento recebido (esqueleto)");
};
