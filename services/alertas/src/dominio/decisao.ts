import type { EstadoDaRegra } from "./estado-da-regra.js";

/** Resultado da PoliticaDeRepeticao: se alerta e qual estado gravar. */
export class Decisao {
	constructor(
		readonly alertar: boolean,
		readonly proximoEstado: EstadoDaRegra,
	) {}
}
