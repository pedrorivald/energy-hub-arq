/**
 * Declara no RabbitMQ a topologia (exchanges, filas, DLQs, bindings) definida em
 * `topologia.ts`. Roda uma vez antes dos serviços (serviço `topologia` no Docker Compose),
 * garantindo que eventos publicados fiquem retidos mesmo com consumidores fora do ar.
 *
 * `TOPOLOGIA_SERVICOS` (ex.: `ingestao,alertas,notificacao`) limita a declaração às filas dos
 * serviços que vão rodar; sem ela, declara todas. Isso evita que a fila de um serviço
 * desligado (ex.: Otimização, perfil `extras`) acumule mensagens indefinidamente.
 */
import { criarLogger } from "@energyhub/observabilidade";
import { Broker } from "../broker.js";
import { filas } from "../topologia.js";

const logger = criarLogger("topologia");
const url = process.env.RABBITMQ_URL ?? "amqp://energyhub:energyhub@localhost:5672";
const servicos = (process.env.TOPOLOGIA_SERVICOS ?? "")
	.split(",")
	.map((servico) => servico.trim())
	.filter(Boolean);

const selecionadas = Object.values(filas).filter(
	(fila) => servicos.length === 0 || servicos.includes(fila.servico),
);

try {
	const broker = await Broker.conectar({ url, logger });
	await broker.declararTopologia(selecionadas);
	await broker.fechar();
	logger.info({ filas: selecionadas.map((fila) => fila.nome) }, "topologia declarada");
} catch (erro) {
	logger.fatal({ err: erro }, "falha ao declarar a topologia");
	process.exitCode = 1;
}
