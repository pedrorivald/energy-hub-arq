import { randomUUID } from "node:crypto";
import type { Imovel } from "./modelos.js";
import type { RepositorioDeCadastros } from "./portas/repositorio-de-cadastros.js";

/** Caso de uso RF01: cadastra um imóvel. */
export class CadastrarImovel {
	constructor(
		private readonly cadastros: RepositorioDeCadastros,
		private readonly gerarId: () => string = randomUUID,
	) {}

	async executar(dados: { nome: string; endereco: string }): Promise<Imovel> {
		const imovel: Imovel = { imovelId: this.gerarId(), ...dados };
		await this.cadastros.salvarImovel(imovel);
		return imovel;
	}
}
