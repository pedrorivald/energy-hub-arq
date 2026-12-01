import type { PayloadDe } from "@energyhub/contratos";
import { criarLogger } from "@energyhub/observabilidade";
import { describe, expect, it } from "vitest";
import type { Medidor, RepositorioDeMedidores } from "./portas/repositorio-de-medidores.js";
import type { RepositorioDoHistorico } from "./portas/repositorio-do-historico.js";
import { RegistrarAlerta } from "./registrar-alerta.js";
import { RegistrarLeitura } from "./registrar-leitura.js";
import { SincronizarMedidor } from "./sincronizar-medidor.js";

class MedidoresEmMemoria implements RepositorioDeMedidores {
	readonly medidores = new Map<string, Medidor>();

	async medidor(medidorId: string) {
		return this.medidores.get(medidorId) ?? null;
	}

	async salvarMedidor(medidor: Medidor) {
		this.medidores.set(medidor.medidorId, medidor);
	}
}

class HistoricoEmMemoria implements RepositorioDoHistorico {
	readonly leituras: Array<{ eventId: string; leitura: PayloadDe<"LeituraColetada"> }> = [];
	readonly alertas: PayloadDe<"AlertaGerado">[] = [];

	async registrarLeitura(eventId: string, leitura: PayloadDe<"LeituraColetada">) {
		this.leituras.push({ eventId, leitura });
	}

	async registrarAlerta(alerta: PayloadDe<"AlertaGerado">) {
		this.alertas.push(alerta);
	}
}

const logger = criarLogger("ingestao-teste");
const eventId = "11111111-1111-4111-8111-111111111111";

describe("SincronizarMedidor", () => {
	it("grava ou atualiza o medidor e marca ativo false como não cadastrado", async () => {
		const medidores = new MedidoresEmMemoria();
		const sincronizar = new SincronizarMedidor(medidores);

		await sincronizar.executar({
			medidorId: "m1",
			imovelId: "casa",
			nome: "Ar",
			essencial: false,
			ativo: true,
		});
		expect(await medidores.medidor("m1")).toMatchObject({ ativo: true });

		await sincronizar.executar({
			medidorId: "m1",
			imovelId: "casa",
			nome: "Ar",
			essencial: false,
			ativo: false,
		});
		expect(await medidores.medidor("m1")).toMatchObject({ ativo: false });
	});
});

describe("RegistrarLeitura (RN04, RN05)", () => {
	it("descarta leitura de medidor não cadastrado ou inativo", async () => {
		const medidores = new MedidoresEmMemoria();
		const historico = new HistoricoEmMemoria();
		await medidores.salvarMedidor({ medidorId: "m1", imovelId: "casa", ativo: false });

		await new RegistrarLeitura(medidores, historico).executar(
			eventId,
			{
				medidorId: "m1",
				potenciaW: 3000,
				energiaKwhAcumulada: 12,
				medidoEm: "2026-11-29T17:00:00.000Z",
			},
			logger,
		);

		expect(historico.leituras).toEqual([]);
	});

	it("grava leitura de medidor ativo com o eventId", async () => {
		const medidores = new MedidoresEmMemoria();
		const historico = new HistoricoEmMemoria();
		await medidores.salvarMedidor({ medidorId: "m1", imovelId: "casa", ativo: true });
		const leitura = {
			medidorId: "m1",
			potenciaW: 3000,
			energiaKwhAcumulada: 12,
			medidoEm: "2026-11-29T17:00:00.000Z",
		};

		await new RegistrarLeitura(medidores, historico).executar(eventId, leitura, logger);

		expect(historico.leituras).toEqual([{ eventId, leitura }]);
	});
});

describe("RegistrarAlerta", () => {
	it("grava o payload inteiro do alerta no histórico", async () => {
		const historico = new HistoricoEmMemoria();
		const alerta = {
			tipo: "POTENCIA" as const,
			alertaId: "a1",
			regraId: "r1",
			medidorId: "m1",
			imovelId: "casa",
			potenciaW: 3000,
			limiteW: 2000,
			geradoEm: "2026-11-29T17:03:00.000Z",
		};

		await new RegistrarAlerta(historico).executar(alerta);

		expect(historico.alertas).toEqual([alerta]);
	});
});
