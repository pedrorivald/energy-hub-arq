import { LeituraColetadaV1 } from "@energyhub/contratos";
import { describe, expect, it } from "vitest";
import { type EstadoDoMedidor, estadoInicial, gerarLeitura } from "./gerar-leitura.js";
import { PERFIS_PADRAO, type PerfilDeConsumo } from "./perfis.js";

const agora = new Date("2026-11-17T14:00:00.000Z");
const umaHora = 3_600_000;
const picos = PERFIS_PADRAO.picos as PerfilDeConsumo;
const normal = PERFIS_PADRAO.normal as PerfilDeConsumo;

const estado = (perfil: PerfilDeConsumo, energiaKwhAcumulada = 10): EstadoDoMedidor => ({
	medidorId: "m1",
	perfil,
	energiaKwhAcumulada,
	leiturasDePicoRestantes: 0,
});

/** Sequência fixa de "números aleatórios", para testes determinísticos. */
const sequencia = (...valores: number[]) => {
	let i = 0;
	return () => valores[i++ % valores.length] as number;
};

describe("gerarLeitura (RF03)", () => {
	it("produz um payload válido pelo contrato LeituraColetada", () => {
		const { leitura } = gerarLeitura(estado(picos), 5000, agora);

		expect(LeituraColetadaV1.safeParse(leitura).success).toBe(true);
	});

	it("acumula energia proporcional à potência e ao intervalo", () => {
		// sem pico (0,5 >= 0,1); fator 0,85 + 0,5 * 0,3 = 1,0 → 800 W por 1 h = 0,8 kWh
		const { leitura, estado: proximo } = gerarLeitura(estado(picos), umaHora, agora, () => 0.5);

		expect(leitura.potenciaW).toBe(800);
		expect(leitura.energiaKwhAcumulada).toBeCloseTo(10.8);
		expect(proximo.energiaKwhAcumulada).toBe(leitura.energiaKwhAcumulada);
	});

	it("mantém o pico pela duração do perfil e depois volta à base", () => {
		// 1ª leitura: 0,05 < 0,1 inicia o pico; as demais usam 0,5 (fator 1,0)
		const aleatorio = sequencia(0.05, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5);
		let atual = estado(picos);
		const potencias: number[] = [];
		for (let i = 0; i < 4; i++) {
			const resultado = gerarLeitura(atual, 5000, agora, aleatorio);
			potencias.push(resultado.leitura.potenciaW);
			atual = resultado.estado;
		}

		expect(potencias).toEqual([3000, 3000, 3000, 800]);
	});

	it("nunca gera pico no perfil normal", () => {
		const { leitura } = gerarLeitura(estado(normal), 5000, agora, () => 0);

		expect(leitura.potenciaW).toBe(680); // 800 W com a variação mínima de -15%
	});
});

describe("estadoInicial", () => {
	it("nunca diminui o acumulado ao reiniciar o simulador", () => {
		const antes = estadoInicial("m1", picos, agora);
		// Uma hora de consumo no máximo do perfil, gerada a partir do estado inicial.
		const { estado: depois } = gerarLeitura(antes, umaHora, agora, sequencia(0, 1));
		const reinicio = estadoInicial("m1", picos, new Date(agora.getTime() + umaHora));

		expect(reinicio.energiaKwhAcumulada).toBeGreaterThanOrEqual(depois.energiaKwhAcumulada);
	});
});
