import { execFileSync } from "node:child_process";
import { logger } from "@nickyzj2023/utils";
import { EnvHttpProxyAgent, setGlobalDispatcher } from "undici";

const REG_KEY =
	"HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings";

/** 优先读https，没有再用http，和curl等工具的约定一致 */
const ENV_PROXY_KEYS = [
	"https_proxy",
	"HTTPS_PROXY",
	"http_proxy",
	"HTTP_PROXY",
] as const;

/** 读取整个Internet Settings键，返回“值名→值”映射；非Windows或读取失败时返回空表 */
const readInternetSettings = () => {
	const values = new Map<string, string>();
	if (process.platform !== "win32") {
		return values;
	}
	try {
		const output = execFileSync("reg", ["query", REG_KEY], {
			encoding: "utf8",
			windowsHide: true,
		});
		for (const line of output.split(/\r?\n/)) {
			// 形如"    ProxyServer    REG_SZ    http=127.0.0.1:7890"，值可能含空格或为空
			const matched = /^\s{2,}(\S+)\s+(REG_\S+)(?:\s+(.*))?$/.exec(line);
			const name = matched?.[1];
			if (name) {
				values.set(name, matched?.[3]?.trim() ?? "");
			}
		}
	} catch {
		// 注册表读不到就当作没有系统代理
	}
	return values;
};

/** 补全缺失的协议头，已带协议的原样保留 */
const toProxyUrl = (address: string) => {
	return /^[a-z][a-z0-9+.-]*:\/\//i.test(address) ? address : `http://${address}`;
};

/**
 * ProxyServer支持"host:port"和"http=host:port;https=host:port;socks=host:port"两种格式
 * @remarks socks单独返回，只为在跳过时给出明确提示
 */
const parseProxyServer = (server: string) => {
	if (!server.includes("=")) {
		const url = toProxyUrl(server);
		return { http: url, https: url, socks: undefined };
	}
	const entries = new Map<string, string>();
	for (const item of server.split(";")) {
		const [scheme, address] = item.split("=");
		const key = scheme?.trim().toLowerCase();
		const value = address?.trim();
		if (key && value) {
			entries.set(key, value);
		}
	}
	// 老版本Windows只写"http=..."，此时http/https共用同一地址
	const http = entries.get("http") ?? entries.get("https");
	const https = entries.get("https") ?? entries.get("http");
	const socks = entries.get("socks");
	return {
		http: http ? toProxyUrl(http) : undefined,
		https: https ? toProxyUrl(https) : undefined,
		socks: socks ? toProxyUrl(socks) : undefined,
	};
};

/**
 * 解析ProxyOverride的绕过列表
 * @remarks ProxyOverride用分号分隔，<local>表示不含点的主机名，这里近似成本机地址
 */
const parseProxyOverride = (override: string | undefined) => {
	const entries: string[] = [];
	const unsupported: string[] = [];
	for (const item of (override ?? "").split(";")) {
		const entry = item.trim();
		if (!entry) {
			continue;
		}
		if (entry.toLowerCase() === "<local>") {
			entries.push("localhost", "127.0.0.1", "::1");
			continue;
		}
		// <-loopback>表示“连本机也走代理”，这里一律让本地直连，不采纳
		if (entry.startsWith("<")) {
			continue;
		}
		// undici只认"*"和"*.域名"，类似"10.*"的规则会被当成普通域名匹配不到，直接丢弃
		if (entry.indexOf("*", 1) !== -1) {
			unsupported.push(entry);
			continue;
		}
		entries.push(entry);
	}
	if (unsupported.length > 0) {
		logger("undici不支持绕过这些域名：", unsupported.join(","));
	}
	return entries;
};

/**
 * 把系统代理应用到全局fetch
 * @remarks 环境变量优先，其次Windows系统代理；本地地址始终直连，必须在任何请求之前调用
 */
export const setupSystemProxy = () => {
	const envProxy = ENV_PROXY_KEYS.map((key) => {
		return process.env[key];
	}).find(Boolean);
	if (envProxy) {
		// 不传参数时EnvHttpProxyAgent自己读环境变量
		setGlobalDispatcher(new EnvHttpProxyAgent());
		logger("已启用环境变量代理", envProxy);
		return;
	}
	if (process.platform !== "win32") {
		return;
	}

	const settings = readInternetSettings();
	if (settings.get("ProxyEnable") !== "0x1") {
		if (settings.get("AutoConfigURL")) {
			logger("检测到PAC自动配置脚本，暂不支持，请改用http_proxy环境变量");
		}
		return;
	}

	const proxy = parseProxyServer(settings.get("ProxyServer") ?? "");
	if (!proxy.http && !proxy.https) {
		logger(
			proxy.socks
				? `系统代理${proxy.socks}是SOCKS协议，undici不支持，已跳过`
				: `无法解析系统代理地址，已跳过：${settings.get("ProxyServer") ?? ""}`,
		);
		return;
	}

	// 传入noProxy会让undici忽略环境变量里的NO_PROXY，所以这里手动合并
	const noProxy = [
		"localhost",
		"127.0.0.1",
		"::1",
		...parseProxyOverride(settings.get("ProxyOverride")),
		...(process.env.no_proxy ?? process.env.NO_PROXY ?? "").split(/[,\s;]+/),
	]
		.filter(Boolean)
		.filter((item, index, list) => {
			return list.indexOf(item) === index;
		})
		.join(",");

	setGlobalDispatcher(
		new EnvHttpProxyAgent({
			httpProxy: proxy.http,
			httpsProxy: proxy.https,
			noProxy,
		}),
	);
	logger("已启用系统代理", proxy.https ?? proxy.http, `noProxy=${noProxy}`);
};
