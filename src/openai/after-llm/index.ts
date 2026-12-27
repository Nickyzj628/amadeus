import type { GroupMessageEvent } from "@/schemas/http-post";
import config from "@/utils/config";
import { compact, type Message, type Usage } from "@nickyzj2023/ai";
import { to } from "@nickyzj2023/utils";
import { getSummarizePrompt } from "../../utils/prompt";
import { collectMemories, deleteInjectedMemory } from "../utils/memory";
import { modelRef } from "../utils/model";
import { summarizeNDay } from "./compact";

/**
 * 调用大模型之后（无论成败）的生命周期
 * @remarks 保证不抛异常
 */
export const afterLLM = async (
	_e: GroupMessageEvent,
	messages: Message[],
	options?: {
		shouldRemoveInjectedMemory?: boolean;
		usage?: Usage;
	},
) => {
	const { shouldRemoveInjectedMemory, usage } = options ?? {};

	// 清理注入的记忆
	if (shouldRemoveInjectedMemory) {
		deleteInjectedMemory(messages);
	}

	// 压缩N天前的消息
	// collectMemories: 总结前，采集待总结消息中的记忆点
	await to(summarizeNDay(messages, { beforeSummarize: collectMemories }));

	// 调用@nickyzj2023/ai的通用压缩方案（保留系统提示词、末尾{keepCount}条消息，保证不拆散tool消息组）
	// 1. tokens>60%：压缩工具调用结果（compactToolResults），压成模型精简后的文案
	// 2. tokens>70%：压缩图片/音频/视频消息（compactMediaMessages），压成一条<media>模型精简后的文案
	// 3. tokens>80%：总结历史消息（summarizeMessages），压成一条<summary>用户消息
	// 4. 总结失败兜底：按10%逐步丢弃旧消息（discardMessagesUntil），直到低于最低阈值
	await to(compact(messages, modelRef.current, {
		usage,
		...config.etc,
		summarizeOptions: {
			// 用getter让提示词只在真正触发总结时才加载
			get systemPrompt() {
				return getSummarizePrompt();
			},
			beforeSummarize: collectMemories,
			maxTokens: config.etc.budgetOfSummary,
		},
	}));
};
