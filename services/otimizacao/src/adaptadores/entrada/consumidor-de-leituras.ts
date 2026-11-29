import type { TratadorDeEvento } from "@energyhub/mensageria";

/**
 * Adaptador de entrada: recebe `LeituraColetada` da fila do serviço (já validado e deduplicado pelo
 * pacote de mensageria) e só registra a leitura em log.
 *
 * A Otimização (RF11 a RF13) aparece nos diagramas C4, mas fica fora da implementação parcial
 * (docs/04-modelo-c4.md, 4.6).
 */
export const tratarLeituraColetada: TratadorDeEvento<"LeituraColetada"> = async (
	evento,
	{ logger },
) => {
	logger.info({ payload: evento.payload }, "evento recebido (esqueleto)");
};
