import { NaoEncontrado } from "./erros.js";
import type { Imovel, Medidor, RegraDeAlerta } from "./modelos.js";
import type { RepositorioDeCadastros } from "./portas/repositorio-de-cadastros.js";

/** Consultas simples aos cadastros: imóveis, medidores de um imóvel e regras de um medidor. */
export class ConsultarCadastros {
	constructor(private readonly cadastros: RepositorioDeCadastros) {}

	imoveis(): Promise<Imovel[]> {
		return this.cadastros.imoveis();
	}

	async imovel(imovelId: string): Promise<Imovel> {
		const imovel = await this.cadastros.imovel(imovelId);
		if (!imovel) throw new NaoEncontrado(`Imóvel ${imovelId} não encontrado.`);
		return imovel;
	}

	async medidoresDoImovel(imovelId: string): Promise<Medidor[]> {
		await this.imovel(imovelId);
		return this.cadastros.medidoresDoImovel(imovelId);
	}

	async regrasDoMedidor(medidorId: string): Promise<RegraDeAlerta[]> {
		if (!(await this.cadastros.medidor(medidorId))) {
			throw new NaoEncontrado(`Medidor ${medidorId} não encontrado.`);
		}
		return this.cadastros.regrasDoMedidor(medidorId);
	}
}
