import { EXCHANGE_EVENTOS, tiposDeEvento } from "@energyhub/contratos";
import { describe, expect, it } from "vitest";
import {
	argumentosDaFila,
	EXCHANGE_MENSAGENS_MORTAS,
	filas,
	ligacoesDaFila,
	nomeDaFilaDeMensagensMortas,
} from "./topologia.js";

const todas = Object.values(filas);

describe("topologia", () => {
	it("tem uma fila por consumidor, nomeada <servico>.<evento>", () => {
		const nomes = todas.map((fila) => fila.nome);

		expect(new Set(nomes).size).toBe(nomes.length);
		for (const fila of todas) {
			expect(fila.nome.startsWith(`${fila.servico}.`)).toBe(true);
		}
	});

	it("só referencia eventos do catálogo", () => {
		for (const fila of todas) {
			for (const evento of fila.eventos) expect(tiposDeEvento).toContain(evento);
		}
	});

	it("faz fan-out de LeituraColetada para Ingestão, Alertas e Otimização (FP-01/FP-02)", () => {
		const consumidores = todas
			.filter((fila) => (fila.eventos as readonly string[]).includes("LeituraColetada"))
			.map((fila) => fila.servico);

		expect(consumidores.sort()).toEqual(["alertas", "ingestao", "otimizacao"]);
	});

	it("entrega AlertaGerado à Notificação e à Ingestão (histórico de alertas, RF09)", () => {
		const consumidores = todas
			.filter((fila) => (fila.eventos as readonly string[]).includes("AlertaGerado"))
			.map((fila) => fila.servico);

		expect(consumidores.sort()).toEqual(["ingestao", "notificacao"]);
	});

	it("entrega RegraAlertaDefinida somente a Alertas (cópia local das regras)", () => {
		const consumidores = todas
			.filter((fila) => (fila.eventos as readonly string[]).includes("RegraAlertaDefinida"))
			.map((fila) => fila.servico);

		expect(consumidores).toEqual(["alertas"]);
	});

	it("entrega MedidorCadastrado à Ingestão (descarte de medidor não cadastrado, RN05)", () => {
		const consumidores = todas
			.filter((fila) => (fila.eventos as readonly string[]).includes("MedidorCadastrado"))
			.map((fila) => fila.servico);

		expect(consumidores).toEqual(["ingestao"]);
	});

	it("liga a fila ao exchange de eventos e a DLQ ao exchange de mensagens mortas", () => {
		const fila = filas.notificacaoAlertas;

		expect(ligacoesDaFila(fila)).toEqual([
			{
				exchange: EXCHANGE_EVENTOS,
				fila: "notificacao.alerta-gerado",
				routingKey: "alerta.gerado",
			},
			{
				exchange: EXCHANGE_MENSAGENS_MORTAS,
				fila: "notificacao.alerta-gerado.dlq",
				routingKey: "notificacao.alerta-gerado",
			},
		]);
		expect(nomeDaFilaDeMensagensMortas(fila)).toBe("notificacao.alerta-gerado.dlq");
		expect(argumentosDaFila(fila)).toMatchObject({
			"x-queue-type": "quorum",
			"x-dead-letter-exchange": EXCHANGE_MENSAGENS_MORTAS,
			"x-dead-letter-routing-key": fila.nome,
		});
	});
});
