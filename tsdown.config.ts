import { defineConfig } from "tsdown";

export default defineConfig({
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
    { from: "scripts/config.example.json" },
  ],
});
