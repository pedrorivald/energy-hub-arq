/** Leitura de um medidor, como o domínio a enxerga (vem de `LeituraColetada`). */
export class Leitura {
	constructor(
		readonly medidorId: string,
		/** Potência instantânea, em W. */
		readonly potenciaW: number,
		/** Energia acumulada pelo medidor, em kWh; nunca diminui. */
		readonly energiaKwhAcumulada: number,
		readonly medidoEm: Date,
	) {}
}
