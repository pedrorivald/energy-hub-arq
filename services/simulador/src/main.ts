import { criarEvento } from "@energyhub/contratos";
import { aoEncerrar, Broker } from "@energyhub/mensageria";
import { criarLogger } from "@energyhub/observabilidade";
import { estadoInicial, gerarLeitura } from "./aplicacao/gerar-leitura.js";
import { config } from "./config.js";

/** Raiz de composição do Simulador de Medidores (sistema externo simulado, Contexto C4). */
const logger = criarLogger("simulador");

const broker = await Broker.conectar({ url: config.rabbitmqUrl, logger });

let estados = config.medidores.map(({ medidorId, perfil }) =>
	estadoInicial(medidorId, perfil, new Date()),
);

const timer = setInterval(async () => {
	estados = await Promise.all(
		estados.map(async (estado) => {
			try {
				const { leitura, estado: proximo } = gerarLeitura(estado, config.intervaloMs, new Date());
				const evento = criarEvento("LeituraColetada", leitura);
				await broker.publicar(evento);
				logger.info(
					{ eventId: evento.eventId, medidorId: leitura.medidorId, potenciaW: leitura.potenciaW },
					"leitura publicada",
				);
				return proximo;
			} catch (erro) {
				logger.error({ err: erro, medidorId: estado.medidorId }, "falha ao publicar leitura");
				return estado;
			}
		}),
	);
}, config.intervaloMs);

aoEncerrar(logger, [() => clearInterval(timer), () => broker.fechar()]);
logger.info(
	{
		medidores: config.medidores.map((m) => `${m.medidorId}:${m.nomeDoPerfil}`),
		intervaloMs: config.intervaloMs,
	},
	"simulador iniciado",
);
