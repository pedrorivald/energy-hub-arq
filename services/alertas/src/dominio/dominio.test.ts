import { describe, expect, it } from "vitest";
import { Alerta } from "./alerta.js";
import { EstadoDaRegra } from "./estado-da-regra.js";
import { Leitura } from "./leitura.js";
import { PoliticaDeRepeticao } from "./politica-de-repeticao.js";
import { RegraDeAlerta } from "./regra-de-alerta.js";

const DIA = "2026-12-01";
const hora = (hhmm: string) => new Date(`${DIA}T${hhmm}:00.000Z`);
const leitura = (hhmm: string, potenciaW: number, energiaKwhAcumulada = 0) =>
	new Leitura("medidor-demo-2", potenciaW, energiaKwhAcumulada, hora(hhmm));

/** Aplica o fluxo de AvaliarLeitura sobre uma sequência de leituras e devolve se cada uma alertou. */
function avaliar(regra: RegraDeAlerta, leituras: Leitura[]): boolean[] {
	const politica = new PoliticaDeRepeticao(300_000);
	let estado = EstadoDaRegra.inicial(regra.regraId);
	return leituras.map((l) => {
		const noDia = estado.noDia(l.medidoEm.toISOString().slice(0, 10), l);
		const decisao = politica.decidir(regra, noDia, regra.violadaPor(l, noDia), l.medidoEm);
		estado = decisao.proximoEstado;
		return decisao.alertar;
	});
}

describe("RN01 e RN03: potência", () => {
	const regra = new RegraDeAlerta("r-pot", "medidor-demo-2", "casa", "POTENCIA", 2000, true);

	it("segue a tabela de exemplo da RN03 (docs/apresentacao/c4-codigo.md)", () => {
		const tabela: Array<[string, number, boolean]> = [
			["10:00", 2500, true], // primeira violação
			["10:01", 2600, false], // dentro da espera de 5 min
			["10:02", 1500, false], // voltou ao normal
			["10:03", 2400, true], // voltou ao normal e violou de novo
			["10:04", 2100, false], // dentro da espera do alerta das 10:03
			["10:05", 2200, false],
			["10:06", 2300, false],
			["10:07", 2400, false],
			["10:08", 2300, true], // ainda violando, mas a espera terminou
		];

		const alertou = avaliar(
			regra,
			tabela.map(([hora, w]) => leitura(hora, w)),
		);

		expect(alertou).toEqual(tabela.map(([, , esperado]) => esperado));
	});

	it("não viola no limite exato (só acima dele)", () => {
		const estado = EstadoDaRegra.inicial("r-pot");
		expect(regra.violadaPor(leitura("10:00", 2000), estado)).toBe(false);
		expect(regra.violadaPor(leitura("10:00", 2000.1), estado)).toBe(true);
	});
});

describe("RN07: consumo diário", () => {
	const regra = new RegraDeAlerta("r-dia", "medidor-demo-1", "casa", "CONSUMO_DIARIO", 10, true);

	it("segue o exemplo do c4-codigo.md: 10,4 kWh no dia gera um único alerta", () => {
		const leituras = [
			leitura("00:05", 800, 1250.0), // primeira do dia: início da contagem
			leitura("12:00", 800, 1255.0),
			leitura("19:00", 800, 1260.4), // 10,4 kWh > 10 kWh
			leitura("20:00", 800, 1262.0), // já alertou no dia
			leitura("23:00", 800, 1265.0),
		];

		expect(avaliar(regra, leituras)).toEqual([false, false, true, false, false]);
	});

	it("o dia novo recomeça a contagem e permite um novo alerta", () => {
		const politica = new PoliticaDeRepeticao();
		let estado = EstadoDaRegra.inicial("r-dia");
		const passo = (dia: string, kwh: number) => {
			const l = new Leitura("medidor-demo-1", 800, kwh, new Date(`${dia}T12:00:00.000Z`));
			const noDia = estado.noDia(dia, l);
			const decisao = politica.decidir(regra, noDia, regra.violadaPor(l, noDia), l.medidoEm);
			estado = decisao.proximoEstado;
			return decisao.alertar;
		};

		expect([passo("2026-12-01", 100), passo("2026-12-01", 111)]).toEqual([false, true]);
		expect([passo("2026-12-02", 112), passo("2026-12-02", 120), passo("2026-12-02", 123)]).toEqual([
			false,
			false,
			true,
		]);
	});

	it("Alerta.gerar leva o consumo do dia em kWh, o limite e o dia", () => {
		const inicio = leitura("00:05", 800, 1250.0);
		const estado = EstadoDaRegra.inicial("r-dia").noDia(DIA, inicio);
		const violadora = leitura("19:00", 800, 1260.4);

		const alerta = Alerta.gerar(regra, estado, violadora, hora("19:00"));

		expect(alerta).toMatchObject({
			alertaId: "r-dia@2026-12-01T19:00:00.000Z",
			tipo: "CONSUMO_DIARIO",
			medido: 10.4,
			limite: 10,
			dia: DIA,
		});
	});
});
