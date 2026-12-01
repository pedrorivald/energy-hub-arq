import type { PayloadDe } from "@energyhub/contratos";

export interface RepositorioDoHistorico {
	registrarLeitura(eventId: string, leitura: PayloadDe<"LeituraColetada">): Promise<void>;
	registrarAlerta(alerta: PayloadDe<"AlertaGerado">): Promise<void>;
}
