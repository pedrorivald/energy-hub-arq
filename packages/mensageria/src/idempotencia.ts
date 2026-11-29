/**
 * Porta de idempotência (RN04): lembra quais `eventId` um consumidor já processou.
 *
 * O ideal é que a implementação real use o mesmo banco (e, se possível, a mesma transação)
 * do efeito do consumidor — ex.: tabela `eventos_processados (event_id PRIMARY KEY)` no
 * schema do serviço. Assim o efeito e o registro nunca divergem.
 */
export interface RegistroDeEventosProcessados {
	jaProcessado(eventId: string): Promise<boolean>;
	registrar(eventId: string): Promise<void>;
}

/**
 * Implementação em memória, limitada aos `capacidade` eventos mais recentes.
 * Serve para testes e para serviços sem estado; perde o histórico ao reiniciar.
 */
export class RegistroEmMemoria implements RegistroDeEventosProcessados {
	private readonly vistos = new Set<string>();

	constructor(private readonly capacidade = 10_000) {}

	async jaProcessado(eventId: string): Promise<boolean> {
		return this.vistos.has(eventId);
	}

	async registrar(eventId: string): Promise<void> {
		this.vistos.add(eventId);
		if (this.vistos.size > this.capacidade) {
			const maisAntigo = this.vistos.values().next().value;
			if (maisAntigo !== undefined) this.vistos.delete(maisAntigo);
		}
	}
}
