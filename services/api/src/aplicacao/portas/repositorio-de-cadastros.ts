import type { Imovel, Medidor, RegraDeAlerta } from "../modelos.js";

/** Porta dos cadastros da API (Banco de Cadastros). */
export interface RepositorioDeCadastros {
	salvarImovel(imovel: Imovel): Promise<void>;
	imovel(imovelId: string): Promise<Imovel | null>;
	imoveis(): Promise<Imovel[]>;

	/** Cria ou atualiza o medidor (mesmo `medidorId`). */
	salvarMedidor(medidor: Medidor): Promise<void>;
	medidor(medidorId: string): Promise<Medidor | null>;
	medidoresDoImovel(imovelId: string): Promise<Medidor[]>;

	/** Cria ou atualiza a regra (mesmo `regraId`). */
	salvarRegra(regra: RegraDeAlerta): Promise<void>;
	regra(regraId: string): Promise<RegraDeAlerta | null>;
	regrasDoMedidor(medidorId: string): Promise<RegraDeAlerta[]>;
}
