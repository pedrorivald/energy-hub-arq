export interface Envio {
	alertaId: string;
	destinatario: string;
	assunto: string;
	enviadoEm: Date;
}

/** Porta de saída: registra cada e-mail enviado; `alertaId` identifica o envio (RF08). */
export interface RepositorioDeEnvios {
	jaEnviado(alertaId: string): Promise<boolean>;
	/** Idempotente: registrar o mesmo `alertaId` de novo não duplica nem falha. */
	registrar(envio: Envio): Promise<void>;
}
