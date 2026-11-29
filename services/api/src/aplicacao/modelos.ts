import type { PayloadDe } from "@energyhub/contratos";

/** Imóvel cadastrado (RF01). Todo medidor pertence a exatamente um imóvel (RN02). */
export interface Imovel {
	imovelId: string;
	nome: string;
	endereco: string;
}

/**
 * Medidor cadastrado (RF02). O `medidorId` é o identificador do próprio dispositivo, o mesmo
 * que vem nas leituras. Tem a mesma forma do evento `MedidorCadastrado`.
 */
export type Medidor = PayloadDe<"MedidorCadastrado">;

/**
 * Regra de alerta (RF06, RF10). Tem a mesma forma do evento `RegraAlertaDefinida`: o `tipo`
 * define a unidade do limite (`limiteW` para POTENCIA, `limiteKwh` para CONSUMO_DIARIO).
 */
export type RegraDeAlerta = PayloadDe<"RegraAlertaDefinida">;

/** O que o usuário informa ao criar ou alterar uma regra: o tipo e o limite na unidade dele. */
export type DefinicaoDeRegra =
	| { tipo: "POTENCIA"; limiteW: number }
	| { tipo: "CONSUMO_DIARIO"; limiteKwh: number };

/** Alerta gravado no histórico pela Ingestão (RF09). Mesma forma do evento `AlertaGerado`. */
export type AlertaRegistrado = PayloadDe<"AlertaGerado">;

/** Leitura gravada no histórico pela Ingestão (RF04). */
export interface Leitura {
	medidorId: string;
	/** Potência instantânea, em W. */
	potenciaW: number;
	/** Energia acumulada pelo medidor, em kWh. */
	energiaKwhAcumulada: number;
	medidoEm: Date;
}

export interface Periodo {
	de: Date;
	ate: Date;
}
