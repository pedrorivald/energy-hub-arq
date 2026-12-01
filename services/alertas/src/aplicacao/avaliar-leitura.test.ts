import { describe, expect, it } from "vitest";
import type { Alerta } from "../dominio/alerta.js";
import { EstadoDaRegra } from "../dominio/estado-da-regra.js";
import { Leitura } from "../dominio/leitura.js";
import { PoliticaDeRepeticao } from "../dominio/politica-de-repeticao.js";
import { RegraDeAlerta } from "../dominio/regra-de-alerta.js";
import { AvaliarLeitura } from "./avaliar-leitura.js";
import type { PublicadorDeAlertas } from "./portas/publicador-de-alertas.js";
import type { Relogio } from "./portas/relogio.js";
import type { RepositorioDeAlertas } from "./portas/repositorio-de-alertas.js";
import type { RepositorioDeRegras } from "./portas/repositorio-de-regras.js";
import { SincronizarRegra } from "./sincronizar-regra.js";

class RegrasEmMemoria implements RepositorioDeRegras {
	readonly regras = new Map<string, RegraDeAlerta>();
	async ativasDoMedidor(medidorId: string) {
		return [...this.regras.values()].filter((r) => r.medidorId === medidorId && r.ativa);
	}
	async salvar(regra: RegraDeAlerta) {
		this.regras.set(regra.regraId, regra);
	}
}

class AlertasEmMemoria implements RepositorioDeAlertas {
	readonly estados = new Map<string, EstadoDaRegra>();
	readonly alertas = new Map<string, Alerta>();
	falhar = false;
	async estadoDa(regraId: string) {
		return this.estados.get(regraId) ?? EstadoDaRegra.inicial(regraId);
	}
	async registrar(estado: EstadoDaRegra, alerta: Alerta | null) {
		if (this.falhar) throw new Error("banco indisponível");
		this.estados.set(estado.regraId, estado);
		if (alerta && !this.alertas.has(alerta.alertaId)) this.alertas.set(alerta.alertaId, alerta);
	}
}

class PublicadorEmMemoria implements PublicadorDeAlertas {
	readonly publicados: Array<{ alerta: Alerta; correlationId: string }> = [];
	async publicar(alerta: Alerta, correlationId: string) {
		this.publicados.push({ alerta, correlationId });
	}
}

function montar() {
	const regras = new RegrasEmMemoria();
	const alertas = new AlertasEmMemoria();
	const publicador = new PublicadorEmMemoria();
	let agora = new Date("2026-12-01T13:00:00.000Z");
	const relogio: Relogio = { agora: () => agora, diaDe: (d) => d.toISOString().slice(0, 10) };
	const avaliar = new AvaliarLeitura(
		regras,
		alertas,
		publicador,
		relogio,
		new PoliticaDeRepeticao(300_000),
	);
	const sincronizar = new SincronizarRegra(regras);
	const avancar = (ms: number) => {
		agora = new Date(agora.getTime() + ms);
	};
	return { regras, alertas, publicador, avaliar, sincronizar, avancar };
}

const regra = (ativa = true) =>
	new RegraDeAlerta("r1", "medidor-demo-2", "casa", "POTENCIA", 2000, ativa);
const pico = (iso: string) => new Leitura("medidor-demo-2", 2797, 12.4, new Date(iso));

describe("AvaliarLeitura", () => {
	it("publica o alerta no fluxo da leitura e grava estado e alerta", async () => {
		const { alertas, publicador, avaliar, sincronizar } = montar();
		await sincronizar.executar(regra());

		await avaliar.executar(pico("2026-12-01T13:00:00.000Z"), "corr-1");

		expect(publicador.publicados).toHaveLength(1);
		expect(publicador.publicados[0]).toMatchObject({
			correlationId: "corr-1",
			alerta: { regraId: "r1", imovelId: "casa", tipo: "POTENCIA", medido: 2797, limite: 2000 },
		});
		expect(alertas.alertas.size).toBe(1);
		expect(alertas.estados.get("r1")?.emViolacao).toBe(true);
	});

	it("não alerta de novo dentro da espera (RN03)", async () => {
		const { publicador, avaliar, sincronizar, avancar } = montar();
		await sincronizar.executar(regra());

		await avaliar.executar(pico("2026-12-01T13:00:00.000Z"), "corr-1");
		avancar(60_000);
		await avaliar.executar(pico("2026-12-01T13:01:00.000Z"), "corr-2");

		expect(publicador.publicados).toHaveLength(1);
	});

	it("regra desativada na API para de gerar alertas", async () => {
		const { publicador, avaliar, sincronizar } = montar();
		await sincronizar.executar(regra(false));

		await avaliar.executar(pico("2026-12-01T13:00:00.000Z"), "corr-1");

		expect(publicador.publicados).toHaveLength(0);
	});

	it("se a gravação falhar depois de publicar, a nova tentativa publica o mesmo alertaId", async () => {
		const { alertas, publicador, avaliar, sincronizar } = montar();
		await sincronizar.executar(regra());
		const leitura = pico("2026-12-01T13:00:00.000Z");

		alertas.falhar = true;
		await expect(avaliar.executar(leitura, "corr-1")).rejects.toThrow("banco indisponível");
		alertas.falhar = false;
		await avaliar.executar(leitura, "corr-1");

		const ids = publicador.publicados.map((p) => p.alerta.alertaId);
		expect(ids).toHaveLength(2);
		expect(ids[0]).toBe(ids[1]);
		expect(alertas.alertas.size).toBe(1);
	});
});
