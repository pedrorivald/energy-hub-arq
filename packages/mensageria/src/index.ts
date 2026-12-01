export { Broker, type OpcoesDeConexao, type OpcoesDeConsumo } from "./broker.js";
export { aoEncerrar } from "./encerramento.js";
export { type RegistroDeEventosProcessados, RegistroEmMemoria } from "./idempotencia.js";
export {
	type ContextoDoTratador,
	type Desfecho,
	ErroNaoRecuperavel,
	type Passo,
	processarMensagem,
	proximoPasso,
	type TratadorDeEvento,
} from "./processamento.js";
export { type ExecutorDeSql, RegistroEmPostgres } from "./registro-em-postgres.js";
export {
	argumentosDaFila,
	type DefinicaoDeFila,
	EXCHANGE_MENSAGENS_MORTAS,
	filas,
	LIMITE_DE_TENTATIVAS,
	type Ligacao,
	ligacoesDaFila,
	nomeDaFilaDeMensagensMortas,
} from "./topologia.js";
