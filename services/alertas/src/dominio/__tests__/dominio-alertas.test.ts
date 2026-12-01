import { describe, expect, it } from "vitest";
import { Alerta } from "../alerta.js";
import { EstadoDaRegra } from "../estado-da-regra.js";
import { Leitura } from "../leitura.js";
import { PoliticaDeRepeticao } from "../politica-de-repeticao.js";
import { RegraDeAlerta } from "../regra-de-alerta.js";

describe("Domínio de Alertas (RN01, RN03, RN07)", () => {
	it("RN01 e RN03: alerta no primeiro pico, suprime por 5 min, reenvia após 5 min ou após normalizar", () => {
		const regra = new RegraDeAlerta({
			id: "regra-pot-1",
			imovelId: "imovel-1",
			medidorId: "medidor-demo-2",
			tipo: "POTENCIA",
			limiteW: 2000,
			ativa: true,
		});
		const politica = new PoliticaDeRepeticao(300_000);
		let estado = EstadoDaRegra.inicial(regra.id);

		const passos = [
			{ min: 0, potenciaW: 800, esperadoAlertar: false },
			{ min: 1, potenciaW: 3000, esperadoAlertar: true },
			{ min: 3, potenciaW: 3100, esperadoAlertar: false },
			{ min: 5, potenciaW: 2900, esperadoAlertar: false },
			{ min: 6, potenciaW: 2800, esperadoAlertar: true },
			{ min: 7, potenciaW: 900, esperadoAlertar: false },
			{ min: 8, potenciaW: 2500, esperadoAlertar: true },
		];

		for (const passo of passos) {
			const leitura = new Leitura({
				medidorId: "medidor-demo-2",
				potenciaW: passo.potenciaW,
				energiaAcumuladaKwh: 10,
				ocorridoEm: new Date(Date.UTC(2026, 11, 1, 12, passo.min, 0)),
			});

			const decisao = politica.decidir(regra, leitura, estado, "2026-12-01");
			expect(decisao.deveAlertar).toBe(passo.esperadoAlertar);
			estado = decisao.novoEstado;
		}
	});

	it("RN07: calcula consumo diário pela diferença da primeira leitura do dia e alerta no máximo uma vez por dia", () => {
		const regra = new RegraDeAlerta({
			id: "regra-consumo-1",
			imovelId: "imovel-1",
			medidorId: "medidor-demo-1",
			tipo: "CONSUMO_DIARIO",
			limiteKwh: 2.0,
			ativa: true,
		});
		const politica = new PoliticaDeRepeticao();
		let estado = EstadoDaRegra.inicial(regra.id);

		const l1 = new Leitura({
			medidorId: "medidor-demo-1",
			potenciaW: 500,
			energiaAcumuladaKwh: 100.0,
			ocorridoEm: "2026-12-01T10:00:00Z",
		});
		const d1 = politica.decidir(regra, l1, estado, "2026-12-01");
		expect(d1.deveAlertar).toBe(false);
		estado = d1.novoEstado;

		const l2 = new Leitura({
			medidorId: "medidor-demo-1",
			potenciaW: 500,
			energiaAcumuladaKwh: 101.5,
			ocorridoEm: "2026-12-01T14:00:00Z",
		});
		const d2 = politica.decidir(regra, l2, estado, "2026-12-01");
		expect(d2.deveAlertar).toBe(false);
		estado = d2.novoEstado;

		const l3 = new Leitura({
			medidorId: "medidor-demo-1",
			potenciaW: 500,
			energiaAcumuladaKwh: 102.3,
			ocorridoEm: "2026-12-01T18:00:00Z",
		});
		const d3 = politica.decidir(regra, l3, estado, "2026-12-01");
		expect(d3.deveAlertar).toBe(true);
		const alerta = Alerta.gerar({
			id: "alerta-1",
			regra,
			leitura: l3,
			estado: estado.noDia("2026-12-01", l3.energiaAcumuladaKwh),
			dia: "2026-12-01",
		});
		expect(alerta.consumoKwh).toBe(2.3);
		expect(alerta.limiteKwh).toBe(2.0);
		estado = d3.novoEstado;

		const l4 = new Leitura({
			medidorId: "medidor-demo-1",
			potenciaW: 500,
			energiaAcumuladaKwh: 103.5,
			ocorridoEm: "2026-12-01T21:00:00Z",
		});
		const d4 = politica.decidir(regra, l4, estado, "2026-12-01");
		expect(d4.deveAlertar).toBe(false);
		estado = d4.novoEstado;

		const l5 = new Leitura({
			medidorId: "medidor-demo-1",
			potenciaW: 500,
			energiaAcumuladaKwh: 104.0,
			ocorridoEm: "2026-12-02T09:00:00Z",
		});
		estado = politica.decidir(regra, l5, estado, "2026-12-02").novoEstado;

		const l6 = new Leitura({
			medidorId: "medidor-demo-1",
			potenciaW: 500,
			energiaAcumuladaKwh: 106.2,
			ocorridoEm: "2026-12-02T15:00:00Z",
		});
		const d6 = politica.decidir(regra, l6, estado, "2026-12-02");
		expect(d6.deveAlertar).toBe(true);
	});

	it("ignora regra inativa (ativa: false)", () => {
		const regra = new RegraDeAlerta({
			id: "regra-inativa",
			imovelId: "imovel-1",
			medidorId: "medidor-demo-2",
			tipo: "POTENCIA",
			limiteW: 1000,
			ativa: false,
		});
		const politica = new PoliticaDeRepeticao();
		const leitura = new Leitura({
			medidorId: "medidor-demo-2",
			potenciaW: 5000,
			energiaAcumuladaKwh: 1,
			ocorridoEm: "2026-12-01T12:00:00Z",
		});

		const decisao = politica.decidir(regra, leitura, EstadoDaRegra.inicial(regra.id), "2026-12-01");
		expect(decisao.deveAlertar).toBe(false);
		expect(decisao.motivo).toBe("REGRA_INATIVA");
	});
});
