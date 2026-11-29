import { aoEncerrar, Broker, filas, RegistroEmMemoria } from "@energyhub/mensageria";
import { criarLogger } from "@energyhub/observabilidade";
import { tratarLeituraColetada } from "./adaptadores/entrada/consumidor-de-leituras.js";
import { config } from "./config.js";

/** Raiz de composição: único ponto que conhece todas as camadas e liga portas a adaptadores. */
const logger = criarLogger("otimizacao");

const broker = await Broker.conectar({ url: config.rabbitmqUrl, logger });
aoEncerrar(logger, [() => broker.fechar()]);

// Fora da implementação parcial (RF11 a RF13): só o esqueleto, com registro em memória.
await broker.consumir(filas.otimizacaoLeituras, tratarLeituraColetada, {
	registro: new RegistroEmMemoria(),
});
