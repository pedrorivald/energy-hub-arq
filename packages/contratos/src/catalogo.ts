import type { z } from "zod";
import { AlertaGeradoV1 } from "./eventos/alerta-gerado.js";
import { ComandoDispositivoEmitidoV1 } from "./eventos/comando-dispositivo-emitido.js";
import { LeituraColetadaV1 } from "./eventos/leitura-coletada.js";
import { MedidorCadastradoV1 } from "./eventos/medidor-cadastrado.js";
import { RegraAlertaDefinidaV1 } from "./eventos/regra-alerta-definida.js";

/** Exchange (tipo `topic`, durável) onde todos os eventos de domínio são publicados (ADR 0004). */
export const EXCHANGE_EVENTOS = "energyhub.eventos";

export interface DefinicaoDeEvento {
	/** Versão do contrato publicada hoje. Mudanças incompatíveis exigem nova versão. */
	readonly versao: number;
	/** Routing key usada na publicação no exchange `topic`. */
	readonly routingKey: string;
	/** Esquema do payload, validado na publicação e na entrada dos consumidores (RNF04). */
	readonly payload: z.ZodType;
}

/**
 * Catálogo único dos eventos de domínio (seção 2.3 das specs). É a fonte da verdade para
 * tipos, versões, routing keys e validação. Nomes de eventos são fatos no passado.
 */
export const catalogoDeEventos = {
	LeituraColetada: {
		versao: 1,
		routingKey: "leitura.coletada",
		payload: LeituraColetadaV1,
	},
	AlertaGerado: {
		versao: 1,
		routingKey: "alerta.gerado",
		payload: AlertaGeradoV1,
	},
	ComandoDispositivoEmitido: {
		versao: 1,
		routingKey: "dispositivo.comando-emitido",
		payload: ComandoDispositivoEmitidoV1,
	},
	RegraAlertaDefinida: {
		versao: 1,
		routingKey: "regra-alerta.definida",
		payload: RegraAlertaDefinidaV1,
	},
	MedidorCadastrado: {
		versao: 1,
		routingKey: "medidor.cadastrado",
		payload: MedidorCadastradoV1,
	},
} as const satisfies Record<string, DefinicaoDeEvento>;

export type Catalogo = typeof catalogoDeEventos;

/** Nome de um evento de domínio (`"LeituraColetada"`, `"AlertaGerado"`, ...). */
export type TipoDeEvento = keyof Catalogo;

/** Payload (já validado) de um tipo de evento. */
export type PayloadDe<T extends TipoDeEvento> = z.output<Catalogo[T]["payload"]>;

/** Lista de todos os tipos conhecidos, útil para iterar o catálogo. */
export const tiposDeEvento = Object.keys(catalogoDeEventos) as TipoDeEvento[];

export function ehTipoDeEvento(valor: string): valor is TipoDeEvento {
	return Object.hasOwn(catalogoDeEventos, valor);
}

export function routingKeyDe(tipo: TipoDeEvento): string {
	return catalogoDeEventos[tipo].routingKey;
}
