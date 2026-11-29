/** Erros que os casos de uso lançam; o adaptador HTTP traduz cada um para um status. */
export class ErroDeAplicacao extends Error {
	override readonly name: string = "ErroDeAplicacao";
}

/** O recurso pedido não existe (HTTP 404). */
export class NaoEncontrado extends ErroDeAplicacao {
	override readonly name = "NaoEncontrado";
}

/** A requisição contradiz um cadastro existente (HTTP 409). */
export class Conflito extends ErroDeAplicacao {
	override readonly name = "Conflito";
}

/** A requisição é inválida para a regra de negócio (HTTP 400). */
export class RequisicaoInvalida extends ErroDeAplicacao {
	override readonly name = "RequisicaoInvalida";
}

/** O histórico gravado pela Ingestão não está disponível para consulta (HTTP 503). */
export class HistoricoIndisponivel extends ErroDeAplicacao {
	override readonly name = "HistoricoIndisponivel";
}

/**
 * O cadastro foi gravado, mas o evento não chegou ao broker (HTTP 503). Repetir a mesma
 * requisição grava de novo (sem duplicar) e publica o evento outra vez.
 */
export class EventoNaoPublicado extends ErroDeAplicacao {
	override readonly name = "EventoNaoPublicado";
}
