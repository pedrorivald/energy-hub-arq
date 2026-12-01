import type { PayloadDe } from "@energyhub/contratos";
import type { RepositorioDeMedidores } from "./portas/repositorio-de-medidores.js";

export class SincronizarMedidor {
	constructor(private readonly medidores: RepositorioDeMedidores) {}

	async executar(payload: PayloadDe<"MedidorCadastrado">): Promise<void> {
		await this.medidores.salvarMedidor({
			medidorId: payload.medidorId,
			imovelId: payload.imovelId,
			ativo: payload.ativo,
		});
	}
}
