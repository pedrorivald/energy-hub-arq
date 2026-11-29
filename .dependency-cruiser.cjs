/**
 * Regras de conformidade arquitetural (checklist 3.7 das specs), verificadas no CI com
 * `npm run arquitetura`. Camadas de cada serviço:
 *
 *   src/dominio      → regras de negócio puras (Clean Architecture completa: alertas, otimizacao)
 *   src/aplicacao    → casos de uso e portas (interfaces)
 *   src/adaptadores  → entrada (consumidores/HTTP) e saída (RabbitMQ, PostgreSQL, SMTP)
 *   src/main.ts      → raiz de composição (pode importar tudo)
 *
 * Dependências só apontam para dentro: adaptadores → aplicacao → dominio (ADR 0002).
 */

/** Bibliotecas de infraestrutura (broker, banco, HTTP, e-mail) e o adaptador de mensageria. */
const BIBLIOTECAS_DE_INFRA = [
	"amqplib",
	"pg",
	"pg-[^/]+",
	"postgres",
	"kysely",
	"drizzle-orm",
	"@prisma/[^/]+",
	"prisma",
	"typeorm",
	"knex",
	"mikro-orm",
	"@mikro-orm/[^/]+",
	"express",
	"fastify",
	"@fastify/[^/]+",
	"hono",
	"@hono/[^/]+",
	"koa",
	"@nestjs/[^/]+",
	"axios",
	"undici",
	"got",
	"nodemailer",
];
const INFRA = [`^node_modules/(${BIBLIOTECAS_DE_INFRA.join("|")})/`, "^packages/mensageria/"];
/** Módulos do Node que fazem I/O (rede, arquivos, processos). */
const IO_DO_NODE = "^(node:)?(http|https|http2|net|tls|dgram|dns|fs|fs/promises|child_process)$";

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
	forbidden: [
		{
			name: "dominio-puro",
			comment:
				"O domínio só depende de si mesmo: nada de aplicação, adaptadores, config, raiz de " +
				"composição ou pacotes @energyhub (contratos e mensageria ficam na borda) — ADR 0002.",
			severity: "error",
			from: { path: "^services/([^/]+)/src/dominio/" },
			to: {
				path: ["^services/$1/src/", "^packages/"],
				pathNot: "^services/$1/src/dominio/",
			},
		},
		{
			name: "dominio-sem-infraestrutura",
			comment: "O domínio não importa biblioteca de broker, banco, HTTP ou e-mail (checklist 3.7).",
			severity: "error",
			from: { path: "^services/[^/]+/src/dominio/" },
			to: { path: INFRA },
		},
		{
			name: "dominio-sem-io",
			comment: "O domínio não faz I/O (rede, arquivos, processos).",
			severity: "error",
			from: { path: "^services/[^/]+/src/dominio/" },
			to: { dependencyTypes: ["core"], path: IO_DO_NODE },
		},
		{
			name: "aplicacao-nao-conhece-adaptadores",
			comment:
				"Casos de uso dependem de portas (interfaces em aplicacao/portas), nunca das " +
				"implementações em adaptadores/ nem da raiz de composição.",
			severity: "error",
			from: { path: "^services/([^/]+)/src/aplicacao/" },
			to: { path: ["^services/$1/src/adaptadores/", "^services/$1/src/main\\.ts$"] },
		},
		{
			name: "aplicacao-sem-infraestrutura",
			comment:
				"Casos de uso não importam bibliotecas de broker, banco, HTTP ou e-mail; usam portas.",
			severity: "error",
			from: { path: "^services/[^/]+/src/aplicacao/" },
			to: { path: INFRA },
		},
		{
			name: "aplicacao-sem-io",
			comment: "Casos de uso não fazem I/O direto; usam portas.",
			severity: "error",
			from: { path: "^services/[^/]+/src/aplicacao/", pathNot: "\\.test\\.ts$" },
			to: { dependencyTypes: ["core"], path: IO_DO_NODE },
		},
		{
			name: "servicos-isolados",
			comment:
				"Serviços não importam código uns dos outros; conversam apenas por eventos " +
				"(@energyhub/contratos) — ADR 0001, RNF01.",
			severity: "error",
			from: { path: "^services/([^/]+)/" },
			to: { path: "^services/", pathNot: "^services/$1/" },
		},
		{
			name: "pacotes-nao-dependem-de-servicos",
			comment: "Pacotes compartilhados são base; nunca dependem de serviços.",
			severity: "error",
			from: { path: "^packages/" },
			to: { path: "^services/" },
		},
		{
			name: "contratos-puros",
			comment:
				"Contratos de eventos só descrevem e validam eventos: dependem apenas de zod e de " +
				"node:crypto, nunca de broker, banco ou outros pacotes.",
			severity: "error",
			from: { path: "^packages/contratos/" },
			to: {
				pathNot: ["^packages/contratos/", "^node_modules/zod/", "^node_modules/vitest/"],
				dependencyTypesNot: ["core", "type-only"],
			},
		},
		{
			name: "sem-ciclos",
			severity: "error",
			from: {},
			to: { circular: true },
		},
		{
			name: "sem-dependencia-nao-resolvida",
			severity: "error",
			from: {},
			to: { couldNotResolve: true },
		},
		{
			name: "sem-devdependency-em-producao",
			comment: "Código de produção não pode importar devDependencies (ex.: vitest).",
			severity: "error",
			from: { path: "^(packages|services)/[^/]+/src/", pathNot: "\\.test\\.ts$" },
			to: { dependencyTypes: ["npm-dev"] },
		},
	],
	options: {
		doNotFollow: { path: "node_modules" },
		exclude: { path: ["/dist/", "\\.tsbuildinfo$"] },
		tsPreCompilationDeps: true,
		tsConfig: { fileName: "tsconfig.base.json" },
		enhancedResolveOptions: {
			exportsFields: ["exports"],
			conditionNames: ["development", "import", "types", "default"],
			extensions: [".ts", ".js", ".json"],
		},
		reporterOptions: {
			text: { highlightFocused: true },
		},
	},
};
