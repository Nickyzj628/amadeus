import config from "@/utils/config";
import { compact, type Message } from "@nickyzj2023/ai";
import { extractXmlTagContent, hasXMLTag, logger } from "@nickyzj2023/utils";
import { getSummarizePrompt } from "../../utils/prompt";
import { modelRef } from "../utils/model";

/**
 * 压缩{config.etc.summarizeNDay}天前的消息
 * @param messages 完整消息数组，会原地修改它
 * @returns 压缩的消息数量
 */
export const summarizeNDay = async (
	messages: Message[],
	options?: {
		beforeSummarize?: Parameters<typeof compact.summarizeMessages>[1]["beforeSummarize"];
	},
) => {
	// 1. 计算最大日期
	const maxDate = new Date();
	maxDate.setDate(maxDate.getDate() - config.etc.NDayToSummarize);
	maxDate.setHours(23);
	maxDate.setMinutes(59);
	maxDate.setSeconds(59);

	const isLTEMaxDate = (message: Message) => {
		if (typeof message.content !== "string") {
			return false;
		}
		const date = new Date(extractXmlTagContent(message.content, "time") || "");
		if (Number.isNaN(date.getTime())) {
			return false;
		}
		if (date <= maxDate) {
			return true;
		}
		return false;
	};

	// 1.1 快速判断第一条含有time的消息，是否已经超过maxDate
	const firstTimeMessage = messages.find((message) => {
		return typeof message.content === "string" && hasXMLTag(message.content, "time");
	});
	if (!firstTimeMessage || !isLTEMaxDate(firstTimeMessage)) {
		return;
	}

	// 2. 找到最后一条早于maxDate的消息
	const lastCompressibleIndex = messages.findLastIndex(isLTEMaxDate);
	if (lastCompressibleIndex === -1) {
		return;
	}

	const compressible = messages.slice(0, lastCompressibleIndex + 1);
	const reserved = messages.slice(lastCompressibleIndex + 1);

	// 3. 压缩
	await compact.summarizeMessages(compressible, {
		model: modelRef.current,
		systemPrompt: getSummarizePrompt(),
		beforeSummarize: options?.beforeSummarize,
		maxTokens: config.etc.budgetOfSummary,
	});

	// 4. 整理上下文
	messages.splice(0, messages.length, ...compressible, ...reserved);
	logger(`自动压缩了${maxDate.toLocaleString()}及之前的消息`);
};
