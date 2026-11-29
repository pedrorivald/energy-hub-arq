import { z } from "zod";
import { Identificador } from "../comum.js";

/**
 * `MedidorCadastrado` v1 — o usuário cadastrou ou alterou um medidor de um imóvel (RF02, RN02).
 * A Ingestão mantém a lista de medidores cadastrados e descarta leituras dos demais (RN05).
 * Publicado por: API. Consumido por: Ingestão.
 */
export const MedidorCadastradoV1 = z.object({
	medidorId: Identificador,
	imovelId: Identificador,
	/** Equipamento ou circuito medido (ex.: "Ar-condicionado da sala"). */
	nome: z.string().trim().min(1),
	/** Carga essencial nunca recebe comandos de otimização (RN06). */
	essencial: z.boolean(),
	/** Medidor desativado volta a ser tratado como não cadastrado (RN05). */
	ativo: z.boolean(),
});
