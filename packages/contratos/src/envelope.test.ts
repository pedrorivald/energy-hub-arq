import { describe, expect, it } from "vitest";
import { catalogoDeEventos, routingKeyDe, tiposDeEvento } from "./catalogo.js";
import { criarEvento, ErroDeContrato, validarEvento } from "./envelope.js";

const leitura = {
	medidorId: "medidor-1",
	potenciaW: 1500,
	energiaKwhAcumulada: 12.5,
	medidoEm: "2026-11-17T14:00:00.000Z",
};

describe("criarEvento", () => {
	it("monta o envelope completo e inicia um fluxo com correlationId = eventId", () => {
		const evento = criarEvento("LeituraColetada", leitura);

		expect(evento.tipo).toBe("LeituraColetada");
		expect(evento.versao).toBe(1);
		expect(evento.eventId).toMatch(/^[0-9a-f-]{36}$/);
		expect(evento.correlationId).toBe(evento.eventId);
		expect(() => new Date(evento.ocorridoEm).toISOString()).not.toThrow();
		expect(evento.payload).toEqual(leitura);
	});

	it("propaga o correlationId do evento causador", () => {
		const causa = criarEvento("LeituraColetada", leitura);
		const alerta = criarEvento(
			"AlertaGerado",
			{
				tipo: "POTENCIA",
				alertaId: "alerta-1",
				regraId: "regra-1",
				medidorId: "medidor-1",
				imovelId: "imovel-1",
				potenciaW: 1500,
				limiteW: 1000,
				geradoEm: "2026-11-17T14:00:01.000Z",
			},
			{ causadoPor: causa },
		);

		expect(alerta.correlationId).toBe(causa.correlationId);
		expect(alerta.eventId).not.toBe(causa.eventId);
	});

	it("recusa payload inválido com ErroDeContrato", () => {
		const criar = () => criarEvento("LeituraColetada", { ...leitura, potenciaW: -1 });

		expect(criar).toThrow(ErroDeContrato);
		expect(criar).toThrow(/LeituraColetada/);
	});
});

describe("validarEvento", () => {
	it("aceita um evento criado pelo próprio contrato (ida e volta por JSON)", () => {
		const original = criarEvento("LeituraColetada", leitura);
		const resultado = validarEvento(JSON.parse(JSON.stringify(original)));

		expect(resultado).toEqual({ ok: true, evento: original });
	});

	it.each([
		["não é objeto", "texto"],
		["sem eventId", { ...criarEvento("LeituraColetada", leitura), eventId: undefined }],
		["eventId não é UUID", { ...criarEvento("LeituraColetada", leitura), eventId: "abc" }],
		["sem correlationId", { ...criarEvento("LeituraColetada", leitura), correlationId: "" }],
	])("recusa envelope malformado (%s)", (_caso, dado) => {
		const resultado = validarEvento(dado);

		expect(resultado.ok).toBe(false);
		if (!resultado.ok) expect(resultado.erro.message).toMatch(/Envelope/);
	});

	it("recusa tipo desconhecido", () => {
		const resultado = validarEvento({ ...criarEvento("LeituraColetada", leitura), tipo: "Outro" });

		expect(resultado.ok).toBe(false);
		if (!resultado.ok) expect(resultado.erro.message).toMatch(/desconhecido/);
	});

	it("recusa versão não suportada", () => {
		const resultado = validarEvento({ ...criarEvento("LeituraColetada", leitura), versao: 2 });

		expect(resultado.ok).toBe(false);
		if (!resultado.ok) expect(resultado.erro.message).toMatch(/Versão 2/);
	});

	it("recusa payload inválido e informa o campo", () => {
		const evento = criarEvento("LeituraColetada", leitura);
		const resultado = validarEvento({ ...evento, payload: { ...leitura, medidorId: "" } });

		expect(resultado.ok).toBe(false);
		if (!resultado.ok) expect(resultado.erro.detalhes?.join()).toMatch(/medidorId/);
	});

	it("recusa alerta com limite não positivo (RF06)", () => {
		const resultado = validarEvento({
			...criarEvento("LeituraColetada", leitura),
			tipo: "AlertaGerado",
			payload: {
				tipo: "POTENCIA",
				alertaId: "a",
				regraId: "r",
				medidorId: "m",
				imovelId: "i",
				potenciaW: 10,
				limiteW: 0,
				geradoEm: "2026-11-17T14:00:00Z",
			},
		});

		expect(resultado.ok).toBe(false);
	});
});

describe("regras e alertas por tipo", () => {
	const regra = { regraId: "r", medidorId: "m", imovelId: "i", ativa: true };

	it("aceita regra de potência em W e regra de consumo diário em kWh (RF06, RF10)", () => {
		expect(() =>
			criarEvento("RegraAlertaDefinida", { ...regra, tipo: "POTENCIA", limiteW: 2000 }),
		).not.toThrow();
		expect(() =>
			criarEvento("RegraAlertaDefinida", { ...regra, tipo: "CONSUMO_DIARIO", limiteKwh: 10 }),
		).not.toThrow();
	});

	it("exige o limite na unidade do tipo da regra", () => {
		const resultado = validarEvento({
			...criarEvento("RegraAlertaDefinida", { ...regra, tipo: "POTENCIA", limiteW: 2000 }),
			payload: { ...regra, tipo: "CONSUMO_DIARIO", limiteW: 2000 },
		});

		expect(resultado.ok).toBe(false);
		if (!resultado.ok) expect(resultado.erro.detalhes?.join()).toMatch(/limiteKwh/);
	});

	it("aceita alerta de consumo diário com dia, consumo e limite em kWh", () => {
		const alerta = criarEvento("AlertaGerado", {
			tipo: "CONSUMO_DIARIO",
			alertaId: "a",
			regraId: "r",
			medidorId: "m",
			imovelId: "i",
			dia: "2026-11-17",
			consumoKwh: 10.4,
			limiteKwh: 10,
			geradoEm: "2026-11-17T20:00:00.000Z",
		});

		expect(alerta.payload.tipo).toBe("CONSUMO_DIARIO");
	});
});

describe("MedidorCadastrado", () => {
	it("informa o imóvel, se a carga é essencial e se o medidor está ativo (RN02, RN05, RN06)", () => {
		const medidor = {
			medidorId: "m",
			imovelId: "i",
			nome: "Ar-condicionado da sala",
			essencial: false,
			ativo: true,
		};

		expect(criarEvento("MedidorCadastrado", medidor).payload).toEqual(medidor);
		expect(() => criarEvento("MedidorCadastrado", { ...medidor, imovelId: "" })).toThrow(
			ErroDeContrato,
		);
	});
});

describe("catálogo", () => {
	it("tem routing keys únicas", () => {
		const chaves = tiposDeEvento.map(routingKeyDe);

		expect(new Set(chaves).size).toBe(chaves.length);
	});

	it("nomeia eventos como fatos no passado e versiona a partir de 1", () => {
		for (const tipo of tiposDeEvento) {
			expect(tipo).toMatch(/^[A-Z][A-Za-z]+(ada|ado|ida|ido|ita|ito)$/);
			expect(catalogoDeEventos[tipo].versao).toBeGreaterThanOrEqual(1);
		}
	});
});
