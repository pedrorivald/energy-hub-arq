export interface Medidor {
	medidorId: string;
	imovelId: string;
	ativo: boolean;
}

export interface RepositorioDeMedidores {
	medidor(medidorId: string): Promise<Medidor | null>;
	salvarMedidor(medidor: Medidor): Promise<void>;
}
