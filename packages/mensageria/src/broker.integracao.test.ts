import { randomUUID } from "node:crypto";
import { setTimeout as esperar } from "node:timers/promises";
import { criarEvento, type Envelope, EXCHANGE_EVENTOS } from "@energyhub/contratos";
import { criarLogger } from "@energyhub/observabilidade";
import amqp, { type Channel, type ChannelModel } from "amqplib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Broker } from "./broker.js";
import { RegistroEmMemoria } from "./idempotencia.js";
import {
	type DefinicaoDeFila,
	LIMITE_DE_TENTATIVAS,
	nomeDaFilaDeMensagensMortas,
} from "./topologia.js";

/**
 * Testes contra um RabbitMQ real. Rodam apenas com `RABBITMQ_URL_TESTE` definido:
 *   npm run infra:up && npm run test:integracao
 */
const url = process.env.RABBITMQ_URL_TESTE;
const logger = criarLogger("teste-integracao", { nivel: "silent" });

const leitura = (medidorId: string) =>
	criarEvento("LeituraColetada", {
		medidorId,
		potenciaW: 1800,
		energiaKwhAcumulada: 3.2,
		medidoEm: new Date().toISOString(),
	});

async function aguardar(condicao: () => boolean | Promise<boolean>, limiteMs = 10_000) {
	const inicio = Date.now();
	while (!(await condicao())) {
		if (Date.now() - inicio > limiteMs) throw new Error("tempo esgotado aguardando condição");
		await esperar(50);
	}
}

describe.skipIf(!url)("Broker (RabbitMQ real)", () => {
	let conexaoAuxiliar: ChannelModel;
	let canal: Channel;
	const brokers: Broker[] = [];
	const filasCriadas: DefinicaoDeFila[] = [];

	const novaFila = () => {
		const servico = `teste-${randomUUID().slice(0, 8)}`;
		const fila = {
			nome: `${servico}.leitura-coletada`,
			servico,
			eventos: ["LeituraColetada"] as const,
		} satisfies DefinicaoDeFila;
		filasCriadas.push(fila);
		return fila;
	};

	const conectar = async () => {
		const broker = await Broker.conectar({ url: url as string, logger, tentativas: 1 });
		brokers.push(broker);
		return broker;
	};

	const mensagensNaDlq = async (fila: DefinicaoDeFila) =>
		(await canal.checkQueue(nomeDaFilaDeMensagensMortas(fila))).messageCount;

	beforeAll(async () => {
		conexaoAuxiliar = await amqp.connect(url as string);
		canal = await conexaoAuxiliar.createChannel();
	});

	afterAll(async () => {
		for (const broker of brokers) await broker.fechar();
		for (const fila of filasCriadas) {
			await canal.deleteQueue(fila.nome).catch(() => undefined);
			await canal.deleteQueue(nomeDaFilaDeMensagensMortas(fila)).catch(() => undefined);
		}
		await conexaoAuxiliar?.close();
	});

	it("entrega o evento publicado ao consumidor, preservando o envelope", async () => {
		const broker = await conectar();
		const fila = novaFila();
		const recebidos: Envelope<"LeituraColetada">[] = [];
		await broker.consumir(fila, async (evento) => {
			recebidos.push(evento);
		});

		const evento = leitura("medidor-entrega");
		await broker.publicar(evento);

		await aguardar(() => recebidos.some((r) => r.eventId === evento.eventId));
		expect(recebidos.find((r) => r.eventId === evento.eventId)).toEqual(evento);
	});

	it("retém eventos enquanto o consumidor está fora do ar (fila durável)", async () => {
		const broker = await conectar();
		const fila = novaFila();
		await broker.declararTopologia([fila]);

		const evento = leitura("medidor-offline");
		await broker.publicar(evento);

		const recebidos: string[] = [];
		await broker.consumir(fila, async (e) => {
			recebidos.push(e.eventId);
		});
		await aguardar(() => recebidos.includes(evento.eventId));
	});

	it("processa uma única vez uma mensagem duplicada (RN04)", async () => {
		const broker = await conectar();
		const fila = novaFila();
		const recebidos: string[] = [];
		await broker.consumir(
			fila,
			async (e) => {
				recebidos.push(e.eventId);
				await esperar(50); // mantém a 1ª cópia "em processamento" quando as outras chegam
			},
			{ registro: new RegistroEmMemoria() },
		);

		const evento = leitura("medidor-duplicado");
		await Promise.all([broker.publicar(evento), broker.publicar(evento), broker.publicar(evento)]);
		const marcador = leitura("medidor-duplicado");
		await broker.publicar(marcador);

		await aguardar(() => recebidos.includes(marcador.eventId));
		expect(recebidos.filter((id) => id === evento.eventId)).toHaveLength(1);
	});

	it("manda mensagem fora do contrato direto para a DLQ", async () => {
		const broker = await conectar();
		const fila = novaFila();
		await broker.consumir(fila, async () => {});

		canal.publish(EXCHANGE_EVENTOS, "leitura.coletada", Buffer.from('{"tipo":"LeituraColetada"}'));

		await aguardar(async () => (await mensagensNaDlq(fila)) === 1);
	});

	it("recupera de falha temporária na tentativa seguinte", async () => {
		const broker = await conectar();
		const fila = novaFila();
		const tentativas: number[] = [];
		await broker.consumir(
			fila,
			async (_evento, { tentativa }) => {
				tentativas.push(tentativa);
				if (tentativa === 1) throw new Error("banco fora do ar");
			},
			{ atrasoBaseMs: 10 },
		);

		await broker.publicar(leitura("medidor-recupera"));

		await aguardar(() => tentativas.length === 2);
		await esperar(200);
		expect(tentativas).toEqual([1, 2]);
		expect(await mensagensNaDlq(fila)).toBe(0);
	});

	it("tenta novamente até o limite e depois manda para a DLQ", async () => {
		const broker = await conectar();
		const fila = novaFila();
		const tentativas: number[] = [];
		await broker.consumir(
			fila,
			async (_evento, { tentativa }) => {
				tentativas.push(tentativa);
				throw new Error("falha simulada");
			},
			{ atrasoBaseMs: 10 },
		);

		await broker.publicar(leitura("medidor-falha"));

		await aguardar(async () => (await mensagensNaDlq(fila)) === 1);
		expect(tentativas).toEqual(Array.from({ length: LIMITE_DE_TENTATIVAS }, (_, i) => i + 1));
	});
});
