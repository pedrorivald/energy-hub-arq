import { aoEncerrar, Broker, filas, RegistroEmMemoria } from "@energyhub/mensageria";
import { criarLogger } from "@energyhub/observabilidade";
import { tratarAlertaGerado } from "./adaptadores/entrada/consumidor-de-alertas.js";
import { tratarLeituraColetada } from "./adaptadores/entrada/consumidor-de-leituras.js";
import { tratarMedidorCadastrado } from "./adaptadores/entrada/consumidor-de-medidores.js";
import { config } from "./config.js";

/** Raiz de composição: único ponto que conhece todas as camadas e liga portas a adaptadores. */
const logger = criarLogger("ingestao");

const broker = await Broker.conectar({ url: config.rabbitmqUrl, logger });
aoEncerrar(logger, [() => broker.fechar()]);

// TODO(Larissa): trocar RegistroEmMemoria por um registro persistente no schema do serviço.
const registro = new RegistroEmMemoria();
await broker.consumir(filas.ingestaoLeituras, tratarLeituraColetada, { registro });
await broker.consumir(filas.ingestaoAlertas, tratarAlertaGerado, { registro });
await broker.consumir(filas.ingestaoMedidores, tratarMedidorCadastrado, { registro });
