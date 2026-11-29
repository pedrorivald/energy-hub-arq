import { EventoNaoPublicado } from "./erros.js";

/** Publica o evento de um cadastro já gravado; se o broker falhar, lança `EventoNaoPublicado`. */
export async function publicarCadastro(descricao: string, publicar: () => Promise<void>) {
	try {
		await publicar();
	} catch (erro) {
		throw new EventoNaoPublicado(
			`${descricao} foi gravado, mas o evento não foi publicado. Repita a requisição.`,
			{ cause: erro },
		);
	}
}
