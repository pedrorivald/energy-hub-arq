import type {
	AlertaRegistrado,
	Imovel,
	Leitura,
	Medidor,
	Periodo,
	RegraDeAlerta,
} from "../modelos.js";
import type {
	FiltroDeAlertas,
	LeitorDoHistorico,
	ResumoDoPeriodo,
} from "../portas/leitor-do-historico.js";
import type { PublicadorDeCadastros } from "../portas/publicador-de-cadastros.js";
import type { RepositorioDeCadastros } from "../portas/repositorio-de-cadastros.js";

/** Dublês em memória das portas da API, usados só nos testes dos casos de uso e das rotas. */
export class CadastrosEmMemoria implements RepositorioDeCadastros {
	readonly imoveisSalvos = new Map<string, Imovel>();
	readonly medidoresSalvos = new Map<string, Medidor>();
	readonly regrasSalvas = new Map<string, RegraDeAlerta>();

	async salvarImovel(imovel: Imovel) {
		this.imoveisSalvos.set(imovel.imovelId, imovel);
	}
	async imovel(imovelId: string) {
		return this.imoveisSalvos.get(imovelId) ?? null;
	}
	async imoveis() {
		return [...this.imoveisSalvos.values()];
	}
	async salvarMedidor(medidor: Medidor) {
		this.medidoresSalvos.set(medidor.medidorId, medidor);
	}
	async medidor(medidorId: string) {
		return this.medidoresSalvos.get(medidorId) ?? null;
	}
	async medidoresDoImovel(imovelId: string) {
		return [...this.medidoresSalvos.values()].filter((m) => m.imovelId === imovelId);
	}
	async salvarRegra(regra: RegraDeAlerta) {
		this.regrasSalvas.set(regra.regraId, regra);
	}
	async regra(regraId: string) {
		return this.regrasSalvas.get(regraId) ?? null;
	}
	async regrasDoMedidor(medidorId: string) {
		return [...this.regrasSalvas.values()].filter((r) => r.medidorId === medidorId);
	}
}

export class PublicadorEmMemoria implements PublicadorDeCadastros {
	readonly medidores: Medidor[] = [];
	readonly regras: RegraDeAlerta[] = [];
	/** Quando definido, a próxima publicação falha com este erro. */
	falha: Error | null = null;

	async publicarMedidor(medidor: Medidor) {
		this.falharSePedido();
		this.medidores.push(medidor);
	}
	async publicarRegra(regra: RegraDeAlerta) {
		this.falharSePedido();
		this.regras.push(regra);
	}
	private falharSePedido() {
		const falha = this.falha;
		this.falha = null;
		if (falha) throw falha;
	}
}

export class HistoricoEmMemoria implements LeitorDoHistorico {
	readonly leituras: Leitura[] = [];
	readonly alertasGravados: AlertaRegistrado[] = [];

	async resumoDoPeriodo(medidorId: string, periodo: Periodo): Promise<ResumoDoPeriodo> {
		const doPeriodo = this.doPeriodo(medidorId, periodo);
		return {
			quantidade: doPeriodo.length,
			primeira: doPeriodo[0] ?? null,
			ultima: doPeriodo.at(-1) ?? null,
			potenciaMaximaW: doPeriodo.length ? Math.max(...doPeriodo.map((l) => l.potenciaW)) : null,
		};
	}
	async leiturasDoPeriodo(medidorId: string, periodo: Periodo, limite: number) {
		return this.doPeriodo(medidorId, periodo).slice(0, limite);
	}
	async alertas(filtro: FiltroDeAlertas) {
		return this.alertasGravados
			.filter(
				(a) =>
					(!filtro.imovelId || a.imovelId === filtro.imovelId) &&
					(!filtro.medidorId || a.medidorId === filtro.medidorId) &&
					(!filtro.de || new Date(a.geradoEm) >= filtro.de) &&
					(!filtro.ate || new Date(a.geradoEm) < filtro.ate),
			)
			.sort((a, b) => b.geradoEm.localeCompare(a.geradoEm))
			.slice(0, filtro.limite);
	}
	private doPeriodo(medidorId: string, { de, ate }: Periodo) {
		return this.leituras
			.filter((l) => l.medidorId === medidorId && l.medidoEm >= de && l.medidoEm < ate)
			.sort((a, b) => a.medidoEm.getTime() - b.medidoEm.getTime());
	}
}
