import { randomUUID } from "node:crypto";
import { Alerta } from "../dominio/alerta.js";
import { EstadoDaRegra } from "../dominio/estado-da-regra.js";
import type { Leitura } from "../dominio/leitura.js";
import type { PoliticaDeRepeticao } from "../dominio/politica-de-repeticao.js";
import type { EventoOrigem, PublicadorDeAlertas } from "./portas/publicador-de-alertas.js";
import type { Relogio } from "./portas/relogio.js";
import type { RepositorioDeRegras } from "./portas/repositorio-de-regras.js";
import type { UnidadeDeTrabalho } from "./portas/unidade-de-trabalho.js";

export class AvaliarLeitura {
	constructor(
		private readonly repositorioDeRegras: RepositorioDeRegras,
		private readonly unidadeDeTrabalho: UnidadeDeTrabalho,
		private readonly publicadorDeAlertas: PublicadorDeAlertas,
		private readonly politicaDeRepeticao: PoliticaDeRepeticao,
		private readonly relogio: Relogio,
		private readonly gerarId: () => string = randomUUID,
	) {}

	async executar(
		leitura: Leitura,
		correlationId: string,
		eventoOrigem?: EventoOrigem,
	): Promise<Alerta[]> {
		const regras = await this.repositorioDeRegras.buscarAtivasPorMedidor(leitura.medidorId);

		if (regras.length === 0) {
			return [];
		}

		const dia = this.relogio.diaDe(leitura.ocorridoEm);
		const alertasGerados: Alerta[] = [];
		const origem: EventoOrigem = eventoOrigem ?? {
			eventId: correlationId,
			correlationId,
		};

		for (const regra of regras) {
			if (!regra.ativa) {
				continue;
			}

			const estadoAtual =
				(await this.repositorioDeRegras.buscarEstado(regra.id)) ?? EstadoDaRegra.inicial(regra.id);

			const decisao = this.politicaDeRepeticao.decidir(regra, leitura, estadoAtual, dia);

			const estadoComDia = estadoAtual.noDia(dia, leitura.energiaAcumuladaKwh);
			const alerta = decisao.deveAlertar
				? Alerta.gerar({
						id: this.gerarId(),
						regra,
						leitura,
						estado: estadoComDia,
						dia,
					})
				: null;

			await this.unidadeDeTrabalho.executar(async ({ regras: txRegras, alertas: txAlertas }) => {
				await txRegras.salvarEstado(decisao.novoEstado);
				if (alerta) {
					await txAlertas.salvar(alerta);
				}
			});

			if (alerta) {
				await this.publicadorDeAlertas.publicar(alerta, origem);
				alertasGerados.push(alerta);
			}
		}

		return alertasGerados;
	}
}
