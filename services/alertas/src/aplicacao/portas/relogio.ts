/** Porta de saída: o tempo e o dia vêm daqui, para os testes controlarem os dois (RN03, RN07). */
export interface Relogio {
	agora(): Date;
	/** Dia (AAAA-MM-DD) do instante, no fuso configurado. */
	diaDe(instante: Date): string;
}
