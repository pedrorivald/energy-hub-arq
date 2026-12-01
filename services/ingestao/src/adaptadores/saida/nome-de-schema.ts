export function nomeDeSchema(nome: string): string {
	if (!/^[a-z_][a-z0-9_]*$/.test(nome)) throw new Error("Nome de schema inválido");
	return nome;
}
