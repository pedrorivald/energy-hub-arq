import type { RegraDeAlerta } from "../dominio/regra-de-alerta.js";
import type { RepositorioDeRegras } from "./portas/repositorio-de-regras.js";

/** Caso de uso: mantém a cópia local das regras (criadas, alteradas ou desativadas na API). */
export class SincronizarRegra {
	constructor(private readonly regras: RepositorioDeRegras) {}

	async executar(regra: RegraDeAlerta): Promise<void> {
		await this.regras.salvar(regra);
	}
}
