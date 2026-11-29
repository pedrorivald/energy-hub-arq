import { describe, expect, it } from "vitest";
import { lerMedidores, lerPerfis } from "./config.js";

describe("configuração do simulador", () => {
	it("lê id:perfil e usa o perfil normal quando omitido", () => {
		const medidores = lerMedidores(" m1:picos , m2 ", lerPerfis(undefined));

		expect(medidores.map((m) => [m.medidorId, m.nomeDoPerfil])).toEqual([
			["m1", "picos"],
			["m2", "normal"],
		]);
	});

	it("aceita perfis novos em JSON", () => {
		const perfis = lerPerfis(
			'{"chuveiro": {"baseW": 0, "picoW": 5500, "chanceDePico": 0.05, "duracaoDoPico": 4, "variacao": 0.05}}',
		);

		expect(lerMedidores("m1:chuveiro", perfis)[0]?.perfil.picoW).toBe(5500);
	});

	it("recusa perfil desconhecido e perfil mal definido", () => {
		expect(() => lerMedidores("m1:turbo", lerPerfis(undefined))).toThrow(/perfis: normal, picos/);
		expect(() => lerPerfis('{"x": {"baseW": -1}}')).toThrow();
	});
});
