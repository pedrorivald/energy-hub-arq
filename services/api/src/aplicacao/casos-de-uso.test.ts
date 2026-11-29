import { beforeEach, describe, expect, it } from "vitest";
import { CadastrarMedidor } from "./cadastrar-medidor.js";
import { ConsultarAlertas } from "./consultar-alertas.js";
import { ConsultarConsumo } from "./consultar-consumo.js";
import { DefinirRegraDeAlerta } from "./definir-regra-de-alerta.js";
import { Conflito, EventoNaoPublicado, NaoEncontrado, RequisicaoInvalida } from "./erros.js";
import {
	CadastrosEmMemoria,
	HistoricoEmMemoria,
	PublicadorEmMemoria,
} from "./testes/portas-em-memoria.js";

let cadastros: CadastrosEmMemoria;
let publicador: PublicadorEmMemoria;

beforeEach(async () => {
	cadastros = new CadastrosEmMemoria();
	publicador = new PublicadorEmMemoria();
	await cadastros.salvarImovel({ imovelId: "casa", nome: "Casa", endereco: "Rua A, 1" });
	await cadastros.salvarImovel({ imovelId: "loja", nome: "Loja", endereco: "Rua B, 2" });
});

const arCondicionado = {
	imovelId: "casa",
	medidorId: "medidor-1",
	nome: "Ar-condicionado",
	essencial: false,
};

describe("CadastrarMedidor (RF02, RN02, RN05)", () => {
	it("grava o medidor ativo e publica MedidorCadastrado", async () => {
		const { medidor, criado } = await new CadastrarMedidor(cadastros, publicador).executar(
			arCondicionado,
		);

		expect(criado).toBe(true);
		expect(medidor).toEqual({ ...arCondicionado, ativo: true });
		expect(await cadastros.medidor("medidor-1")).toEqual(medidor);
		expect(publicador.medidores).toEqual([medidor]);
	});

	it("recusa imóvel inexistente", async () => {
		const cadastrar = new CadastrarMedidor(cadastros, publicador);

		await expect(cadastrar.executar({ ...arCondicionado, imovelId: "x" })).rejects.toThrow(
			NaoEncontrado,
		);
		expect(publicador.medidores).toEqual([]);
	});

	it("atualiza e publica de novo quando o medidor já é do mesmo imóvel", async () => {
		const cadastrar = new CadastrarMedidor(cadastros, publicador);
		await cadastrar.executar(arCondicionado);

		const { medidor, criado } = await cadastrar.executar({ ...arCondicionado, essencial: true });

		expect(criado).toBe(false);
		expect(medidor.essencial).toBe(true);
		expect(publicador.medidores).toHaveLength(2);
	});

	it("recusa o mesmo medidor em outro imóvel (RN02)", async () => {
		const cadastrar = new CadastrarMedidor(cadastros, publicador);
		await cadastrar.executar(arCondicionado);

		await expect(cadastrar.executar({ ...arCondicionado, imovelId: "loja" })).rejects.toThrow(
			Conflito,
		);
	});

	it("avisa quando o evento não foi publicado e permite repetir", async () => {
		const cadastrar = new CadastrarMedidor(cadastros, publicador);
		publicador.falha = new Error("broker fora do ar");

		await expect(cadastrar.executar(arCondicionado)).rejects.toThrow(EventoNaoPublicado);
		expect(await cadastros.medidor("medidor-1")).not.toBeNull();

		await cadastrar.executar(arCondicionado);
		expect(publicador.medidores).toHaveLength(1);
	});
});

