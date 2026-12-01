import { type DadosRegraDeAlerta, RegraDeAlerta } from "../dominio/regra-de-alerta.js";
import type { RepositorioDeRegras } from "./portas/repositorio-de-regras.js";

export class SincronizarRegra {
	constructor(private readonly repositorioDeRegras: RepositorioDeRegras) {}

	async executar(dados: DadosRegraDeAlerta): Promise<void> {
		const regra = new RegraDeAlerta(dados);
		await this.repositorioDeRegras.salvar(regra);
	}
}
