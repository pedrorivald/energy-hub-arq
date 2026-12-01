import type { TratadorDeEvento } from "@energyhub/mensageria";
import type { SincronizarRegra } from "../../aplicacao/sincronizar-regra.js";
import { RegraDeAlerta } from "../../dominio/regra-de-alerta.js";

/**
 * Adaptador de entrada: recebe `RegraAlertaDefinida` (regra criada, alterada ou desativada na API)
 * e chama SincronizarRegra. O limite vem em W ou em kWh, conforme o tipo.
 */
export function criarConsumidorDeRegras(
	sincronizarRegra: SincronizarRegra,
): TratadorDeEvento<"RegraAlertaDefinida"> {
	return async function tratarRegraAlertaDefinida(evento, { logger }) {
		const p = evento.payload;
		const limite = p.tipo === "POTENCIA" ? p.limiteW : p.limiteKwh;
		await sincronizarRegra.executar(
			new RegraDeAlerta(p.regraId, p.medidorId, p.imovelId, p.tipo, limite, p.ativa),
		);
		logger.info(
			{ regraId: p.regraId, medidorId: p.medidorId, tipo: p.tipo, limite, ativa: p.ativa },
			"regra sincronizada",
		);
	};
}
