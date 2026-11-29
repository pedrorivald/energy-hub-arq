import type { TratadorDeEvento } from "@energyhub/mensageria";

/**
 * Adaptador de entrada: recebe `LeituraColetada` da fila do serviço (já validado e deduplicado pelo
 * pacote de mensageria) e repassa ao caso de uso.
 *
 * TODO(Douglas): chamar o caso de uso AvaliarLeitura e publicar AlertaGerado (propagar correlationId com criarEvento(..., { causadoPor: evento })) (RF07, RF10, RN01, RN03, RN07).
 * Classes e nomes a seguir: diagrama de código (C4) em docs/04-modelo-c4.md, seção 4.5.
 */
export const tratarLeituraColetada: TratadorDeEvento<"LeituraColetada"> = async (
	evento,
	{ logger },
) => {
	logger.info({ payload: evento.payload }, "evento recebido (esqueleto)");
};
