export const config = {
	rabbitmqUrl: process.env.RABBITMQ_URL ?? "amqp://energyhub:energyhub@localhost:5672",
	databaseUrl:
		process.env.DATABASE_URL ?? "postgres://energyhub:energyhub@localhost:5432/energyhub",
	/** Schema do PostgreSQL exclusivo deste serviço (ver infra/postgres/init.sql). */
	databaseSchema: process.env.DATABASE_SCHEMA ?? "notificacao",
} as const;

export const smtp = {
	host: process.env.SMTP_HOST ?? "localhost",
	porta: Number(process.env.SMTP_PORTA ?? 1025),
	remetente: process.env.NOTIFICACAO_REMETENTE ?? "alertas@energyhub.local",
	/** Destinatário único enquanto não há cadastro de contatos (tenant único, premissa 1.7.2). */
	destinatario: process.env.NOTIFICACAO_DESTINATARIO ?? "morador@energyhub.local",
} as const;
