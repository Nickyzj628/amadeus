import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { getConnInfo } from "@hono/node-server/conninfo";
import { extractErrorMessage } from "@nickyzj2023/utils";
import { Hono } from "hono";
import { html } from "hono/html";
import { safeParse } from "valibot";
import { ConfigSchema } from "../schemas/config";
import { CONFIG_PATH } from "../utils/config";
import { ForbiddenPage, WebUIPage } from "./page";

const SCHEMA_PATH = resolve("dist/config.schema.json");
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);
const LOOPBACK_IPS = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);

const findAssetPath = (filename: string) => {
	const candidates = [
		// 生产环境：dist/index.mjs所在目录下的webui
		resolve(import.meta.dirname, "webui", filename),
		// 开发环境：src/webui目录下的静态资源（如styles.css）
		resolve(import.meta.dirname, filename),
		// 开发环境：Oat静态资源直接读node_modules
		resolve("node_modules/@knadh/oat", filename),
		// 开发环境兜底：已构建出的dist/webui/client.js
		resolve("dist/webui", filename),
	];
	return candidates.find((item) => {
		return existsSync(item);
	});
};

const parseHostHeader = (hostHeader: string | undefined) => {
	if (!hostHeader) {
		return "";
	}
	try {
		return new URL(`http://${hostHeader}`).hostname.replace(/^\[|\]$/g, "").toLowerCase();
	} catch {
		return "";
	}
};

const isLoopbackAddress = (address: string | undefined) => {
	if (!address) {
		return false;
	}
	return LOOPBACK_IPS.has(address.toLowerCase());
};

const readJsonFile = (path: string): unknown => {
	const raw = readFileSync(path, "utf-8");
	return JSON.parse(raw);
};

const readSchemaFile = (): unknown => {
	if (!existsSync(SCHEMA_PATH)) {
		return null;
	}
	try {
		return readJsonFile(SCHEMA_PATH);
	} catch {
		return null;
	}
};

const writeConfigAtomic = (data: unknown) => {
	const content = `${JSON.stringify(data, null, "\t")}\n`;
	const dir = dirname(CONFIG_PATH);
	const tempPath = join(dir, `.config.json.tmp-${process.pid}-${Date.now()}`);
	try {
		writeFileSync(tempPath, content, "utf-8");
		renameSync(tempPath, CONFIG_PATH);
	} catch (error) {
		if (existsSync(tempPath)) {
			rmSync(tempPath, { force: true });
		}
		throw error;
	}
};

const formatIssuePath = (path: Array<{ key: unknown }> | undefined) => {
	if (!path || path.length === 0) {
		return "根对象";
	}
	return path
		.map((item) => {
			return String(item.key);
		})
		.join(".");
};

const serveStaticAsset = (filename: string, contentType: string) => {
	return (c: { text: (body: string, status?: 200 | 404, headers?: Record<string, string>) => Response }) => {
		const file = findAssetPath(filename);
		if (!file) {
			return c.text(`找不到${filename}，请先运行pnpm build`, 404);
		}
		return c.text(readFileSync(file, "utf-8"), 200, {
			"Content-Type": `${contentType}; charset=utf-8`,
		});
	};
};

export const webuiApp = new Hono();

webuiApp.use("*", async (c, next) => {
	c.header("Cache-Control", "no-store");
	c.header("X-Content-Type-Options", "nosniff");
	c.header("X-Frame-Options", "DENY");

	// 仅允许本机回环访问，避免config.json里的密钥在局域网或公网泄露
	let remoteAddress: string | undefined;
	try {
		remoteAddress = getConnInfo(c).remote.address;
	} catch {
		remoteAddress = undefined;
	}
	if (remoteAddress && !isLoopbackAddress(remoteAddress)) {
		const isApi = c.req.path.includes("/api/");
		if (isApi) {
			return c.json({ error: "出于安全考虑，WebUI仅允许本机访问" }, 403);
		}
		return c.html(
			html`<!doctype html>${(<ForbiddenPage message="出于安全考虑，WebUI仅允许本机访问（请使用localhost或SSH端口转发）" />)}`,
			403,
		);
	}

	// 防DNS重绑定
	const hostHeader = c.req.header("host");
	const host = parseHostHeader(hostHeader);
	if (hostHeader && !LOOPBACK_HOSTS.has(host)) {
		return c.html(html`<!doctype html>${(<ForbiddenPage message="拒绝非本机Host访问WebUI" />)}`, 403);
	}

	// 写请求同源校验，防CSRF
	if (c.req.method === "PUT" || c.req.method === "POST" || c.req.method === "DELETE") {
		const origin = c.req.header("origin");
		if (origin) {
			try {
				const originUrl = new URL(origin);
				if (hostHeader && originUrl.host.toLowerCase() !== hostHeader.toLowerCase()) {
					return c.json({ error: "拒绝跨源修改配置" }, 403);
				}
			} catch {
				return c.json({ error: "无效的Origin请求头" }, 403);
			}
		}
	}

	await next();
});

webuiApp.get("/", (c) => {
	return c.html(html`<!doctype html>${(<WebUIPage />)}`);
});

webuiApp.get("/oat.min.css", serveStaticAsset("oat.min.css", "text/css"));
webuiApp.get("/oat.min.js", serveStaticAsset("oat.min.js", "application/javascript"));
webuiApp.get("/styles.css", serveStaticAsset("styles.css", "text/css"));
webuiApp.get("/client.js", serveStaticAsset("client.js", "application/javascript"));

webuiApp.get("/api/config", (c) => {
	try {
		const currentConfig = readJsonFile(CONFIG_PATH);
		const schema = readSchemaFile();
		return c.json({
			config: currentConfig,
			schema,
			path: CONFIG_PATH,
		});
	} catch (error) {
		return c.json({ error: `读取配置失败：${extractErrorMessage(error)}` }, 500);
	}
});

webuiApp.put("/api/config", async (c) => {
	let body: unknown;
	try {
		body = await c.req.json();
	} catch {
		return c.json({ error: "请求体不是合法的JSON" }, 400);
	}

	const validation = safeParse(ConfigSchema, body);
	if (!validation.success) {
		const issues = validation.issues.map((issue) => {
			return {
				path: formatIssuePath(issue.path),
				message: issue.message,
			};
		});
		return c.json(
			{
				error: "配置校验失败，未写入文件",
				issues,
			},
			400,
		);
	}

	const nextConfig = { ...validation.output };
	if (!nextConfig.$schema) {
		try {
			const existing = readJsonFile(CONFIG_PATH) as Record<string, unknown>;
			if (typeof existing.$schema === "string" && existing.$schema) {
				nextConfig.$schema = existing.$schema;
			} else if (existsSync(SCHEMA_PATH)) {
				nextConfig.$schema = "./config.schema.json";
			}
		} catch {
			if (existsSync(SCHEMA_PATH)) {
				nextConfig.$schema = "./config.schema.json";
			}
		}
	}

	try {
		writeConfigAtomic(nextConfig);
		return c.json({
			ok: true,
			config: nextConfig,
			message: "已保存到dist/config.json，重启机器人后生效",
		});
	} catch (error) {
		return c.json({ error: `写入配置失败：${extractErrorMessage(error)}` }, 500);
	}
});
