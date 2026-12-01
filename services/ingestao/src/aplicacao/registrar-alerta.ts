import type { PayloadDe } from "@energyhub/contratos";
import type { RepositorioDoHistorico } from "./portas/repositorio-do-historico.js";

export class RegistrarAlerta {
	constructor(private readonly historico: RepositorioDoHistorico) {}

	async executar(payload: PayloadDe<"AlertaGerado">): Promise<void> {
		await this.historico.registrarAlerta(payload);
	}
}
