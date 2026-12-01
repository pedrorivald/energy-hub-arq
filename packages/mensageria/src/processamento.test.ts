import { criarEvento } from "@energyhub/contratos";
import { criarLogger } from "@energyhub/observabilidade";
import { describe, expect, it, vi } from "vitest";
import { RegistroEmMemoria } from "./idempotencia.js";
import {
	ErroNaoRecuperavel,
	processarMensagem,
	proximoPasso,
	type TratadorDeEvento,
} from "./processamento.js";
import { RegistroEmPostgres } from "./registro-em-postgres.js";
import { filas } from "./topologia.js";

const logger = criarLogger("teste", { nivel: "silent" });
const fila = filas.alertasLeituras;
const tratador = (implementacao: TratadorDeEvento<"LeituraColetada"> = async () => {}) =>
	vi.fn(implementacao);

const leitura = () =>
	criarEvento("LeituraColetada", {
		medidorId: "medidor-1",
		potenciaW: 2300,
		energiaKwhAcumulada: 10,
		medidoEm: "2026-11-17T14:00:00.000Z",
	});

const corpo = (dado: unknown) => Buffer.from(JSON.stringify(dado));

describe("processarMensagem", () => {
	it("entrega o evento validado ao tratador e confirma", async () => {
		const evento = leitura();
		const tratar = tratador();

		const desfecho = await processarMensagem(corpo(evento), { fila, tratar, logger, tentativa: 1 });

		expect(desfecho).toBe("confirmar");
		expect(tratar).toHaveBeenCalledOnce();
		expect(tratar.mock.calls[0]?.[0]).toEqual(evento);
	});

	it("rejeita (DLQ) mensagem que não é JSON, sem chamar o tratador", async () => {
		const tratar = tratador();

		const desfecho = await processarMensagem(Buffer.from("{nao-json"), {
			fila,
			tratar,
			logger,
			tentativa: 1,
		});

		expect(desfecho).toBe("rejeitar");
		expect(tratar).not.toHaveBeenCalled();
	});

	it("rejeita (DLQ) evento fora do contrato", async () => {
		const tratar = tratador();
		const invalido = { ...leitura(), payload: { medidorId: "m" } };

		const desfecho = await processarMensagem(corpo(invalido), {
			fila,
			tratar,
			logger,
			tentativa: 1,
		});

		expect(desfecho).toBe("rejeitar");
		expect(tratar).not.toHaveBeenCalled();
	});

	it("rejeita evento válido que não pertence à fila", async () => {
		const tratar = tratador();
		const comando = criarEvento("ComandoDispositivoEmitido", {
			medidorId: "m",
			acao: "DESLIGAR",
			motivo: "pico",
		});

		const desfecho = await processarMensagem(corpo(comando), {
			fila,
			tratar,
			logger,
			tentativa: 1,
		});

		expect(desfecho).toBe("rejeitar");
		expect(tratar).not.toHaveBeenCalled();
	});

	it("processa uma única vez a mesma mensagem duplicada (RN04)", async () => {
		const evento = leitura();
		const registro = new RegistroEmMemoria();
		const tratar = tratador();
		const deps = { fila, tratar, logger, registro, tentativa: 1 };

		const primeira = await processarMensagem(corpo(evento), deps);
		const duplicada = await processarMensagem(corpo(evento), deps);

		expect([primeira, duplicada]).toEqual(["confirmar", "confirmar"]);
		expect(tratar).toHaveBeenCalledOnce();
	});

	it("processa uma única vez cópias do mesmo evento que chegam ao mesmo tempo", async () => {
		const evento = leitura();
		const registro = new RegistroEmMemoria();
		const emAndamento = new Set<string>();
		const tratar = tratador(() => new Promise((resolver) => setTimeout(resolver, 20)));
		const deps = { fila, tratar, logger, registro, emAndamento, tentativa: 1 };

		const desfechos = await Promise.all([
			processarMensagem(corpo(evento), deps),
			processarMensagem(corpo(evento), deps),
		]);

		expect(desfechos).toEqual(["confirmar", "confirmar"]);
		expect(tratar).toHaveBeenCalledOnce();
		expect(emAndamento.size).toBe(0);
	});

	it("pede nova tentativa quando o tratador falha e não marca como processado", async () => {
		const evento = leitura();
		const registro = new RegistroEmMemoria();
		const tratar = tratador(async () => {
			throw new Error("banco fora do ar");
		});

		const desfecho = await processarMensagem(corpo(evento), {
			fila,
			tratar,
			logger,
			registro,
			tentativa: 1,
		});

		expect(desfecho).toBe("tentar-novamente");
		expect(await registro.jaProcessado(evento.eventId)).toBe(false);
	});

	it("rejeita (DLQ) quando o tratador sinaliza erro não recuperável", async () => {
		const tratar = tratador(async () => {
			throw new ErroNaoRecuperavel("dado incoerente");
		});

		const desfecho = await processarMensagem(corpo(leitura()), {
			fila,
			tratar,
			logger,
			tentativa: 1,
		});

		expect(desfecho).toBe("rejeitar");
	});
});

describe("RegistroEmMemoria", () => {
	it("esquece os eventos mais antigos além da capacidade", async () => {
		const registro = new RegistroEmMemoria(2);
		await registro.registrar("a");
		await registro.registrar("b");
		await registro.registrar("c");

		expect(await registro.jaProcessado("a")).toBe(false);
		expect(await registro.jaProcessado("c")).toBe(true);
	});
});

describe("RegistroEmPostgres", () => {
	it("recusa nome de schema que não é identificador simples, sem executar SQL", async () => {
		const banco = { query: vi.fn(async () => ({ rowCount: 0 })) };

		await expect(RegistroEmPostgres.criar(banco, "x; DROP TABLE y")).rejects.toThrow(
			"Nome de schema inválido",
		);
		expect(banco.query).not.toHaveBeenCalled();
	});
});

describe("proximoPasso", () => {
	it.each([
		["confirmar", 1, "ack"],
		["confirmar", 5, "ack"],
		["tentar-novamente", 1, "reagendar"],
		["tentar-novamente", 4, "reagendar"],
		["tentar-novamente", 5, "mensagem-morta"],
		["rejeitar", 1, "mensagem-morta"],
	] as const)("%s na tentativa %i → %s (limite 5)", (desfecho, tentativa, esperado) => {
		expect(proximoPasso(desfecho, tentativa, 5)).toBe(esperado);
	});
});
