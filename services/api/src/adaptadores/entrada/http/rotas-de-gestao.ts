import type { FastifyInstance } from "fastify";
import type { CadastrarImovel } from "../../../aplicacao/cadastrar-imovel.js";
import type { CadastrarMedidor } from "../../../aplicacao/cadastrar-medidor.js";
import type { ConsultarCadastros } from "../../../aplicacao/consultar-cadastros.js";
import type { DefinirRegraDeAlerta } from "../../../aplicacao/definir-regra-de-alerta.js";
import {
	DefinicaoDeRegra,
	NovoImovel,
	NovoMedidor,
	ParametrosDaRegra,
	ParametrosDoImovel,
	ParametrosDoMedidor,
} from "./esquemas.js";

export interface CasosDeGestao {
	cadastrarImovel: CadastrarImovel;
	cadastrarMedidor: CadastrarMedidor;
	definirRegraDeAlerta: DefinirRegraDeAlerta;
	consultarCadastros: ConsultarCadastros;
}

/** Rotas de Gestão: imóveis (RF01), medidores (RF02) e regras de alerta (RF06, RF10). */
export function registrarRotasDeGestao(app: FastifyInstance, casos: CasosDeGestao): void {
	app.post("/imoveis", async (requisicao, resposta) => {
		const imovel = await casos.cadastrarImovel.executar(NovoImovel.parse(requisicao.body));
		return resposta.status(201).send(imovel);
	});

	app.get("/imoveis", () => casos.consultarCadastros.imoveis());

	app.get("/imoveis/:imovelId", (requisicao) => {
		const { imovelId } = ParametrosDoImovel.parse(requisicao.params);
		return casos.consultarCadastros.imovel(imovelId);
	});

	app.post("/imoveis/:imovelId/medidores", async (requisicao, resposta) => {
		const { imovelId } = ParametrosDoImovel.parse(requisicao.params);
		const dados = NovoMedidor.parse(requisicao.body);
		const { medidor, criado } = await casos.cadastrarMedidor.executar({ imovelId, ...dados });
		return resposta.status(criado ? 201 : 200).send(medidor);
	});

	app.get("/imoveis/:imovelId/medidores", (requisicao) => {
		const { imovelId } = ParametrosDoImovel.parse(requisicao.params);
		return casos.consultarCadastros.medidoresDoImovel(imovelId);
	});

	app.post("/medidores/:medidorId/regras", async (requisicao, resposta) => {
		const { medidorId } = ParametrosDoMedidor.parse(requisicao.params);
		const definicao = DefinicaoDeRegra.parse(requisicao.body);
		const regra = await casos.definirRegraDeAlerta.criar(medidorId, definicao);
		return resposta.status(201).send(regra);
	});

	app.get("/medidores/:medidorId/regras", (requisicao) => {
		const { medidorId } = ParametrosDoMedidor.parse(requisicao.params);
		return casos.consultarCadastros.regrasDoMedidor(medidorId);
	});

	app.put("/regras/:regraId", (requisicao) => {
		const { regraId } = ParametrosDaRegra.parse(requisicao.params);
		return casos.definirRegraDeAlerta.alterar(regraId, DefinicaoDeRegra.parse(requisicao.body));
	});

	app.delete("/regras/:regraId", (requisicao) => {
		const { regraId } = ParametrosDaRegra.parse(requisicao.params);
		return casos.definirRegraDeAlerta.desativar(regraId);
	});
}
