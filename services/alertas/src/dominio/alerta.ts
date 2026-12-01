import type { EstadoDaRegra } from "./estado-da-regra.js";
import type { Leitura } from "./leitura.js";
import type { RegraDeAlerta } from "./regra-de-alerta.js";
import type { TipoDeRegra } from "./tipo-de-regra.js";

export interface DadosAlerta {
	id: string;
	regraId: string;
	imovelId: string;
	medidorId: string;
	tipo: TipoDeRegra;
	ocorridoEm: Date;
	potenciaW?: number;
	limiteW?: number;
	dia?: string;
	consumoKwh?: number;
	limiteKwh?: number;
}

export class Alerta {
	readonly id: string;
	readonly regraId: string;
	readonly imovelId: string;
	readonly medidorId: string;
	readonly tipo: TipoDeRegra;
	readonly ocorridoEm: Date;
	readonly potenciaW?: number;
	readonly limiteW?: number;
	readonly dia?: string;
	readonly consumoKwh?: number;
	readonly limiteKwh?: number;

	constructor(dados: DadosAlerta) {
		this.id = dados.id;
		this.regraId = dados.regraId;
		this.imovelId = dados.imovelId;
		this.medidorId = dados.medidorId;
		this.tipo = dados.tipo;
		this.ocorridoEm = dados.ocorridoEm;
		this.potenciaW = dados.potenciaW;
		this.limiteW = dados.limiteW;
		this.dia = dados.dia;
		this.consumoKwh = dados.consumoKwh;
		this.limiteKwh = dados.limiteKwh;
	}

	static gerar(params: {
		id: string;
		regra: RegraDeAlerta;
		leitura: Leitura;
		estado: EstadoDaRegra;
		dia: string;
	}): Alerta {
		const { id, regra, leitura, estado, dia } = params;

		if (regra.tipo === "POTENCIA") {
			return new Alerta({
				id,
				regraId: regra.id,
				imovelId: regra.imovelId,
				medidorId: regra.medidorId,
				tipo: "POTENCIA",
				ocorridoEm: leitura.ocorridoEm,
				potenciaW: leitura.potenciaW,
				limiteW: regra.limiteW ?? 0,
			});
		}

		return new Alerta({
			id,
			regraId: regra.id,
			imovelId: regra.imovelId,
			medidorId: regra.medidorId,
			tipo: "CONSUMO_DIARIO",
			ocorridoEm: leitura.ocorridoEm,
			dia,
			consumoKwh: estado.consumoDoDiaKwh(leitura),
			limiteKwh: regra.limiteKwh ?? 0,
		});
	}
}
