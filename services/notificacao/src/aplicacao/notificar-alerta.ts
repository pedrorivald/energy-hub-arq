import { type Alerta, montarConteudo } from "./conteudo-do-email.js";
import type { EnviadorDeEmail } from "./portas/enviador-de-email.js";
import type { RepositorioDeEnvios } from "./portas/repositorio-de-envios.js";

export type ResultadoDaNotificacao = "enviado" | "ja-enviado";

/** Caso de uso RF08: envia o e-mail de um alerta uma única vez por `alertaId`. */
export class NotificarAlerta {
	constructor(
		private readonly envios: RepositorioDeEnvios,
		private readonly enviador: EnviadorDeEmail,
		private readonly destinatario: string,
		private readonly agora: () => Date = () => new Date(),
	) {}

	async executar(alerta: Alerta): Promise<ResultadoDaNotificacao> {
		if (await this.envios.jaEnviado(alerta.alertaId)) return "ja-enviado";

		const { assunto, texto } = montarConteudo(alerta);
		// Se o SMTP falhar, o erro sobe e a mensagem é reentregue; nada foi registrado ainda.
		await this.enviador.enviar({ destinatario: this.destinatario, assunto, texto });
		await this.envios.registrar({
			alertaId: alerta.alertaId,
			destinatario: this.destinatario,
			assunto,
			enviadoEm: this.agora(),
		});
		return "enviado";
	}
}
