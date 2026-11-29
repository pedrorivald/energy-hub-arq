import type { Medidor, RegraDeAlerta } from "../modelos.js";

/** Porta de publicação dos eventos de cadastro. Na implementação parcial: medidores e regras. */
export interface PublicadorDeCadastros {
	/** Publica `MedidorCadastrado` (a Ingestão descarta leituras de medidor não cadastrado, RN05). */
	publicarMedidor(medidor: Medidor): Promise<void>;
	/** Publica `RegraAlertaDefinida` (Alertas mantém uma cópia local das regras). */
	publicarRegra(regra: RegraDeAlerta): Promise<void>;
}
