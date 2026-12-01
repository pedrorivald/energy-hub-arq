import { aoEncerrar, Broker, filas, RegistroEmMemoria } from "@energyhub/mensageria";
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

// TODO(Pedro): trocar RegistroEmMemoria pelo registro persistente compartilhado de eventos_processados.
// A idempotência do envio já é garantida por `envios.alerta_id` (PK), independentemente dele.
await broker.consumir(filas.notificacaoAlertas, criarConsumidorDeAlertas(notificarAlerta), {
	registro: new RegistroEmMemoria(),
});
