import { aoEncerrar, Broker, filas, RegistroEmPostgres } from "@energyhub/mensageria";
import { criarLogger } from "@energyhub/observabilidade";
import pg from "pg";
import { criarConsumidorDeLeituras } from "./adaptadores/entrada/consumidor-de-leituras.js";
import { criarConsumidorDeRegras } from "./adaptadores/entrada/consumidor-de-regras.js";
import { migrar } from "./adaptadores/saida/migracao.js";
import { PublicadorDeAlertasRabbitMQ } from "./adaptadores/saida/publicador-de-alertas-rabbitmq.js";
import { RelogioDoSistema } from "./adaptadores/saida/relogio-do-sistema.js";
import { RepositorioDeAlertasPostgres } from "./adaptadores/saida/repositorio-de-alertas-postgres.js";
import { RepositorioDeRegrasPostgres } from "./adaptadores/saida/repositorio-de-regras-postgres.js";
import { AvaliarLeitura } from "./aplicacao/avaliar-leitura.js";
import { SincronizarRegra } from "./aplicacao/sincronizar-regra.js";
import { config } from "./config.js";
import { PoliticaDeRepeticao } from "./dominio/politica-de-repeticao.js";

/** Raiz de composição: único ponto que conhece todas as camadas e liga portas a adaptadores. */
const logger = criarLogger("alertas");

const pool = new pg.Pool({ connectionString: config.databaseUrl });
await migrar(pool, config.databaseSchema);
const broker = await Broker.conectar({ url: config.rabbitmqUrl, logger });
aoEncerrar(logger, [() => broker.fechar(), () => pool.end()]);

const regras = new RepositorioDeRegrasPostgres(pool, config.databaseSchema);
const alertas = new RepositorioDeAlertasPostgres(pool, config.databaseSchema);
const avaliarLeitura = new AvaliarLeitura(
	regras,
	alertas,
	new PublicadorDeAlertasRabbitMQ(broker, logger),
	new RelogioDoSistema(config.fusoHorario),
	new PoliticaDeRepeticao(config.esperaMs),
);
const registro = await RegistroEmPostgres.criar(pool, config.databaseSchema);

await broker.consumir(filas.alertasLeituras, criarConsumidorDeLeituras(avaliarLeitura), {
	registro,
});
await broker.consumir(filas.alertasRegras, criarConsumidorDeRegras(new SincronizarRegra(regras)), {
	registro,
});
