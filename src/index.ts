import type { Usage } from "@nickyzj2023/ai";
import { extractErrorMessage, logger, to } from "@nickyzj2023/utils";
import { setupSystemProxy } from "@nickyzj2023/utils/node";
import { safeParse } from "valibot";
import { startBiliLiveTimer } from "./common/bililive.js";
import config, { checkRequiredConfig } from "./common/config.js";
import { createApp, serve } from "./common/http-server.js";
import { afterToolResult, beforeLLM, beforeToolCall } from "./onebot/before-llm/index.js";
import { GroupMessageEventSchema, isAtSelfSegment } from "./onebot/schemas/http-post.js";
import { makeReplyBody, replyLikeHuman } from "./onebot/utils/action.js";
import { sendGroupMessage } from "./onebot/utils/http.js";
import { afterTry } from "./openai/after-try/index.js";
import { onebotToOpenAI } from "./openai/utils/convert.js";
import { generateContent } from "./openai/utils/generate-content.js";
import { injectMemory } from "./openai/utils/memory.js";
import { loadMessages, saveMessages } from "./openai/utils/messages.js";

checkRequiredConfig();

setupSystemProxy();

// OneBot协议端通过config.onebotHttpPostPort端口发消息到这里
const app = createApp();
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
		logger(`${groupId}的系统提示词被吞了，最近写了什么操作上下文的代码？`);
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
			const allowPassive = Math.random() <= config.etc.replyProbabilityNotAt;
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
			await afterTry(e, messages, {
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

// 启动B站直播推送
const stopBiliLiveTimer = startBiliLiveTimer();

// 启动HTTP服务器
const server = serve(app, config.bot.onebotHttpPostPort);
server.on("listening", () => {
	logger("服务器已启动", server.address());
});

// 优雅退出程序
const onShutdown = async (signal: string) => {
	logger(`收到${signal}信号，正在关闭服务器...`);

	await saveMessages();
	stopBiliLiveTimer();

	server.close(() => {
		process.exit(0);
	});
};
process.on("SIGINT", onShutdown);
process.on("SIGTERM", onShutdown);
