import type { EstadoDaRegra } from "../../dominio/estado-da-regra.js";
import type { RegraDeAlerta } from "../../dominio/regra-de-alerta.js";

export interface RepositorioDeRegras {
	salvar(regra: RegraDeAlerta): Promise<void>;
	buscarAtivasPorMedidor(medidorId: string): Promise<RegraDeAlerta[]>;
	buscarEstado(regraId: string): Promise<EstadoDaRegra | null>;
	salvarEstado(estado: EstadoDaRegra): Promise<void>;
}
