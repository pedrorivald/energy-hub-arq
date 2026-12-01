import type { TratadorDeEvento } from "@energyhub/mensageria";
import type { AvaliarLeitura } from "../../aplicacao/avaliar-leitura.js";
import { Leitura } from "../../dominio/leitura.js";

/**
 * Adaptador de entrada: recebe `LeituraColetada` da fila do serviço (já validado e deduplicado pelo
 * pacote de mensageria) e chama AvaliarLeitura no fluxo (`correlationId`) da leitura.
 */
export function criarConsumidorDeLeituras(
	avaliarLeitura: AvaliarLeitura,
): TratadorDeEvento<"LeituraColetada"> {
	return async function tratarLeituraColetada(evento) {
		const { medidorId, potenciaW, energiaKwhAcumulada, medidoEm } = evento.payload;
		const leitura = new Leitura(medidorId, potenciaW, energiaKwhAcumulada, new Date(medidoEm));
		await avaliarLeitura.executar(leitura, evento.correlationId);
	};
}
