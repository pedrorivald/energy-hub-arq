import type { TratadorDeEvento } from "@energyhub/mensageria";

/**
 * Adaptador de entrada: recebe `MedidorCadastrado` da fila do serviço (já validado e deduplicado
 * pelo pacote de mensageria) e repassa ao caso de uso.
 *
 * TODO(Larissa): caso de uso SincronizarMedidor: gravar ou atualizar o medidor na lista local de
 * medidores cadastrados, usada pelo RegistrarLeitura para descartar leituras (RN05). Medidor com
 * `ativo: false` passa a ser tratado como não cadastrado.
 */
export const tratarMedidorCadastrado: TratadorDeEvento<"MedidorCadastrado"> = async (
	evento,
	{ logger },
) => {
	logger.info({ payload: evento.payload }, "evento recebido (esqueleto)");
};
