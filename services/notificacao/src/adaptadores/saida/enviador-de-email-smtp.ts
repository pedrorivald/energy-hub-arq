import nodemailer, { type Transporter } from "nodemailer";
import type { Email, EnviadorDeEmail } from "../../aplicacao/portas/enviador-de-email.js";

export interface OpcoesDoSmtp {
	host: string;
	porta: number;
	remetente: string;
}

/** Implementa a porta EnviadorDeEmail sobre SMTP (Mailpit em desenvolvimento). */
export class EnviadorDeEmailSmtp implements EnviadorDeEmail {
	private readonly transporte: Transporter;

	constructor(private readonly opcoes: OpcoesDoSmtp) {
		this.transporte = nodemailer.createTransport({
			host: opcoes.host,
			port: opcoes.porta,
			secure: false,
			ignoreTLS: true,
		});
	}

	async enviar(email: Email): Promise<void> {
		await this.transporte.sendMail({
			from: this.opcoes.remetente,
			to: email.destinatario,
			subject: email.assunto,
			text: email.texto,
		});
	}

	fechar(): void {
		this.transporte.close();
	}
}
