import type { RegraDeAlerta } from "../../dominio/regra-de-alerta.js";

/** Porta de saída: cópia local das regras, mantida a partir de `RegraAlertaDefinida`. */
export interface RepositorioDeRegras {
	ativasDoMedidor(medidorId: string): Promise<RegraDeAlerta[]>;
	/** Grava ou atualiza a regra (inclusive a desativação, com `ativa: false`). */
	salvar(regra: RegraDeAlerta): Promise<void>;
}
