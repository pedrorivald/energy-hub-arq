import { describe, expect, it } from "vitest";
import { NotificarAlerta } from "./notificar-alerta.js";
import type { Email, EnviadorDeEmail } from "./portas/enviador-de-email.js";
import type { Envio, RepositorioDeEnvios } from "./portas/repositorio-de-envios.js";

class EnviadorEmMemoria implements EnviadorDeEmail {
	readonly enviados: Email[] = [];
	falhar = false;
	async enviar(email: Email): Promise<void> {
		if (this.falhar) throw new Error("SMTP indisponível");
		this.enviados.push(email);
	}
}

class EnviosEmMemoria implements RepositorioDeEnvios {
	readonly registros = new Map<string, Envio>();
	async jaEnviado(alertaId: string): Promise<boolean> {
		return this.registros.has(alertaId);
	}
	async registrar(envio: Envio): Promise<void> {
		if (!this.registros.has(envio.alertaId)) this.registros.set(envio.alertaId, envio);
	}
}

const base = { regraId: "r1", imovelId: "casa", geradoEm: "2026-11-29T17:03:10.000Z" };
const potencia = {
	...base,
	tipo: "POTENCIA" as const,
	alertaId: "a1",
	medidorId: "medidor-demo-2",
	potenciaW: 2797,
	limiteW: 2000,
};
const consumo = {
	...base,
	tipo: "CONSUMO_DIARIO" as const,
	alertaId: "a2",
	medidorId: "medidor-demo-1",
	dia: "2026-11-29",
	consumoKwh: 10.4,
	limiteKwh: 10,
};

function montar() {
	const enviador = new EnviadorEmMemoria();
	const envios = new EnviosEmMemoria();
	const agora = new Date("2026-11-29T17:03:12.000Z");
	const caso = new NotificarAlerta(envios, enviador, "morador@energyhub.local", () => agora);
	return { enviador, envios, caso };
}

describe("NotificarAlerta", () => {
	it("envia e registra o e-mail de alerta de POTENCIA (W, horário de Brasília)", async () => {
		const { enviador, envios, caso } = montar();

		expect(await caso.executar(potencia)).toBe("enviado");

		expect(enviador.enviados).toHaveLength(1);
		expect(enviador.enviados[0]?.destinatario).toBe("morador@energyhub.local");
		expect(enviador.enviados[0]?.texto).toBe(
			"Potência acima do limite: às 14:03 de 29/11, o medidor medidor-demo-2 registrou 2.797 W, acima do limite de 2.000 W.",
		);
		expect(envios.registros.get("a1")?.assunto).toBe(enviador.enviados[0]?.assunto);
	});

	it("envia e registra o e-mail de alerta de CONSUMO_DIARIO (kWh)", async () => {
		const { enviador, caso } = montar();

		expect(await caso.executar(consumo)).toBe("enviado");

		expect(enviador.enviados[0]?.texto).toBe(
			"Consumo do dia acima do limite: em 29/11, o medidor medidor-demo-1 chegou a 10,4 kWh, acima do limite de 10 kWh.",
		);
		expect(enviador.enviados[0]?.texto).not.toMatch(/\bW\b/);
	});

	it("não envia segundo e-mail para o mesmo alertaId", async () => {
		const { enviador, caso } = montar();

		await caso.executar(potencia);
		expect(await caso.executar({ ...potencia, potenciaW: 3000 })).toBe("ja-enviado");

		expect(enviador.enviados).toHaveLength(1);
	});

	it("não registra o envio se o SMTP falhar, permitindo nova tentativa", async () => {
		const { enviador, envios, caso } = montar();
		enviador.falhar = true;

		await expect(caso.executar(potencia)).rejects.toThrow("SMTP indisponível");
		expect(envios.registros.size).toBe(0);

		enviador.falhar = false;
		expect(await caso.executar(potencia)).toBe("enviado");
		expect(enviador.enviados).toHaveLength(1);
	});
});
