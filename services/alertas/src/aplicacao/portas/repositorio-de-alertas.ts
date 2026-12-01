import type { Alerta } from "../../dominio/alerta.js";
import type { EstadoDaRegra } from "../../dominio/estado-da-regra.js";

/** Porta de saída: estado de cada regra e alertas gerados. */
export interface RepositorioDeAlertas {
	/** Estado gravado da regra, ou o estado inicial se ela nunca foi avaliada. */
	estadoDa(regraId: string): Promise<EstadoDaRegra>;
	/** Grava o novo estado e, se houver, o alerta, na mesma transação. Alerta repetido é ignorado. */
	registrar(estado: EstadoDaRegra, alerta: Alerta | null): Promise<void>;
}
