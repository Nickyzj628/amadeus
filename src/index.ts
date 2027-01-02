import { serve } from "@hono/node-server";
import type { Usage } from "@nickyzj2023/ai";
import { extractErrorMessage, logger, randomInt, to } from "@nickyzj2023/utils";
import { setupSystemProxy } from "@nickyzj2023/utils/node";
import { Hono } from "hono";
import { safeParse } from "valibot";
import { onebotToOpenAI } from "./onebot-openai";
import { afterToolResult, beforeLLM, beforeToolCall } from "./onebot/before-llm";
import { makeReplyBody, replyLikeHuman } from "./onebot/utils/action";
import { sendGroupMessage } from "./onebot/utils/http";
import { afterLLM } from "./openai/after-llm";
import { generateContent } from "./openai/utils/generate-content";
import { injectMemory } from "./openai/utils/memory";
import { loadMessages, saveMessages } from "./openai/utils/messages";
import { startRelayServer } from "./relay";
import { GroupMessageEventSchema, isAtSelfSegment } from "./schemas/http-post";
import { startBiliLiveTimer } from "./utils/bililive";
import config, { checkRequiredConfig } from "./utils/config";
import { webuiApp } from "./webui";

checkRequiredConfig();
setupSystemProxy();

const app = new Hono();

// 挂载WebUI配置页面：http://127.0.0.1:{config.bot.onebotHttpPostPort}/webui
const webuiEnabled = config.webui?.enabled ?? true;
if (webuiEnabled) {
	app.get("/webui/", (c) => {
		return c.redirect("/webui");
	});
	app.route("/webui", webuiApp);
}

// 在POST 127.0.0.1:{config.bot.onebotHttpPostPort}接收OneBot协议端的消息
app.post("/", async (c) => {
	// 跳过无法处理的消息类型
	const body = await c.req.json();
	const validation = safeParse(GroupMessageEventSchema, body);
	if (!validation.success) {
		return c.body(null, 204);
	}

	// 跳过空消息
	const e = validation.output;
	if (!e.message.length) {
		return c.body(null, 204);
	}

	// 跳过登错号的情况
	if (e.self_id !== Number(config.bot.selfId)) {
		return c.body(null, 204);
	}

	// 读取群聊消息
	const { group_id: groupId, user_id: userId } = e;
	const messages = await loadMessages(groupId);
	const isAtSelf = e.message.some(isAtSelfSegment);

	// 确保系统提示词没被吞
	if (messages[0]?.role !== "system") {
		logger(`${groupId}的系统提示词被吞了，最近写了什么操纵上下文的代码？`);
		return c.body(null, 204);
	}

	// 模型处理消息前的生命周期，有返回值=可以直接回复
	const segments = await beforeLLM(e, messages);
	if (segments.length > 0) {
		if (isAtSelf) {
			return c.json(makeReplyBody(...segments));
		}
		await sendGroupMessage(groupId, segments);
		return c.body(null, 204);
	}

	// 排队锁，锁名按group-{groupId}区分，不同群互不影响
	// 回调结束自动释放锁，异常也不会卡死队列
	// 消息响应失败时在回调函数里返回错误，先把锁释放，再慢慢处理错误
	const error = await navigator.locks.request(`group-${groupId}`, async () => {
		let hasInjectedMemory = false;
		let usage: Usage | undefined;
		try {
			// 调试模式
			// if (groupId !== 669751957) {
			// 	throw new Error("🚧施工中");
			// }

			// 转换消息到OpenAI API格式
			const currentMessages = await onebotToOpenAI(e);
			messages.push(...currentMessages);

			// 拦截不是@自己的消息，也有极小概率放行
			const allowPassive = randomInt(0, 999_999, true) < config.etc.replyProbabilityNotAt * 1_000_000;
			if (!isAtSelf && !allowPassive) {
				throw new Error();
			}

			// 注入记忆到上下文末尾
			await injectMemory(messages, userId);
			hasInjectedMemory = true;

			// 模型生成回复内容
			const { content, ...rest } = await generateContent(messages, {
				lineCountLimit: isAtSelf ? 4 : 1,
				beforeToolCall: (tce) => beforeToolCall(e, tce),
				afterToolResult: (tre, options) => afterToolResult(e, tre, options),
			});
			if (!content.trim()) {
				throw new Error("模型生成了空消息，可能是故障或无语了");
			}
			usage = rest.usage;

			// 分段回复消息
			await replyLikeHuman(content, groupId, {
				at: isAtSelf ? userId : undefined,
			});
		} catch (error) {
			// 报错留到锁外面解决
			return error;
		} finally {
			// 请求模型之后的生命周期，用于整理上下文
			await afterLLM(e, messages, {
				shouldRemoveInjectedMemory: hasInjectedMemory,
				usage,
			});
		}
		// 成功回复+afterTry后保存消息
		await to(saveMessages(groupId, messages));
	});

	// 不用上报的异常直接跳过
	if (!Error.isError(error) || error.message === "" || error.name === "ignore") {
		return c.body(null, 204);
	}

	// 回复报错信息
	const message = extractErrorMessage(error);
	if (isAtSelf) {
		return c.json(makeReplyBody(message));
	}
	logger(`抛出了一个异常：${message}`);
	return c.body(null, 204);
});

// 启动OneBot HTTP POST服务器
const server = serve({
	fetch: app.fetch,
	port: config.bot.onebotHttpPostPort,
});
server.on("listening", () => {
	logger("启动OneBot HTTP POST服务：", server.address());
	if (webuiEnabled) {
		logger("启动本地WebUI：", `http://127.0.0.1:${config.bot.onebotHttpPostPort}/webui`);
	}
});

// 启动模型中转服务
const relayServer = startRelayServer();

// 启动B站直播推送
const stopBiliLiveTimer = startBiliLiveTimer();

// 优雅退出程序
const onShutdown = async (signal: string) => {
	logger(`收到${signal}信号，正在关闭服务器...`);

	await saveMessages();
	stopBiliLiveTimer();

	let pending = relayServer ? 2 : 1;
	const onClose = () => {
		if (--pending === 0) {
			process.exit(0);
		}
	};
	server.close(onClose);
	relayServer?.close(onClose);
};
process.on("SIGINT", onShutdown);
process.on("SIGTERM", onShutdown);
