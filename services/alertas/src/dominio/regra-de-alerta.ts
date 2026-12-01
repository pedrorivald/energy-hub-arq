import type { EstadoDaRegra } from "./estado-da-regra.js";
import type { Leitura } from "./leitura.js";
import type { TipoDeRegra } from "./tipo-de-regra.js";

/** Cópia local de uma regra de alerta definida na API. */
export class RegraDeAlerta {
	constructor(
		readonly regraId: string,
		readonly medidorId: string,
		readonly imovelId: string,
		readonly tipo: TipoDeRegra,
		/** Em W para POTENCIA e em kWh para CONSUMO_DIARIO. */
		readonly limite: number,
		readonly ativa: boolean,
	) {}

	/** RN01: potência da leitura acima do limite. RN07: consumo do dia acima do limite. */
	violadaPor(leitura: Leitura, estado: EstadoDaRegra): boolean {
		switch (this.tipo) {
			case "POTENCIA":
				return leitura.potenciaW > this.limite;
			case "CONSUMO_DIARIO":
				return estado.consumoDoDiaKwh(leitura) > this.limite;
		}
	}
}
