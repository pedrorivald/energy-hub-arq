import { Conflito, NaoEncontrado } from "./erros.js";
import type { Medidor } from "./modelos.js";
import type { PublicadorDeCadastros } from "./portas/publicador-de-cadastros.js";
import type { RepositorioDeCadastros } from "./portas/repositorio-de-cadastros.js";
import { publicarCadastro } from "./publicacao.js";

export interface DadosDoMedidor {
	imovelId: string;
	/** Identificador do dispositivo, o mesmo que vem nas leituras. */
	medidorId: string;
	nome: string;
	essencial: boolean;
}

/**
 * Caso de uso RF02: cadastra um medidor em um imóvel e publica `MedidorCadastrado`, para que a
 * Ingestão passe a aceitar as leituras dele (RN05).
 *
 * Cadastrar de novo o mesmo medidor no mesmo imóvel atualiza os dados e publica o evento outra
 * vez; isso permite repetir a requisição quando a publicação falha.
 */
export class CadastrarMedidor {
	constructor(
		private readonly cadastros: RepositorioDeCadastros,
		private readonly publicador: PublicadorDeCadastros,
	) {}

	async executar(dados: DadosDoMedidor): Promise<{ medidor: Medidor; criado: boolean }> {
		if (!(await this.cadastros.imovel(dados.imovelId))) {
			throw new NaoEncontrado(`Imóvel ${dados.imovelId} não encontrado.`);
		}

		const existente = await this.cadastros.medidor(dados.medidorId);
		if (existente && existente.imovelId !== dados.imovelId) {
			// RN02: todo medidor pertence a exatamente um imóvel.
			throw new Conflito(
				`Medidor ${dados.medidorId} já está cadastrado no imóvel ${existente.imovelId}.`,
			);
		}

		const medidor: Medidor = { ...dados, ativo: true };
		await this.cadastros.salvarMedidor(medidor);
		await publicarCadastro(`O medidor ${medidor.medidorId}`, () =>
			this.publicador.publicarMedidor(medidor),
		);
		return { medidor, criado: !existente };
	}
}
