import { Alerta } from "../dominio/alerta.js";
import type { Leitura } from "../dominio/leitura.js";
import type { PoliticaDeRepeticao } from "../dominio/politica-de-repeticao.js";
import type { PublicadorDeAlertas } from "./portas/publicador-de-alertas.js";
import type { Relogio } from "./portas/relogio.js";
import type { RepositorioDeAlertas } from "./portas/repositorio-de-alertas.js";
import type { RepositorioDeRegras } from "./portas/repositorio-de-regras.js";

/** Caso de uso RF07/RF10: avalia uma leitura contra as regras ativas do medidor. */
export class AvaliarLeitura {
	constructor(
		private readonly regras: RepositorioDeRegras,
		private readonly alertas: RepositorioDeAlertas,
		private readonly publicador: PublicadorDeAlertas,
		private readonly relogio: Relogio,
		private readonly politica: PoliticaDeRepeticao,
	) {}

	async executar(leitura: Leitura, correlationId: string): Promise<void> {
		const regras = await this.regras.ativasDoMedidor(leitura.medidorId);
		if (regras.length === 0) return;

		const dia = this.relogio.diaDe(leitura.medidoEm);
		const agora = this.relogio.agora();
		for (const regra of regras) {
			const estado = (await this.alertas.estadoDa(regra.regraId)).noDia(dia, leitura);
			const violou = regra.violadaPor(leitura, estado);
			const decisao = this.politica.decidir(regra, estado, violou, agora);
			const alerta = decisao.alertar ? Alerta.gerar(regra, estado, leitura, agora) : null;

			// Publica antes de gravar: se a gravação falhar, a nova tentativa publica o mesmo
			// `alertaId`, que Ingestão e Notificação ignoram. Gravar antes perderia o alerta.
			if (alerta) await this.publicador.publicar(alerta, correlationId);
			await this.alertas.registrar(decisao.proximoEstado, alerta);
		}
	}
}
