export const config = {
	porta: Number(process.env.API_PORTA ?? 3000),
	rabbitmqUrl: process.env.RABBITMQ_URL ?? "amqp://energyhub:energyhub@localhost:5672",
	databaseUrl:
		process.env.DATABASE_URL ?? "postgres://energyhub:energyhub@localhost:5432/energyhub",
	/** Schema do PostgreSQL exclusivo deste serviço (ver infra/postgres/init.sql). */
	databaseSchema: process.env.DATABASE_SCHEMA ?? "api",
	/** Schema gravado pela Ingestão; a API só o lê (docs/04-modelo-c4.md, 4.7). */
	historicoSchema: process.env.HISTORICO_SCHEMA ?? "ingestao",
} as const;
