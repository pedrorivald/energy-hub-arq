import type { FastifyInstance } from "fastify";
import type { ConsultarAlertas } from "../../../aplicacao/consultar-alertas.js";
import type { ConsultarConsumo } from "../../../aplicacao/consultar-consumo.js";
import { FiltroDeAlertas, FiltroDeConsumo, ParametrosDoMedidor } from "./esquemas.js";

export interface CasosDeConsulta {
	consultarConsumo: ConsultarConsumo;
	consultarAlertas: ConsultarAlertas;
}

const UM_DIA_MS = 24 * 60 * 60 * 1000;

/** Rotas de Consulta: consumo por período (RF05) e histórico de alertas (RF09). */
export function registrarRotasDeConsulta(app: FastifyInstance, casos: CasosDeConsulta): void {
	app.get("/medidores/:medidorId/consumo", (requisicao) => {
		const { medidorId } = ParametrosDoMedidor.parse(requisicao.params);
		const filtro = FiltroDeConsumo.parse(requisicao.query);
		// Sem período informado: as últimas 24 horas.
		const ate = filtro.ate ?? new Date();
		const de = filtro.de ?? new Date(ate.getTime() - UM_DIA_MS);
		return casos.consultarConsumo.executar(medidorId, { de, ate }, filtro.limite);
	});

	app.get("/alertas", (requisicao) =>
		casos.consultarAlertas.executar(FiltroDeAlertas.parse(requisicao.query)),
	);
}
