/** Valida o nome de schema vindo da configuração antes de usá-lo dentro do SQL. */
export function nomeDeSchema(nome: string): string {
	if (!/^[a-z_][a-z0-9_]*$/.test(nome)) throw new Error(`Nome de schema inválido: ${nome}`);
	return nome;
}
