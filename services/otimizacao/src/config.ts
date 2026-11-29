export const config = {
	rabbitmqUrl: process.env.RABBITMQ_URL ?? "amqp://energyhub:energyhub@localhost:5672",
	databaseUrl:
		process.env.DATABASE_URL ?? "postgres://energyhub:energyhub@localhost:5432/energyhub",
	/** Schema do PostgreSQL exclusivo deste serviço (ver infra/postgres/init.sql). */
	databaseSchema: process.env.DATABASE_SCHEMA ?? "otimizacao",
} as const;
