// ================================
// 手动构建产物，在tsdown前后做了一些微小的工作
// ================================

import { toJsonSchema } from "@valibot/to-json-schema";
import { execSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { ConfigSchema } from "../src/common/schemas/config.js";

const CONFIG_PATH = resolve("dist/config.json");
const BACKUP_PATH = resolve(".config.json.bak");
const SCHEMA_PATH = resolve("dist/config.schema.json");

const hasConfig = existsSync(CONFIG_PATH);

// --- tsdown前：备份config.json ---
if (existsSync(BACKUP_PATH)) {
	rmSync(BACKUP_PATH);
}
if (hasConfig) {
	copyFileSync(CONFIG_PATH, BACKUP_PATH);
}

// --- tsdown ---
try {
	execSync("tsdown", { stdio: "inherit" });
} finally {
	if (hasConfig && existsSync(BACKUP_PATH)) {
		copyFileSync(BACKUP_PATH, CONFIG_PATH);
		rmSync(BACKUP_PATH);
	}
}

// --- tsdown后：生成schema ---
const jsonSchema = toJsonSchema(ConfigSchema);

mkdirSync(dirname(SCHEMA_PATH), { recursive: true });
writeFileSync(SCHEMA_PATH, `${JSON.stringify(jsonSchema, null, "\t")}\n`);

if (hasConfig) {
	const config = JSON.parse(readFileSync(CONFIG_PATH, "utf-8"));
	config.$schema = "./config.schema.json";
	writeFileSync(CONFIG_PATH, `${JSON.stringify(config, null, "\t")}\n`);
}
