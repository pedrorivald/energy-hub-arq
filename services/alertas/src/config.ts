export const config = {
	rabbitmqUrl: process.env.RABBITMQ_URL ?? "amqp://energyhub:energyhub@localhost:5672",
	databaseUrl:
		process.env.DATABASE_URL ?? "postgres://energyhub:energyhub@localhost:5432/energyhub",
	/** Schema do PostgreSQL exclusivo deste serviço (ver infra/postgres/init.sql). */
	databaseSchema: process.env.DATABASE_SCHEMA ?? "alertas",
	/** Fuso (IANA) em que o dia é contado na regra de consumo diário (RF10, RN07). */
	fusoHorario: process.env.ALERTAS_FUSO_HORARIO ?? "America/Sao_Paulo",
	/** Tempo mínimo de espera entre alertas consecutivos de potência (RN03), em ms. */
	esperaMs: Number(process.env.ALERTAS_ESPERA_MS ?? 300_000),
} as const;
