import type { FastifyInstance } from "fastify";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CadastrarImovel } from "../../../aplicacao/cadastrar-imovel.js";
import { CadastrarMedidor } from "../../../aplicacao/cadastrar-medidor.js";
import { ConsultarAlertas } from "../../../aplicacao/consultar-alertas.js";
import { ConsultarCadastros } from "../../../aplicacao/consultar-cadastros.js";
import { ConsultarConsumo } from "../../../aplicacao/consultar-consumo.js";
import { DefinirRegraDeAlerta } from "../../../aplicacao/definir-regra-de-alerta.js";
import {
	CadastrosEmMemoria,
	HistoricoEmMemoria,
	PublicadorEmMemoria,
} from "../../../aplicacao/testes/portas-em-memoria.js";
import { criarServidor } from "./servidor.js";

let app: FastifyInstance;
let publicador: PublicadorEmMemoria;
let historico: HistoricoEmMemoria;

beforeEach(() => {
	const cadastros = new CadastrosEmMemoria();
	publicador = new PublicadorEmMemoria();
	historico = new HistoricoEmMemoria();
	app = criarServidor({
		cadastrarImovel: new CadastrarImovel(cadastros, () => "imovel-1"),
		cadastrarMedidor: new CadastrarMedidor(cadastros, publicador),
		definirRegraDeAlerta: new DefinirRegraDeAlerta(cadastros, publicador, () => "regra-1"),
		consultarCadastros: new ConsultarCadastros(cadastros),
		consultarConsumo: new ConsultarConsumo(cadastros, historico),
		consultarAlertas: new ConsultarAlertas(historico),
	});
});

afterEach(() => app.close());

async function cadastrarImovelEMedidor() {
	await app.inject({
		method: "POST",
		url: "/imoveis",
		payload: { nome: "Casa", endereco: "Rua A, 1" },
	});
	return app.inject({
		method: "POST",
		url: "/imoveis/imovel-1/medidores",
		payload: { medidorId: "medidor-demo-1", nome: "Ar-condicionado", essencial: false },
	});
}

