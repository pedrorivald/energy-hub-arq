import type { EstadoDaRegra } from "./estado-da-regra.js";
import type { Leitura } from "./leitura.js";
import type { TipoDeRegra } from "./tipo-de-regra.js";

export interface DadosRegraDeAlerta {
	id: string;
	imovelId: string;
	medidorId: string;
	tipo: TipoDeRegra;
	limiteW?: number | null;
	limiteKwh?: number | null;
	ativa: boolean;
}

export class RegraDeAlerta {
	readonly id: string;
	readonly imovelId: string;
	readonly medidorId: string;
	readonly tipo: TipoDeRegra;
	readonly limiteW: number | null;
	readonly limiteKwh: number | null;
	readonly ativa: boolean;

	constructor(dados: DadosRegraDeAlerta) {
		this.id = dados.id;
		this.imovelId = dados.imovelId;
		this.medidorId = dados.medidorId;
		this.tipo = dados.tipo;
		this.limiteW = dados.limiteW ?? null;
		this.limiteKwh = dados.limiteKwh ?? null;
		this.ativa = dados.ativa;
	}

	violadaPor(leitura: Leitura, estado?: EstadoDaRegra): boolean {
		if (!this.ativa) {
			return false;
		}

		if (this.tipo === "POTENCIA") {
			if (this.limiteW === null) {
				return false;
			}
			return leitura.potenciaW > this.limiteW;
		}

		if (this.tipo === "CONSUMO_DIARIO") {
			if (this.limiteKwh === null || !estado) {
				return false;
			}
			return estado.consumoDoDiaKwh(leitura) > this.limiteKwh;
		}

		return false;
	}
}
