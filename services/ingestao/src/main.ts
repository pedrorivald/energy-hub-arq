import { aoEncerrar, Broker, filas } from "@energyhub/mensageria";
import { criarLogger } from "@energyhub/observabilidade";
import pg from "pg";
import { criarConsumidorDeAlertas } from "./adaptadores/entrada/consumidor-de-alertas.js";
import { criarConsumidorDeLeituras } from "./adaptadores/entrada/consumidor-de-leituras.js";
import { criarConsumidorDeMedidores } from "./adaptadores/entrada/consumidor-de-medidores.js";
import { migrar } from "./adaptadores/saida/migracao.js";
import { RegistroDeEventosProcessadosPostgres } from "./adaptadores/saida/registro-de-eventos-processados-postgres.js";
import { RepositorioDeMedidoresPostgres } from "./adaptadores/saida/repositorio-de-medidores-postgres.js";
import { RepositorioDoHistoricoPostgres } from "./adaptadores/saida/repositorio-do-historico-postgres.js";
import { RegistrarAlerta } from "./aplicacao/registrar-alerta.js";
import { RegistrarLeitura } from "./aplicacao/registrar-leitura.js";
import { SincronizarMedidor } from "./aplicacao/sincronizar-medidor.js";
import { config } from "./config.js";

/** Raiz de composição: único ponto que conhece todas as camadas e liga portas a adaptadores. */
const logger = criarLogger("ingestao");

const pool = new pg.Pool({ connectionString: config.databaseUrl });
await migrar(pool, config.databaseSchema);
const broker = await Broker.conectar({ url: config.rabbitmqUrl, logger });
aoEncerrar(logger, [() => broker.fechar(), () => pool.end()]);

const medidores = new RepositorioDeMedidoresPostgres(pool, config.databaseSchema);
const historico = new RepositorioDoHistoricoPostgres(pool, config.databaseSchema);
const registro = new RegistroDeEventosProcessadosPostgres(pool, config.databaseSchema);

await broker.consumir(
	filas.ingestaoLeituras,
	criarConsumidorDeLeituras(new RegistrarLeitura(medidores, historico)),
	{ registro },
);
await broker.consumir(
	filas.ingestaoAlertas,
	criarConsumidorDeAlertas(new RegistrarAlerta(historico)),
	{ registro },
);
await broker.consumir(
	filas.ingestaoMedidores,
	criarConsumidorDeMedidores(new SincronizarMedidor(medidores)),
	{ registro },
);
