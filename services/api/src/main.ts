import { aoEncerrar, Broker } from "@energyhub/mensageria";
import { criarLogger } from "@energyhub/observabilidade";
import type { FastifyBaseLogger } from "fastify";
import pg from "pg";
import { criarServidor } from "./adaptadores/entrada/http/servidor.js";
import { LeitorDoHistoricoPostgres } from "./adaptadores/saida/leitor-do-historico-postgres.js";
import { migrar } from "./adaptadores/saida/migracao.js";
import { PublicadorDeCadastrosRabbitMQ } from "./adaptadores/saida/publicador-de-cadastros-rabbitmq.js";
import { RepositorioDeCadastrosPostgres } from "./adaptadores/saida/repositorio-de-cadastros-postgres.js";
import { CadastrarImovel } from "./aplicacao/cadastrar-imovel.js";
import { CadastrarMedidor } from "./aplicacao/cadastrar-medidor.js";
import { ConsultarAlertas } from "./aplicacao/consultar-alertas.js";
import { ConsultarCadastros } from "./aplicacao/consultar-cadastros.js";
import { ConsultarConsumo } from "./aplicacao/consultar-consumo.js";
import { DefinirRegraDeAlerta } from "./aplicacao/definir-regra-de-alerta.js";
import { config } from "./config.js";

/** Raiz de composição da API de Gestão e Consulta (única interação síncrona, FP-03). */
const logger = criarLogger("api");

const pool = new pg.Pool({ connectionString: config.databaseUrl });
await migrar(pool, config.databaseSchema);
const broker = await Broker.conectar({ url: config.rabbitmqUrl, logger });

const cadastros = new RepositorioDeCadastrosPostgres(pool, config.databaseSchema);
const historico = new LeitorDoHistoricoPostgres(pool, config.historicoSchema);
const publicador = new PublicadorDeCadastrosRabbitMQ(broker);

const app = criarServidor(
	{
		cadastrarImovel: new CadastrarImovel(cadastros),
		cadastrarMedidor: new CadastrarMedidor(cadastros, publicador),
		definirRegraDeAlerta: new DefinirRegraDeAlerta(cadastros, publicador),
		consultarCadastros: new ConsultarCadastros(cadastros),
		consultarConsumo: new ConsultarConsumo(cadastros, historico),
		consultarAlertas: new ConsultarAlertas(historico),
	},
	{ logger: logger as FastifyBaseLogger },
);

aoEncerrar(logger, [() => app.close(), () => broker.fechar(), () => pool.end()]);
await app.listen({ host: "0.0.0.0", port: config.porta });
