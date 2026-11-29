import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		projects: [
			{
				extends: true,
				test: {
					name: "unidade",
					include: ["{packages,services}/*/src/**/*.test.ts"],
					exclude: ["**/*.integracao.test.ts", "**/node_modules/**", "**/dist/**"],
				},
			},
			{
				extends: true,
				test: {
					name: "integracao",
					include: ["{packages,services}/*/src/**/*.integracao.test.ts"],
					testTimeout: 30_000,
					hookTimeout: 30_000,
				},
			},
		],
	},
});
