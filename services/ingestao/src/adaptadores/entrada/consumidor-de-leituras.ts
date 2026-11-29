import type { TratadorDeEvento } from "@energyhub/mensageria";

/**
 * Adaptador de entrada: recebe `LeituraColetada` da fila do serviço (já validado e deduplicado pelo
 * pacote de mensageria) e repassa ao caso de uso.
 *
 * TODO(Larissa): caso de uso RegistrarLeitura (RF04, RN04, RN05). Se o medidor não estiver na lista
 * local de medidores ativos (mantida por SincronizarMedidor), descartar a leitura e registrar em
 * log com `logger.warn`; senão, gravar no histórico uma única vez, na tabela `leituras` que a API
 * consulta (colunas em services/api/README.md). Componentes: C3 da Ingestão em docs/04-modelo-c4.md.
 */
export const tratarLeituraColetada: TratadorDeEvento<"LeituraColetada"> = async (
	evento,
	{ logger },
) => {
	logger.info({ payload: evento.payload }, "evento recebido (esqueleto)");
};
