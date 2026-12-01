import { aoEncerrar, Broker, filas, RegistroEmMemoria } from "@energyhub/mensageria";
import { criarLogger } from "@energyhub/observabilidade";
import { tratarLeituraColetada } from "./adaptadores/entrada/consumidor-de-leituras.js";
import { tratarRegraAlertaDefinida } from "./adaptadores/entrada/consumidor-de-regras.js";
import { config } from "./config.js";

/** Raiz de composição: único ponto que conhece todas as camadas e liga portas a adaptadores. */
const logger = criarLogger("alertas");

const broker = await Broker.conectar({ url: config.rabbitmqUrl, logger });
aoEncerrar(logger, [() => broker.fechar()]);

// TODO(Douglas): trocar por `await RegistroEmPostgres.criar(pool, config.databaseSchema)` (@energyhub/mensageria),
// depois de criar o pool do PostgreSQL, como em services/ingestao/src/main.ts.
const registro = new RegistroEmMemoria();
await broker.consumir(filas.alertasLeituras, tratarLeituraColetada, { registro });
await broker.consumir(filas.alertasRegras, tratarRegraAlertaDefinida, { registro });
