import { aoEncerrar, Broker, filas, RegistroEmPostgres } from "@energyhub/mensageria";
import { criarLogger } from "@energyhub/observabilidade";
import pg from "pg";
import { criarConsumidorDeAlertas } from "./adaptadores/entrada/consumidor-de-alertas.js";
import { EnviadorDeEmailSmtp } from "./adaptadores/saida/enviador-de-email-smtp.js";
import { migrar } from "./adaptadores/saida/migracao.js";
import { RepositorioDeEnviosPostgres } from "./adaptadores/saida/repositorio-de-envios-postgres.js";
import { NotificarAlerta } from "./aplicacao/notificar-alerta.js";
import { config, smtp } from "./config.js";

/** Raiz de composição: único ponto que conhece todas as camadas e liga portas a adaptadores. */
const logger = criarLogger("notificacao");

const pool = new pg.Pool({ connectionString: config.databaseUrl });
await migrar(pool, config.databaseSchema);
const broker = await Broker.conectar({ url: config.rabbitmqUrl, logger });

const envios = new RepositorioDeEnviosPostgres(pool, config.databaseSchema);
const enviador = new EnviadorDeEmailSmtp(smtp);
const notificarAlerta = new NotificarAlerta(envios, enviador, smtp.destinatario);

aoEncerrar(logger, [() => broker.fechar(), () => enviador.fechar(), () => pool.end()]);

// O registro descarta `eventId` repetido; `envios.alerta_id` (PK) descarta o mesmo alerta com outro `eventId`.
await broker.consumir(filas.notificacaoAlertas, criarConsumidorDeAlertas(notificarAlerta), {
	registro: await RegistroEmPostgres.criar(pool, config.databaseSchema),
});
