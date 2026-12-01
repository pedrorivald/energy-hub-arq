export interface Email {
	destinatario: string;
	assunto: string;
	texto: string;
}

/** Porta de saída: envia um e-mail (SMTP). Lança erro se o envio falhar, para a mensagem ser reentregue. */
export interface EnviadorDeEmail {
	enviar(email: Email): Promise<void>;
}
