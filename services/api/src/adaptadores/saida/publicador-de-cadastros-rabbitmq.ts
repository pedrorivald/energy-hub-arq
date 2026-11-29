import { criarEvento } from "@energyhub/contratos";
import type { Broker } from "@energyhub/mensageria";
import type { Medidor, RegraDeAlerta } from "../../aplicacao/modelos.js";
import type { PublicadorDeCadastros } from "../../aplicacao/portas/publicador-de-cadastros.js";

/** Implementa a porta PublicadorDeCadastros: publica com confirmação do broker. */
export class PublicadorDeCadastrosRabbitMQ implements PublicadorDeCadastros {
	constructor(private readonly broker: Broker) {}

	async publicarMedidor(medidor: Medidor): Promise<void> {
		await this.broker.publicar(criarEvento("MedidorCadastrado", medidor));
	}

	async publicarRegra(regra: RegraDeAlerta): Promise<void> {
		await this.broker.publicar(criarEvento("RegraAlertaDefinida", regra));
	}
}
