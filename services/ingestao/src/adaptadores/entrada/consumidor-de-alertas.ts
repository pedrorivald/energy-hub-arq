import type { TratadorDeEvento } from "@energyhub/mensageria";

/**
 * Adaptador de entrada: recebe `AlertaGerado` da fila do serviço (já validado e deduplicado pelo
 * pacote de mensageria) e repassa ao caso de uso.
 *
 * TODO(Larissa): caso de uso RegistrarAlerta: gravar o alerta no histórico uma única vez, para a
 * consulta de alertas por imóvel e medidor da API (RF09, RN04), na tabela `alertas` que a API
 * consulta (colunas em services/api/README.md).
 */
export const tratarAlertaGerado: TratadorDeEvento<"AlertaGerado"> = async (evento, { logger }) => {
	logger.info({ payload: evento.payload }, "evento recebido (esqueleto)");
};
