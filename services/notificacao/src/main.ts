import { aoEncerrar, Broker, filas, RegistroEmMemoria } from "@energyhub/mensageria";
import { criarLogger } from "@energyhub/observabilidade";
import { tratarAlertaGerado } from "./adaptadores/entrada/consumidor-de-alertas.js";
import { config } from "./config.js";

/** Raiz de composição: único ponto que conhece todas as camadas e liga portas a adaptadores. */
const logger = criarLogger("notificacao");

const broker = await Broker.conectar({ url: config.rabbitmqUrl, logger });
aoEncerrar(logger, [() => broker.fechar()]);

// TODO(Luiz): trocar RegistroEmMemoria por um registro persistente no schema do serviço.
await broker.consumir(filas.notificacaoAlertas, tratarAlertaGerado, {
	registro: new RegistroEmMemoria(),
});
