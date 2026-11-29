import type { Usage } from "@nickyzj2023/ai";
import {
	createXMLText,
	extractErrorMessage,
	logger,
	to,
} from "@nickyzj2023/utils";
import { safeParse } from "valibot";
import { startBiliLiveTimer } from "./common/bililive.js";
import config from "./common/config.js";
import { createApp, serve } from "./common/http-server.js";
import { setupSystemProxy } from "./common/system-proxy.js";
import {
	afterToolResult,
	beforeLLM,
	beforeToolCall,
} from "./onebot/before-llm/index.js";
import {
	GroupMessageEventSchema,
	isAtSelfSegment,
} from "./onebot/schemas/http-post.js";
import { makeReplyBody, replyLikeHuman } from "./onebot/utils/action.js";
import { sendGroupMessage } from "./onebot/utils/http.js";
import { extractTextFromSegments } from "./onebot/utils/segment.js";
import { afterTry } from "./openai/after-try/index.js";
import { contentToMessage, onebotToOpenAI } from "./openai/utils/convert.js";
import { generateContent } from "./openai/utils/generate-content.js";
import { injectMemory } from "./openai/utils/memory.js";
import { loadMessages, saveMessages } from "./openai/utils/messages.js";

setupSystemProxy();

const checkRequiredConfig = () => {
	if (!config.bot.selfId) {
		throw new Error("请在config.json中填写机器人QQ号（bot.selfId）");
	}
	if (!config.bot.onebotHttpPostPort) {
		throw new Error(
			"请在config.json中填写从协议端接收消息的端口号（bot.onebotHttpPostPort）",
		);
	}
};
checkRequiredConfig();

// LLBot（OneBot协议端）发送消息到此路由
const app = createApp();
app.post("/", async (c) => {
	// 验证请求体格式（无法处理的消息类型会丢弃）
	const body = await c.req.json();
	const validation = safeParse(GroupMessageEventSchema, body);
	if (!validation.success) {
		return c.body(null, 204);
	}
	// 过滤空消息
	const e = validation.output;
	if (!e.message.length) {
		return c.body(null, 204);
	}
	// 过滤非当前绑定机器人
	if (e.self_id !== Number(config.bot.selfId)) {
		return c.body(null, 204);
	}

	// 读取群聊消息
	const { group_id: groupId, user_id: userId } = e;
	const messages = await loadMessages(groupId);
	const isAtSelf = e.message.some(isAtSelfSegment);

	// 确保系统提示词没被吞（有些上下文操作方法在刚做出来时吞掉过）
	if (messages[0]?.role !== "system") {
		logger(`${groupId}的系统提示词被吞了`);
		return c.body(null, 204);
	}

	// 无需模型处理的消息，直接回复
	const segments = await beforeLLM(e);
	if (segments.length > 0) {
		// 推入程序处理后的消息
		const content = createXMLText("video", extractTextFromSegments(segments), {
			sender_id: userId,
			sender_name: e.sender.nickname,
		});
		messages.push(contentToMessage(content));
		// 发出消息
		if (isAtSelf) {
			return c.json(makeReplyBody(...segments));
		}
		await sendGroupMessage(groupId, segments);
		return c.body(null, 204);
	}

	// 排队锁
	// 锁名按group-{groupId}区分，不同群互不影响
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

			// 拦截不是@自己的消息，但有极小概率放行
			if (!isAtSelf && Math.random() > config.etc.replyProbabilityNotAt) {
				throw new Error();
			}

			// 注入临时记忆
			await injectMemory(messages, userId);
			hasInjectedMemory = true;

			// 模型生成回复内容
			const { content, ...rest } = await generateContent(messages, {
				beforeToolCall: (tce) => beforeToolCall(e, tce),
				afterToolResult: (tre, options) => afterToolResult(e, tre, options),
			});
			usage = rest.usage;
			if (!content.trim()) {
				throw new Error("模型生成了空消息，可能是故障或无语了");
			}

			// 分段回复消息
			await replyLikeHuman(content, groupId, {
				at: isAtSelf ? userId : undefined,
			});
		} catch (error) {
			return error;
		} finally {
			await afterTry(e, messages, {
				shouldRemoveInjectedMemory: hasInjectedMemory,
				usage,
			});
		}
		// 成功回复+afterResponse后保存消息
		await to(saveMessages(groupId, messages));
	});

	if (
		// 没有异常，或并非当前Realm的异常
		!Error.isError(error) ||
		// 不用上报的异常
		error.message === "" ||
		error.name === "ignore"
	) {
		return c.body(null, 204);
	}

	// 主动回复报错信息
	const message = extractErrorMessage(error);
	if (isAtSelf) {
		return c.json(makeReplyBody(message));
	}

	// 被动打印报错信息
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

// 退出程序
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
