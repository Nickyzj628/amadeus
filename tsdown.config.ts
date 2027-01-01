import { defineConfig } from "tsdown";

export default defineConfig([
	{
		entry: ["src/index.ts"],
		format: ["esm"],
		platform: "node",
		outDir: "dist",
		clean: true,
		minify: true,
		shims: true,
		copy: [
			{
				from: "src/prompts/**/*.md",
				flatten: false,
			},
			{
				from: "src/webui/styles.css",
				to: "dist/webui",
			},
			{
				from: "node_modules/@knadh/oat/oat.min.css",
				to: "dist/webui",
			},
			{
				from: "node_modules/@knadh/oat/oat.min.js",
				to: "dist/webui",
			},
			{ from: "scripts/config.example.json" },
		],
	},
	{
		entry: { client: "src/webui/client.tsx" },
		format: ["iife"],
		platform: "browser",
		outDir: "dist/webui",
		clean: false,
		minify: true,
		dts: false,
		deps: {
			alwaysBundle: [/^hono/],
			onlyBundle: ["hono"],
		},
		outputOptions: {
			entryFileNames: "client.js",
		},
	},
]);
