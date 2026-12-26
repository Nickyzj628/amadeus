import { readFileSync } from "node:fs";
import { createServer } from "node:https";
import { serve } from "@hono/node-server";
import { extractErrorMessage, logger } from "@nickyzj2023/utils";
import { Hono } from "hono";
import { findModelByName } from "./openai/utils/model";
import config from "./utils/config";
import type { Model } from "@nickyzj2023/ai";

const relayApp = new Hono();

relayApp.use("*", async (c, next) => {
	const token = config.relay.masterPassword;
	if (token && c.req.header("authorization") !== `Bearer ${token}`) {
		return c.json({ error: { message: "Unauthorized" } }, 401);
	}
	await next();
});

relayApp.get("/models", (c) => {
	return c.json({
		object: "list",
		data: config.models.flatMap((model) =>
			model.model ? [{ id: model.model, object: "model" }] : [],
		),
	});
});

relayApp.post("/chat/completions", async (c) => {
	const rawBody = await c.req.text();

	// 解析模型
	let modelName: unknown;
	let model: Model | undefined;
	try {
		modelName = JSON.parse(rawBody).model;
		if (typeof modelName !== "string" || !modelName) {
			throw new Error("必须在请求体里指定一个model");
		}
		model = findModelByName(modelName);
		if (!model) {
			throw new Error(`配置里不存在这个模型: ${modelName}`)
		}
	} catch (e) {
		return c.json({ error: { message: extractErrorMessage(e) || "用JSON.parse解析请求体失败" } }, 400);
	}

	const upstream = await fetch(`${model.baseUrl}/chat/completions`, {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			...(model.apiKey ? { Authorization: `Bearer ${model.apiKey}` } : {}),
		},
		body: rawBody,
		signal: c.req.raw.signal,
	});

	// Node fetch会自动解压响应体，但保留了压缩相关响应头，中转前必须删掉
	const headers = new Headers(upstream.headers);
	headers.delete("content-encoding");
	headers.delete("content-length");
	headers.delete("transfer-encoding");

	return new Response(upstream.body, {
		status: upstream.status,
		statusText: upstream.statusText,
		headers,
	});
});

/** 启动模型中转服务（/models和/chat/completions），未启用时返回undefined */
export const startRelayServer = () => {
	if (!config.relay.enabled) {
		return undefined;
	}

	const ssl = config.relay.ssl;
	const server = ssl
		? serve({
			fetch: relayApp.fetch,
			port: config.relay.port,
			createServer,
			serverOptions: {
				cert: readFileSync(ssl.cert),
				key: readFileSync(ssl.key),
			},
		})
		: serve({
			fetch: relayApp.fetch,
			port: config.relay.port,
		});
	server.on("listening", () => {
		logger("模型中转服务已启动", server.address());
	});
	return server;
};
