import type { JsonSchemaNode, Modality, TabId } from "./types";

export const TABS: Array<{ id: TabId; label: string; sepBefore?: boolean }> = [
	{ id: "bot", label: "机器人核心" },
	{ id: "models", label: "模型列表" },
	{ id: "apiKeys", label: "API密钥" },
	{ id: "mcpServers", label: "MCP服务" },
	{ id: "brec", label: "B站直播推送" },
	{ id: "relay", label: "模型中转" },
	{ id: "etc", label: "杂项设置" },
	{ id: "raw", label: "原始JSON", sepBefore: true },
];

export const MODALITIES: Array<{ id: Modality; label: string }> = [
	{ id: "text", label: "文本text" },
	{ id: "image", label: "图片image" },
	{ id: "audio", label: "音频audio" },
	{ id: "video", label: "视频video" },
];

export const MODEL_KNOWN_KEYS = new Set(["baseUrl", "model", "apiKey", "modalities", "context"]);
export const MCP_KNOWN_KEYS = new Set(["type", "url", "headers", "ignoredToolNames"]);

export const notify = (
	message: string,
	variant: "info" | "success" | "warning" | "danger" = "info",
	title?: string,
) => {
	window.ot?.toast(message, title, {
		variant,
		placement: "bottom-right",
	});
};

export const getSchemaDesc = (schema: JsonSchemaNode | null, path: string[], fallback = "") => {
	let node: JsonSchemaNode | null | undefined = schema;
	for (const seg of path) {
		if (!node) {
			return fallback;
		}
		if (seg === "[]") {
			node = node.items;
		} else if (seg === "*") {
			node =
				node.additionalProperties && typeof node.additionalProperties === "object"
					? node.additionalProperties
					: null;
		} else if (node.properties && Object.prototype.hasOwnProperty.call(node.properties, seg)) {
			node = node.properties[seg];
		} else {
			return fallback;
		}
	}
	return typeof node?.description === "string" && node.description ? node.description : fallback;
};

export const cloneJson = <T,>(value: T): T => {
	return JSON.parse(JSON.stringify(value)) as T;
};

export const extractExtra = (obj: Record<string, unknown>, knownKeys: Set<string>) => {
	const extra: Record<string, unknown> = {};
	for (const key of Object.keys(obj)) {
		if (!knownKeys.has(key)) {
			extra[key] = obj[key];
		}
	}
	return extra;
};

export const mergeExtra = <T extends Record<string, unknown>>(
	base: T,
	knownKeys: Set<string>,
	extra: Record<string, unknown>,
): T => {
	const next: Record<string, unknown> = {};
	for (const key of Object.keys(base)) {
		if (knownKeys.has(key)) {
			next[key] = base[key];
		}
	}
	for (const [key, value] of Object.entries(extra)) {
		if (!knownKeys.has(key)) {
			next[key] = value;
		}
	}
	return next as T;
};

export const parseNumberList = (text: string) => {
	return text
		.split(/[,，\s]+/)
		.map((item) => {
			return item.trim();
		})
		.filter(Boolean)
		.map((item) => {
			return Number(item);
		})
		.filter((num) => {
			return Number.isFinite(num);
		});
};

export const parseStringList = (text: string) => {
	return text
		.split(/[,，\n]+/)
		.map((item) => {
			return item.trim();
		})
		.filter(Boolean);
};