describe("API REST", () => {
	it("responde ao healthcheck", async () => {
		const resposta = await app.inject({ method: "GET", url: "/health" });

		expect(resposta.json()).toEqual({ status: "ok" });
	});

	it("cadastra imóvel, medidor e regra (201) e lista os cadastros", async () => {
		const medidor = await cadastrarImovelEMedidor();
		const regra = await app.inject({
			method: "POST",
			url: "/medidores/medidor-demo-1/regras",
			payload: { tipo: "POTENCIA", limiteW: 2000 },
		});

		expect(medidor.statusCode).toBe(201);
		expect(regra.statusCode).toBe(201);
		expect(regra.json()).toMatchObject({ regraId: "regra-1", imovelId: "imovel-1", limiteW: 2000 });
		expect(publicador.medidores).toHaveLength(1);
		expect(publicador.regras).toHaveLength(1);

		const medidores = await app.inject({ method: "GET", url: "/imoveis/imovel-1/medidores" });
		const regras = await app.inject({ method: "GET", url: "/medidores/medidor-demo-1/regras" });
		expect(medidores.json()).toHaveLength(1);
		expect(regras.json()).toHaveLength(1);
	});

	it("responde 200 ao repetir o cadastro do mesmo medidor", async () => {
		await cadastrarImovelEMedidor();
		const repetido = await app.inject({
			method: "POST",
			url: "/imoveis/imovel-1/medidores",
			payload: { medidorId: "medidor-demo-1", nome: "Ar-condicionado", essencial: false },
		});

		expect(repetido.statusCode).toBe(200);
	});

	it("altera (PUT) e desativa (DELETE) uma regra", async () => {
		await cadastrarImovelEMedidor();
		await app.inject({
			method: "POST",
			url: "/medidores/medidor-demo-1/regras",
			payload: { tipo: "POTENCIA", limiteW: 2000 },
		});

		const alterada = await app.inject({
			method: "PUT",
			url: "/regras/regra-1",
			payload: { tipo: "CONSUMO_DIARIO", limiteKwh: 10 },
		});
		const desativada = await app.inject({ method: "DELETE", url: "/regras/regra-1" });

		expect(alterada.json()).toMatchObject({ tipo: "CONSUMO_DIARIO", limiteKwh: 10, ativa: true });
		expect(desativada.json()).toMatchObject({ ativa: false });
	});

	it("responde 400 com os campos inválidos", async () => {
		await cadastrarImovelEMedidor();
		const resposta = await app.inject({
			method: "POST",
			url: "/medidores/medidor-demo-1/regras",
			payload: { tipo: "CONSUMO_DIARIO", limiteW: 2000 },
		});

		expect(resposta.statusCode).toBe(400);
		expect(resposta.json().detalhes.join()).toMatch(/limiteKwh/);
	});

	it("responde 400 para JSON malformado", async () => {
		const resposta = await app.inject({
			method: "POST",
			url: "/imoveis",
			headers: { "content-type": "application/json" },
			payload: "{",
		});

		expect(resposta.statusCode).toBe(400);
		expect(resposta.json()).toHaveProperty("erro");
	});

	it("responde 404 para imóvel inexistente e rota desconhecida", async () => {
		const medidor = await app.inject({
			method: "POST",
			url: "/imoveis/nao-existe/medidores",
			payload: { medidorId: "m", nome: "Chuveiro", essencial: true },
		});
		const rota = await app.inject({ method: "GET", url: "/nao-existe" });

		expect(medidor.statusCode).toBe(404);
		expect(rota.statusCode).toBe(404);
	});

	it("responde 503 quando o evento não chega ao broker", async () => {
		await app.inject({
			method: "POST",
			url: "/imoveis",
			payload: { nome: "Casa", endereco: "Rua A, 1" },
		});
		publicador.falha = new Error("broker fora do ar");

		const resposta = await app.inject({
			method: "POST",
			url: "/imoveis/imovel-1/medidores",
			payload: { medidorId: "medidor-demo-1", nome: "Ar-condicionado", essencial: false },
		});

		expect(resposta.statusCode).toBe(503);
		expect(resposta.json().erro).toMatch(/Repita a requisição/);
	});

	it("consulta o consumo do período (RF05)", async () => {
		await cadastrarImovelEMedidor();
		const medidoEm = (hora: string) => new Date(`2026-11-17T${hora}:00Z`);
		historico.leituras.push(
			{
				medidorId: "medidor-demo-1",
				potenciaW: 800,
				energiaKwhAcumulada: 10,
				medidoEm: medidoEm("10:00"),
			},
			{
				medidorId: "medidor-demo-1",
				potenciaW: 2500,
				energiaKwhAcumulada: 12.5,
				medidoEm: medidoEm("11:00"),
			},
		);

		const resposta = await app.inject({
			method: "GET",
			url: "/medidores/medidor-demo-1/consumo?de=2026-11-17T00:00:00Z&ate=2026-11-18T00:00:00Z",
		});

		expect(resposta.statusCode).toBe(200);
		expect(resposta.json()).toMatchObject({
			consumoKwh: 2.5,
			potenciaMaximaW: 2500,
			quantidadeDeLeituras: 2,
			de: "2026-11-17T00:00:00.000Z",
		});
	});

	it("exige imovelId ou medidorId na consulta de alertas (RF09)", async () => {
		const semFiltro = await app.inject({ method: "GET", url: "/alertas" });
		const comFiltro = await app.inject({ method: "GET", url: "/alertas?imovelId=imovel-1" });

		expect(semFiltro.statusCode).toBe(400);
		expect(comFiltro.json()).toEqual([]);
	});

	it("serve a documentação OpenAPI no Swagger UI (/docs)", async () => {
		const pagina = await app.inject({ method: "GET", url: "/docs/" });
		const resposta = await app.inject({ method: "GET", url: "/docs/json" });
		const documento = resposta.json();

		expect(pagina.statusCode).toBe(200);
		expect(pagina.headers["content-type"]).toMatch(/html/);
		expect(documento.openapi).toBe("3.1.0");
		expect(Object.keys(documento.paths).sort()).toEqual([
			"/alertas",
			"/health",
			"/imoveis",
			"/imoveis/{imovelId}",
			"/imoveis/{imovelId}/medidores",
			"/medidores/{medidorId}/consumo",
			"/medidores/{medidorId}/regras",
			"/regras/{regraId}",
		]);
	});

	it("documenta as regras com os mesmos tipos e unidades que a API valida", async () => {
		const { components, paths } = (await app.inject({ method: "GET", url: "/docs/json" })).json();
		const tipos = components.schemas.DefinicaoDeRegra.oneOf.map(
			(opcao: { properties: Record<string, unknown> }) => Object.keys(opcao.properties).sort(),
		);
		const filtros = paths["/medidores/{medidorId}/consumo"].get.parameters.map(
			(p: { name: string }) => p.name,
		);

		expect(tipos).toEqual([
			["limiteW", "tipo"],
			["limiteKwh", "tipo"],
		]);
		expect(filtros).toEqual(["medidorId", "de", "ate", "limite"]);
	});
});
