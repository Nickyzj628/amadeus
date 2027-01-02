import { onebotToOpenAI } from "@/onebot-openai";
import { getGroupMessageHistory } from "@/onebot/utils/http";
import config from "@/utils/config";
import { loadJSON, saveJSON } from "@/utils/db";
import { estimateTokens, type Message } from "@nickyzj2023/ai";
import { createXMLText, logger, to } from "@nickyzj2023/utils";
import { getSystemPrompt } from "../../utils/prompt";
import { modelRef } from "./model";

const groupMessagesMap = new Map<number, Message[]>();

/** 提取消息的文本内容 */
const extractMessageText = (message: Message) => {
	if (typeof message.content === "string") {
		return message.content;
	}
	return message.content
		.filter((part) => part.type === "text")
		.map((part) => part.text)
		.join("\n");
};

/** 从末尾截取不超过token预算的消息 */
const truncateByBudget = (messages: Message[], budget: number) => {
	let tokens = 0;
	const result: Message[] = [];
	for (let i = messages.length - 1; i >= 0; i--) {
		const message = messages[i]!;
		const cost = estimateTokens([message]);
		if (tokens + cost > budget) {
			break;
		}
		result.unshift(message);
		tokens += cost;
	}
	return result;
};

/**
 * 从本地硬盘载入群消息时：
 * 1. 刷新系统提示词
 * 2. 追加一条当前模型名称的system-reminder
 * 3. 从onebot协议端补齐amadeus停止运行期间缺失的X token条历史消息
 */
const whenLoadFromLocal = async (groupId: number, messages: Message[], currentMessageId?: number) => {
	// 1.
	messages[0]!.content = getSystemPrompt();

	// 3. 先记录本地最后一条消息的内容，用来在历史消息中定位，必须在追加system-reminder之前取
	const lastMessage = messages.at(-1);
	let lastContent = lastMessage ? extractMessageText(lastMessage) : "";
	if (lastMessage?.role === "assistant") {
		lastContent = lastContent.split("\n")[0] ?? "";
	}

	// 2.
	messages.push({
		role: "user",
		content: createXMLText(
			"system-reminder",
			`当前使用的模型：${modelRef.current.model ?? config.models[0]?.model ?? "未知"}`,
		),
	});

	// 3.
	const budget = config.etc.budgetOfMissedMessages;
	const convertedCache = new Map<number, Message[]>();
	let count = 30;

	while (true) {
		// 让onebot协议端从腾讯那里拉取一批历史消息
		const [error, events] = await to(getGroupMessageHistory(groupId, count));
		if (error) {
			logger(`补齐群${groupId}历史消息失败：${error.message}`);
			break;
		}
		if (!events.length) {
			break;
		}

		// 按时间正序排列，并跳过当前正在处理的消息（稍后流程会自己写入上下文）
		events.sort((a, b) => a.time - b.time);
		const filteredEvents = events.filter((event) => event.message_id !== currentMessageId);

		// 把消息转换成openai格式（缓存已转换过的，避免重复处理）
		const historyMessages: Message[] = [];
		for (const event of filteredEvents) {
			let converted = convertedCache.get(event.message_id);
			if (!converted) {
				const [convertError, result] = await to(onebotToOpenAI(event));
				if (convertError) {
					logger(`转换历史消息失败：${convertError.message}`);
					continue;
				}
				converted = result;
				convertedCache.set(event.message_id, converted);
			}
			historyMessages.push(...converted);
		}

		// 从上一步的消息中寻找lastContent
		const foundIndex = lastContent
			? historyMessages.findLastIndex((message) => {
					return extractMessageText(message).includes(lastContent);
				})
			: -1;

		if (foundIndex >= 0) {
			// 如果找到 -> 从那里截断，拼接回messages
			messages.push(...historyMessages.slice(foundIndex + 1));
			break;
		}

		// 如果没找到 -> estimateTokens判断全部消息是否超过config.etc.budgetOfMissedMessages
		if (estimateTokens(historyMessages) > budget) {
			// 如果超过 -> 截断到未超过的部分，拼接回messages
			messages.push(...truncateByBudget(historyMessages, budget));
			break;
		}

		// 已经拉到底或到达上限，没有更多历史可以继续了，把没超过预算的历史都拼回去
		if (events.length < count || count >= 100) {
			messages.push(...historyMessages);
			break;
		}

		// 如果没超过 -> 继续循环，拉取更多历史消息，最多100条
		count = Math.min(count * 2, 100);
	}
};

/** 根据群号读取消息数组 */
export const loadMessages = async (groupId: number, currentMessageId?: number) => {
	// 如果在内存里，则直接返回
	let messages = groupMessagesMap.get(groupId);
	if (messages) {
		return messages;
	}

	// 从本地读取群消息
	let localMessages = await loadJSON<Message[]>(`/data/group/${groupId}.json`);
	if (!localMessages) {
		localMessages = [
			{
				role: "system",
				content: getSystemPrompt(),
			},
		];
	}
	await whenLoadFromLocal(groupId, localMessages, currentMessageId);

	// 常驻内存
	groupMessagesMap.set(groupId, localMessages);
	messages = localMessages;

	// 释放内存中不活跃的群消息
	if (groupMessagesMap.size > config.etc.maxActiveGroupCount) {
		for (const [id, messages] of groupMessagesMap) {
			// 不释放当前群、因为刚载入内存，马上要处理
			if (id === groupId) {
				continue;
			}

			// 不释放正在处理的群
			const isIdle = await navigator.locks.request(
				`group-${id}`,
				{ ifAvailable: true }, // 如果当前正在占用队列，会传递null给下面的回调
				(lock) => lock !== null, // 队列空闲 => true
			);
			if (!isIdle) {
				continue;
			}

			// 静默写回本地 + 释放群消息
			saveJSON(`/data/group/${id}.json`, messages)
				.then(() => {
					groupMessagesMap.delete(id);
					logger(`已释放不活跃的群消息：${id}`);
				})
				.catch((e) => {
					logger(`未能释放群消息：${e.message}`);
				});
		}
	}

	return messages;
};

/**
 * 根据群号保存消息数组
 * @remarks 如果传参有缺省，则把内存中的所有消息保存到本地
 */
export const saveMessages = async (groupId?: number, messages?: Message[]) => {
	// 如果省略 groupId，则视为保存所有群的消息
	if (!groupId) {
		for (const [groupId, messages] of groupMessagesMap) {
			await saveMessages(groupId, messages);
		}
		return;
	}

	await saveJSON(`/data/group/${groupId}.json`, messages ?? groupMessagesMap.get(groupId));
};
