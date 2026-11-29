import { aoEncerrar, Broker, filas, RegistroEmMemoria } from "@energyhub/mensageria";
import { criarLogger } from "@energyhub/observabilidade";
import { tratarLeituraColetada } from "./adaptadores/entrada/consumidor-de-leituras.js";
import { tratarRegraAlertaDefinida } from "./adaptadores/entrada/consumidor-de-regras.js";
import { config } from "./config.js";

/** Raiz de composição: único ponto que conhece todas as camadas e liga portas a adaptadores. */
const logger = criarLogger("alertas");

const broker = await Broker.conectar({ url: config.rabbitmqUrl, logger });
aoEncerrar(logger, [() => broker.fechar()]);

// TODO(Douglas): trocar RegistroEmMemoria por um registro persistente no schema do serviço.
const registro = new RegistroEmMemoria();
await broker.consumir(filas.alertasLeituras, tratarLeituraColetada, { registro });
await broker.consumir(filas.alertasRegras, tratarRegraAlertaDefinida, { registro });