describe("DefinirRegraDeAlerta (RF06, RF10)", () => {
	let definir: DefinirRegraDeAlerta;

	beforeEach(async () => {
		await new CadastrarMedidor(cadastros, new PublicadorEmMemoria()).executar(arCondicionado);
		let sequencia = 0;
		definir = new DefinirRegraDeAlerta(cadastros, publicador, () => `regra-${++sequencia}`);
	});

	it("cria regra de potência em W com o imóvel do medidor e publica", async () => {
		const regra = await definir.criar("medidor-1", { tipo: "POTENCIA", limiteW: 2000 });

		expect(regra).toEqual({
			regraId: "regra-1",
			medidorId: "medidor-1",
			imovelId: "casa",
			tipo: "POTENCIA",
			limiteW: 2000,
			ativa: true,
		});
		expect(publicador.regras).toEqual([regra]);
	});

	it("cria regra de consumo diário em kWh", async () => {
		const regra = await definir.criar("medidor-1", { tipo: "CONSUMO_DIARIO", limiteKwh: 10 });

		expect(regra).toMatchObject({ tipo: "CONSUMO_DIARIO", limiteKwh: 10 });
	});

	it("recusa medidor inexistente", async () => {
		await expect(definir.criar("x", { tipo: "POTENCIA", limiteW: 1 })).rejects.toThrow(
			NaoEncontrado,
		);
	});

	it("altera o tipo e o limite e desativa, publicando a cada mudança", async () => {
		await definir.criar("medidor-1", { tipo: "POTENCIA", limiteW: 2000 });

		const alterada = await definir.alterar("regra-1", { tipo: "CONSUMO_DIARIO", limiteKwh: 8 });
		const desativada = await definir.desativar("regra-1");

		expect(alterada).toMatchObject({ tipo: "CONSUMO_DIARIO", limiteKwh: 8, ativa: true });
		expect(desativada).toMatchObject({ tipo: "CONSUMO_DIARIO", limiteKwh: 8, ativa: false });
		expect(publicador.regras.map((r) => r.ativa)).toEqual([true, true, false]);
	});
});

describe("ConsultarConsumo (RF05)", () => {
	const periodo = { de: new Date("2026-11-17T00:00:00Z"), ate: new Date("2026-11-18T00:00:00Z") };
	let historico: HistoricoEmMemoria;
	let consultar: ConsultarConsumo;

	beforeEach(async () => {
		await cadastros.salvarMedidor({ ...arCondicionado, ativo: true });
		historico = new HistoricoEmMemoria();
		consultar = new ConsultarConsumo(cadastros, historico);
	});

	const leitura = (hora: string, potenciaW: number, energiaKwhAcumulada: number) => ({
		medidorId: "medidor-1",
		potenciaW,
		energiaKwhAcumulada,
		medidoEm: new Date(`2026-11-17T${hora}:00Z`),
	});

	it("calcula o consumo pela diferença da energia acumulada, não pela soma das potências", async () => {
		historico.leituras.push(
			leitura("00:00", 800, 1250),
			leitura("12:00", 3000, 1254.2),
			leitura("23:59", 900, 1258.4),
		);

		const consumo = await consultar.executar("medidor-1", periodo, 500);

		expect(consumo.consumoKwh).toBe(8.4);
		expect(consumo.potenciaMaximaW).toBe(3000);
		expect(consumo.quantidadeDeLeituras).toBe(3);
		expect(consumo.leituras.map((l) => l.potenciaW)).toEqual([800, 3000, 900]);
	});

	it("informa zero quando não há leituras no período", async () => {
		const consumo = await consultar.executar("medidor-1", periodo, 500);

		expect(consumo).toMatchObject({ consumoKwh: 0, potenciaMaximaW: null, leituras: [] });
	});

	it("recusa período invertido e medidor inexistente", async () => {
		await expect(
			consultar.executar("medidor-1", { de: periodo.ate, ate: periodo.de }, 500),
		).rejects.toThrow(RequisicaoInvalida);
		await expect(consultar.executar("x", periodo, 500)).rejects.toThrow(NaoEncontrado);
	});
});

describe("ConsultarAlertas (RF09)", () => {
	it("exige imovelId ou medidorId", async () => {
		const consultar = new ConsultarAlertas(new HistoricoEmMemoria());

		await expect(consultar.executar({ limite: 10 })).rejects.toThrow(RequisicaoInvalida);
		await expect(consultar.executar({ imovelId: "casa", limite: 10 })).resolves.toEqual([]);
	});
});
