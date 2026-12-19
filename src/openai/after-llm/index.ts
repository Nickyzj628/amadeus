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

	// 无论成败，都清理注入的记忆
	if (shouldRemoveInjectedMemory) {
		deleteInjectedMemory(messages);
	}

	// 无论成败，都压缩N天前的消息
	// collectMemories: 总结前，采集待总结消息中的记忆点
	await to(summarizeNDay(messages, { beforeSummarize: collectMemories }));

	// 无论成败，都调用@nickyzj2023/ai的通用压缩方案
	await to(
		compact(messages, modelRef.current, {
			usage,
			...config.etc,
			summarizeOptions: {
				// 用getter让提示词只在真正触发总结时才加载
				get systemPrompt() {
					return getSummarizePrompt();
				},
				beforeSummarize: collectMemories,
			},
		}),
	);
};
