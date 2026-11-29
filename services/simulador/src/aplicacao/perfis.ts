/**
 * Perfil de consumo de um medidor simulado (RF03). A potência de cada leitura é a base ou,
 * durante um pico, a potência de pico, com uma variação aleatória em torno do valor.
 */
export interface PerfilDeConsumo {
	/** Potência típica fora dos picos, em W. */
	baseW: number;
	/** Potência durante um pico, em W. Use 0 para um perfil sem picos. */
	picoW: number;
	/** Chance (0 a 1) de um pico começar em cada leitura. */
	chanceDePico: number;
	/** Quantas leituras seguidas um pico dura. */
	duracaoDoPico: number;
	/** Variação aleatória em torno da potência (0,15 = até 15% para mais ou para menos). */
	variacao: number;
}

/** Perfis prontos. Outros podem ser criados ou alterados por `SIMULADOR_PERFIS` (JSON). */
export const PERFIS_PADRAO: Record<string, PerfilDeConsumo> = {
	/** Consumo estável em torno de 800 W, sem picos. */
	normal: { baseW: 800, picoW: 0, chanceDePico: 0, duracaoDoPico: 0, variacao: 0.15 },
	/** Em torno de 800 W, com picos de cerca de 3.000 W que duram 3 leituras. */
	picos: { baseW: 800, picoW: 3000, chanceDePico: 0.1, duracaoDoPico: 3, variacao: 0.15 },
};

/** Maior potência que o perfil pode gerar, em W. */
export function potenciaMaximaW(perfil: PerfilDeConsumo): number {
	return Math.max(perfil.baseW, perfil.picoW) * (1 + perfil.variacao);
}
