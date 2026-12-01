import { describe, expect, it } from "vitest";
import type { Alerta } from "../../dominio/alerta.js";
import type { EstadoDaRegra } from "../../dominio/estado-da-regra.js";
import { Leitura } from "../../dominio/leitura.js";
import { PoliticaDeRepeticao } from "../../dominio/politica-de-repeticao.js";
import type { RegraDeAlerta } from "../../dominio/regra-de-alerta.js";
import { AvaliarLeitura } from "../avaliar-leitura.js";
import type { EventoOrigem, PublicadorDeAlertas } from "../portas/publicador-de-alertas.js";
import type { Relogio } from "../portas/relogio.js";
import type { RepositorioDeAlertas } from "../portas/repositorio-de-alertas.js";
import type { RepositorioDeRegras } from "../portas/repositorio-de-regras.js";
import type { UnidadeDeTrabalho } from "../portas/unidade-de-trabalho.js";
import { SincronizarRegra } from "../sincronizar-regra.js";

class RepositorioDeRegrasEmMemoria implements RepositorioDeRegras {
	readonly regras = new Map<string, RegraDeAlerta>();
	readonly estados = new Map<string, EstadoDaRegra>();

	async salvar(regra: RegraDeAlerta): Promise<void> {
		this.regras.set(regra.id, regra);
	}

	async buscarAtivasPorMedidor(medidorId: string): Promise<RegraDeAlerta[]> {
		return [...this.regras.values()].filter((r) => r.medidorId === medidorId && r.ativa);
	}

	async buscarEstado(regraId: string): Promise<EstadoDaRegra | null> {
		return this.estados.get(regraId) ?? null;
	}

	async salvarEstado(estado: EstadoDaRegra): Promise<void> {
		this.estados.set(estado.regraId, estado);
	}
}

class RepositorioDeAlertasEmMemoria implements RepositorioDeAlertas {
	readonly alertas: Alerta[] = [];

	async salvar(alerta: Alerta): Promise<void> {
		if (!this.alertas.some((a) => a.id === alerta.id)) {
			this.alertas.push(alerta);
		}
	}
}

class PublicadorEmMemoria implements PublicadorDeAlertas {
	readonly publicados: Array<{ alerta: Alerta; causadoPor: EventoOrigem }> = [];

	async publicar(alerta: Alerta, causadoPor: EventoOrigem): Promise<void> {
		this.publicados.push({ alerta, causadoPor });
	}
}

describe("AvaliarLeitura e SincronizarRegra", () => {
	it("avalia leitura, persiste estado e alerta na mesma transação e propaga correlationId", async () => {
		const repoRegras = new RepositorioDeRegrasEmMemoria();
		const repoAlertas = new RepositorioDeAlertasEmMemoria();
		const publicador = new PublicadorEmMemoria();
		const uow: UnidadeDeTrabalho = {
			executar: (trabalho) => trabalho({ regras: repoRegras, alertas: repoAlertas }),
		};
		const relogio: Relogio = {
			agora: () => new Date("2026-12-01T12:00:00Z"),
			diaDe: () => "2026-12-01",
		};

		const sincronizar = new SincronizarRegra(repoRegras);
		const avaliar = new AvaliarLeitura(
			repoRegras,
			uow,
			publicador,
			new PoliticaDeRepeticao(300_000),
			relogio,
			() => "alerta-uuid-1",
		);

		await sincronizar.executar({
			id: "regra-1",
			imovelId: "imovel-1",
			medidorId: "medidor-demo-2",
			tipo: "POTENCIA",
			limiteW: 2000,
			ativa: true,
		});

		const leitura = new Leitura({
			medidorId: "medidor-demo-2",
			potenciaW: 3050,
			energiaAcumuladaKwh: 12.4,
			ocorridoEm: "2026-12-01T12:00:00Z",
		});

		const gerados = await avaliar.executar(leitura, "corr-123", {
			eventId: "evt-leitura-1",
			correlationId: "corr-123",
		});

		expect(gerados).toHaveLength(1);
		expect(repoAlertas.alertas).toHaveLength(1);
		expect(repoRegras.estados.get("regra-1")?.emViolacao).toBe(true);
		expect(publicador.publicados[0]?.causadoPor.correlationId).toBe("corr-123");

		await sincronizar.executar({
			id: "regra-1",
			imovelId: "imovel-1",
			medidorId: "medidor-demo-2",
			tipo: "POTENCIA",
			limiteW: 2000,
			ativa: false,
		});

		const leituraDepoisDesativada = new Leitura({
			medidorId: "medidor-demo-2",
			potenciaW: 3500,
			energiaAcumuladaKwh: 12.6,
			ocorridoEm: "2026-12-01T12:10:00Z",
		});

		const geradosDepois = await avaliar.executar(leituraDepoisDesativada, "corr-124");
		expect(geradosDepois).toHaveLength(0);
	});
});
