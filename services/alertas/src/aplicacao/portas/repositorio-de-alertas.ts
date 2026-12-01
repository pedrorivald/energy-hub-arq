import type { Alerta } from "../../dominio/alerta.js";

export interface RepositorioDeAlertas {
	salvar(alerta: Alerta): Promise<void>;
}
