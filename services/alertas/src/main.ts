import { aoEncerrar, Broker, filas, RegistroEmMemoria } from "@energyhub/mensageria";
import { criarLogger } from "@energyhub/observabilidade";
import { Pool } from "pg";
import { criarConsumidorDeLeituras } from "./adaptadores/entrada/consumidor-de-leituras.js";
import { criarConsumidorDeRegras } from "./adaptadores/entrada/consumidor-de-regras.js";
import { executarMigracoes } from "./adaptadores/saida/migracao.js";
import { PublicadorDeAlertasRabbitMQ } from "./adaptadores/saida/publicador-de-alertas-rabbitmq.js";
import { RelogioDoSistema } from "./adaptadores/saida/relogio-do-sistema.js";
import { RepositorioDeRegrasPostgres } from "./adaptadores/saida/repositorio-de-regras-postgres.js";
import { UnidadeDeTrabalhoPostgres } from "./adaptadores/saida/unidade-de-trabalho-postgres.js";
import { AvaliarLeitura } from "./aplicacao/avaliar-leitura.js";
import { SincronizarRegra } from "./aplicacao/sincronizar-regra.js";
import { config } from "./config.js";
import { PoliticaDeRepeticao } from "./dominio/politica-de-repeticao.js";

/** Raiz de composição: único ponto que conhece todas as camadas e liga portas a adaptadores. */
const logger = criarLogger("alertas");

const pool = new Pool({ connectionString: config.databaseUrl });
await executarMigracoes(pool);

const broker = await Broker.conectar({ url: config.rabbitmqUrl, logger });
aoEncerrar(logger, [() => broker.fechar(), () => pool.end()]);

const repositorioDeRegras = new RepositorioDeRegrasPostgres(pool);
const unidadeDeTrabalho = new UnidadeDeTrabalhoPostgres(pool);
const publicadorDeAlertas = new PublicadorDeAlertasRabbitMQ(broker);
const politicaDeRepeticao = new PoliticaDeRepeticao(config.esperaMs);
const relogio = new RelogioDoSistema(config.fusoHorario);

const avaliarLeitura = new AvaliarLeitura(
	repositorioDeRegras,
	unidadeDeTrabalho,
	publicadorDeAlertas,
	politicaDeRepeticao,
	relogio,
);
const sincronizarRegra = new SincronizarRegra(repositorioDeRegras);

// TODO(Douglas): trocar por `await RegistroEmPostgres.criar(pool, config.databaseSchema)` (@energyhub/mensageria),
// depois de criar o pool do PostgreSQL, como em services/ingestao/src/main.ts.
const registro = new RegistroEmMemoria();
await broker.consumir(filas.alertasLeituras, criarConsumidorDeLeituras(avaliarLeitura), {
	registro,
});
await broker.consumir(filas.alertasRegras, criarConsumidorDeRegras(sincronizarRegra), { registro });

logger.info("Serviço de Alertas iniciado");
