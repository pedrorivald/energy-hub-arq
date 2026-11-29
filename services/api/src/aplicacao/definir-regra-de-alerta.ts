import { randomUUID } from "node:crypto";
import { NaoEncontrado, RequisicaoInvalida } from "./erros.js";
import type { DefinicaoDeRegra, RegraDeAlerta } from "./modelos.js";
import type { PublicadorDeCadastros } from "./portas/publicador-de-cadastros.js";
import type { RepositorioDeCadastros } from "./portas/repositorio-de-cadastros.js";
import { publicarCadastro } from "./publicacao.js";

/**
 * Caso de uso RF06/RF10: cria, altera ou desativa uma regra de alerta de um medidor e publica
 * `RegraAlertaDefinida`. Alertas mantém uma cópia local das regras a partir desse evento.
 *
 * Tipos: POTENCIA, com limite em W (RN01); CONSUMO_DIARIO, com limite em kWh (RN07).
 */
export class DefinirRegraDeAlerta {
	constructor(
		private readonly cadastros: RepositorioDeCadastros,
		private readonly publicador: PublicadorDeCadastros,
		private readonly gerarId: () => string = randomUUID,
	) {}

	async criar(medidorId: string, definicao: DefinicaoDeRegra): Promise<RegraDeAlerta> {
		const medidor = await this.cadastros.medidor(medidorId);
		if (!medidor) throw new NaoEncontrado(`Medidor ${medidorId} não encontrado.`);
		if (!medidor.ativo) throw new RequisicaoInvalida(`Medidor ${medidorId} está desativado.`);

		return this.salvar({
			...definicao,
			regraId: this.gerarId(),
			medidorId,
			imovelId: medidor.imovelId,
			ativa: true,
		});
	}

	/** Troca o tipo e o limite de uma regra existente e a reativa, se estava desativada. */
	async alterar(regraId: string, definicao: DefinicaoDeRegra): Promise<RegraDeAlerta> {
		const { medidorId, imovelId } = await this.existente(regraId);
		return this.salvar({ ...definicao, regraId, medidorId, imovelId, ativa: true });
	}

	async desativar(regraId: string): Promise<RegraDeAlerta> {
		const regra = await this.existente(regraId);
		return this.salvar({ ...regra, ativa: false });
	}

	private async existente(regraId: string): Promise<RegraDeAlerta> {
		const regra = await this.cadastros.regra(regraId);
		if (!regra) throw new NaoEncontrado(`Regra ${regraId} não encontrada.`);
		return regra;
	}

	private async salvar(regra: RegraDeAlerta): Promise<RegraDeAlerta> {
		await this.cadastros.salvarRegra(regra);
		await publicarCadastro(`A regra ${regra.regraId}`, () => this.publicador.publicarRegra(regra));
		return regra;
	}
}
