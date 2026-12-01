import nodemailer, { type Transporter } from "nodemailer";
import type { Email, EnviadorDeEmail } from "../../aplicacao/portas/enviador-de-email.js";

export interface OpcoesDoSmtp {
	host: string;
	porta: number;
	remetente: string;
}

/**
 * Limites de espera do SMTP, em ms. Os padrões do nodemailer (até 2 min para conectar) seguram
 * cada tentativa com o servidor fora do ar e atrasam por minutos a ida para a DLQ.
 */
const TIMEOUT_DE_CONEXAO_MS = 5_000;
const TIMEOUT_DE_INATIVIDADE_MS = 10_000;

/** Implementa a porta EnviadorDeEmail sobre SMTP (Mailpit em desenvolvimento). */
export class EnviadorDeEmailSmtp implements EnviadorDeEmail {
	private readonly transporte: Transporter;

	constructor(private readonly opcoes: OpcoesDoSmtp) {
		this.transporte = nodemailer.createTransport({
			host: opcoes.host,
			port: opcoes.porta,
			secure: false,
			ignoreTLS: true,
			dnsTimeout: TIMEOUT_DE_CONEXAO_MS,
			connectionTimeout: TIMEOUT_DE_CONEXAO_MS,
			greetingTimeout: TIMEOUT_DE_CONEXAO_MS,
			socketTimeout: TIMEOUT_DE_INATIVIDADE_MS,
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
