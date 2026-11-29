import type { TratadorDeEvento } from "@energyhub/mensageria";

/**
 * Adaptador de entrada: recebe `RegraAlertaDefinida` da fila do serviço (já validado e deduplicado
 * pelo pacote de mensageria) e repassa ao caso de uso.
 *
 * TODO(Douglas): chamar o caso de uso SincronizarRegra para criar, alterar ou desativar a cópia
 * local da regra (RF06; componente "Consumidor de Regras" do C3 em docs/04-modelo-c4.md).
 */
export const tratarRegraAlertaDefinida: TratadorDeEvento<"RegraAlertaDefinida"> = async (
	evento,
	{ logger },
) => {
	logger.info({ payload: evento.payload }, "evento recebido (esqueleto)");
};
