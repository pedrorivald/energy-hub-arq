import { z } from "zod";
import { PERFIS_PADRAO, type PerfilDeConsumo } from "./aplicacao/perfis.js";

const Perfil = z.object({
	baseW: z.number().nonnegative(),
	picoW: z.number().nonnegative(),
	chanceDePico: z.number().min(0).max(1),
	duracaoDoPico: z.number().int().nonnegative(),
	variacao: z.number().min(0).max(1),
});

/** Junta os perfis prontos com os definidos em JSON (ex.: `{"chuveiro": {"baseW": 0, ...}}`). */
export function lerPerfis(json: string | undefined): Record<string, PerfilDeConsumo> {
	if (!json) return PERFIS_PADRAO;
	return { ...PERFIS_PADRAO, ...z.record(z.string(), Perfil).parse(JSON.parse(json)) };
}

/**
 * Lê a lista de medidores no formato `id:perfil`, separados por vírgula
 * (ex.: `medidor-demo-1:normal,medidor-demo-2:picos`). Sem perfil, usa `normal`.
 */
export function lerMedidores(
	texto: string,
	perfis: Record<string, PerfilDeConsumo>,
): Array<{ medidorId: string; nomeDoPerfil: string; perfil: PerfilDeConsumo }> {
	return texto
		.split(",")
		.map((item) => item.trim())
		.filter(Boolean)
		.map((item) => {
			const [medidorId = "", nomeDoPerfil = "normal"] = item.split(":").map((p) => p.trim());
			const perfil = perfis[nomeDoPerfil];
			if (!medidorId || !perfil) {
				throw new Error(
					`SIMULADOR_MEDIDORES inválido em "${item}". Use id:perfil; perfis: ${Object.keys(perfis).join(", ")}.`,
				);
			}
			return { medidorId, nomeDoPerfil, perfil };
		});
}

const perfis = lerPerfis(process.env.SIMULADOR_PERFIS);

export const config = {
	rabbitmqUrl: process.env.RABBITMQ_URL ?? "amqp://energyhub:energyhub@localhost:5672",
	/**
	 * Medidores simulados e o perfil de consumo de cada um (RF03). Os IDs precisam estar
	 * cadastrados na API; leituras de medidor não cadastrado são descartadas (RN05).
	 */
	medidores: lerMedidores(process.env.SIMULADOR_MEDIDORES ?? "medidor-demo-1:normal", perfis),
	/** Intervalo entre leituras de cada medidor, em ms. */
	intervaloMs: Number(process.env.SIMULADOR_INTERVALO_MS ?? 5000),
} as const;
