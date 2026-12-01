export interface DadosLeitura {
	medidorId: string;
	potenciaW: number;
	energiaAcumuladaKwh: number;
	ocorridoEm: Date | string;
}

export class Leitura {
	readonly medidorId: string;
	readonly potenciaW: number;
	readonly energiaAcumuladaKwh: number;
	readonly ocorridoEm: Date;

	constructor(dados: DadosLeitura) {
		this.medidorId = dados.medidorId;
		this.potenciaW = dados.potenciaW;
		this.energiaAcumuladaKwh = dados.energiaAcumuladaKwh;
		this.ocorridoEm =
			dados.ocorridoEm instanceof Date ? dados.ocorridoEm : new Date(dados.ocorridoEm);
	}
}
