import { openaiTools } from "@/openai/tools";
import { findModelByModality, findNextModelByModality, modelRef } from "@/openai/utils/model";
import config from "@/utils/config";
import { checkUrlType, normalizeText } from "@/utils/util";
import {
	type Message,
	type Model,
	runAgent,
	type ToolCallEvent,
	type ToolResultEvent,
	type Usage,
} from "@nickyzj2023/ai";
import { compactStr, createXMLText, logger } from "@nickyzj2023/utils";
import { contentToMessage, urlToContentPart } from "../../onebot-openai";
import { getIdentityAnchorPrompt, getVisionUnderstandingPrompt } from "../../utils/prompt";

/**
 * 传入OpenAI API兼容的messages数组，返回大模型最终回复内容
 * @remarks 没有可用的模型/请求失败时会抛出异常
 */
export const generateContent = async (
	messages: Message[],
	options?: {
		/** 默认使用当前模型发请求，也可以临时更改 */
		model?: Model;
		/** 模型发出工具调用请求后、调用工具前的回调函数，可用于篡改e.args */
		beforeToolCall?: (e: ToolCallEvent) => void | Promise<void>;
		/** 调用工具后的回调函数，可用于篡改e.result */
		afterToolResult?: (e: ToolResultEvent, options: { turn: number }) => void | Promise<void>;
		/** 限制模型回复行数，默认4 */
		lineCountLimit?: number;
	},
) => {
	let {
		model = modelRef.current,
		beforeToolCall,
		afterToolResult,
		lineCountLimit = 4,
	} = options ?? {};
	if (!model) {
		throw new Error("当前没有可用的模型，请完善配置文件");
	}

	// 如果最新的用户发言中存在安全词，则巩固人设
	const userMessageIndex = messages.findLastIndex((message) => message.role === "user");
	const userMessage = messages[userMessageIndex];
	if (
		typeof userMessage?.content === "string" &&
		userMessage.content.includes(config.etc.safeWord)
	) {
		messages.splice(userMessageIndex, 0, {
			role: "system",
			content: createXMLText("system-reminder", getIdentityAnchorPrompt()),
		});
	}

	/**
	 * 发出请求
	 */
	let reasoning = "";
	let content = "";
	let usage: Usage | undefined;
	let turn = 1;
	let pass = false;
	let fallbackModel: Model | undefined;
	retry: while (!pass) {
		for await (const e of runAgent(model, messages, {
			stream: false,
			tools: openaiTools,
		})) {
			switch (e.type) {
				case "tool_call": {
					await beforeToolCall?.(e);
					logger(`调用工具：${e.name}`, e.args);
					break;
				}
				case "tool_result": {
					await afterToolResult?.(e, { turn });
					logger(
						`工具结果：${e.name}`,
						compactStr(e.result, { maxLength: 300, truncateMiddle: true }),
					);
					break;
				}
				case "done": {
					reasoning = e.reasoning ?? "";
					content = e.content;
					usage = e.usage;
					turn++;
					break;
				}
				case "error": {
					// 在config.json里轮换相同模态的模型，然后重试
					fallbackModel = findNextModelByModality(model);
					if (fallbackModel) {
						logger(`${model.model}不可用，已轮换为${fallbackModel.model}（${e.message}）`);
						model = fallbackModel;
						continue retry;
					}
					// 实在没招了才抛异常
					throw new Error(e.message);
				}
			}
		}

		// 检查回复内容有几行
		const lineCount = content.split(/\n+/).filter(Boolean).length;
		if (lineCount > lineCountLimit) {
			messages.push(
				contentToMessage(
					createXMLText(
						"system-reminder",
						`输出长度违反了系统提示词里的约定，请删减回复行数（当前${lineCount}行，最多${lineCountLimit}行）`,
					),
				),
			);
			logger(`回复行数超过限制，准备全修（${lineCount}行，最多${lineCountLimit}行）`);
		} else {
			pass = true;
		}
	}
	
	// 如果回复期间轮换过模型，则推一条system-reminder
	if (fallbackModel && modelRef.current !== fallbackModel) {
		modelRef.current = fallbackModel;
		messages.push({
			role: "user",
			content: createXMLText("system-reminder", `当前使用的模型：${fallbackModel.model}`)
		});
	}

	// 打印对话数据
	reasoning && logger("思考内容：", compactStr(reasoning));
	logger("回复内容：", compactStr(content));
	logger("本轮消耗：", usage, "\n");

	return {
		reasoning,
		content: normalizeText(content),
		usage,
	};
};

/**
 * 使用多模态模型，把视觉消息翻译成自然语言
 * @param url base64或公网可访问的URL
 * @throws 可能抛出异常
 */
export const visionToText = async (url: string, type: "image" | "video" | "audio" = "image") => {
	const urlType = checkUrlType(url);
	if (urlType !== "base64" && urlType !== "remote") {
		throw new Error(`不支持的URL：${url}`);
	}

	const visionModel = findModelByModality(type);
	if (!visionModel) {
		throw new Error(`未配置支持${type}的多模态模型，请完善config.json`);
	}

	const { content } = await generateContent(
		[
			contentToMessage([
				urlToContentPart(url, { type }),
				{ type: "text", text: getVisionUnderstandingPrompt() },
			]),
		],
		{ model: visionModel, lineCountLimit: Infinity },
	);
	return content;
};
