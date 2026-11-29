import type { PayloadDe } from "@energyhub/contratos";
import { type PerfilDeConsumo, potenciaMaximaW } from "./perfis.js";

export interface EstadoDoMedidor {
	medidorId: string;
	perfil: PerfilDeConsumo;
	/** Energia acumulada pelo medidor, em kWh. Só aumenta. */
	energiaKwhAcumulada: number;
	/** Leituras que ainda faltam no pico atual (0 = fora de pico). */
	leiturasDePicoRestantes: number;
}

/** Início da contagem usada para o acumulado inicial dos medidores simulados. */
const REFERENCIA = Date.UTC(2026, 0, 1);

/**
 * Estado inicial de um medidor. O acumulado inicial é o máximo que o perfil consumiria desde
 * 01/01/2026 até agora; assim, reiniciar o simulador nunca faz o acumulado diminuir, como em
 * um medidor real, e o consumo de um período (diferença do acumulado) nunca fica negativo.
 */
export function estadoInicial(
	medidorId: string,
	perfil: PerfilDeConsumo,
	agora: Date,
): EstadoDoMedidor {
	const horas = Math.max(agora.getTime() - REFERENCIA, 0) / 3_600_000;
	return {
		medidorId,
		perfil,
		energiaKwhAcumulada: arredondar((potenciaMaximaW(perfil) / 1000) * horas),
		leiturasDePicoRestantes: 0,
	};
}

/**
 * Gera a próxima leitura de um medidor e o estado seguinte (RF03). A energia acumulada cresce
 * com a potência da leitura durante o intervalo: 1.000 W por 1 hora = 1 kWh.
 */
export function gerarLeitura(
	estado: EstadoDoMedidor,
	intervaloMs: number,
	agora: Date,
	aleatorio: () => number = Math.random,
): { leitura: PayloadDe<"LeituraColetada">; estado: EstadoDoMedidor } {
	const { perfil } = estado;
	let restantes = estado.leiturasDePicoRestantes;
	if (restantes === 0 && perfil.picoW > 0 && aleatorio() < perfil.chanceDePico) {
		restantes = perfil.duracaoDoPico;
	}
	const emPico = restantes > 0;

	const alvoW = emPico ? perfil.picoW : perfil.baseW;
	const fator = 1 - perfil.variacao + aleatorio() * 2 * perfil.variacao;
	const potenciaW = Math.max(Math.round(alvoW * fator), 0);
	const horas = intervaloMs / 3_600_000;
	const energiaKwhAcumulada = arredondar(estado.energiaKwhAcumulada + (potenciaW / 1000) * horas);

	return {
		leitura: {
			medidorId: estado.medidorId,
			potenciaW,
			energiaKwhAcumulada,
			medidoEm: agora.toISOString(),
		},
		estado: {
			...estado,
			energiaKwhAcumulada,
			leiturasDePicoRestantes: emPico ? restantes - 1 : 0,
		},
	};
}

function arredondar(kwh: number): number {
	return Number(kwh.toFixed(6));
}
