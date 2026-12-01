import type { RepositorioDeAlertas } from "./repositorio-de-alertas.js";
import type { RepositorioDeRegras } from "./repositorio-de-regras.js";

export interface ContextoTransacional {
	regras: RepositorioDeRegras;
	alertas: RepositorioDeAlertas;
}

export interface UnidadeDeTrabalho {
	executar<T>(trabalho: (ctx: ContextoTransacional) => Promise<T>): Promise<T>;
}
