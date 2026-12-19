import config from "@/utils/config";
import { get } from "@/utils/util";
import { estimateTextTokens } from "@nickyzj2023/ai";
import { logger } from "@nickyzj2023/utils";
import fs from "node:fs";
import path from "node:path";

let dir: string | undefined;
const cache = new Map<string, string>();

/** 按模块位置定位提示词目录，不依赖启动时的工作目录 */
const getPromptsDir = () => {
	if (dir) {
		return dir;
	}

	const candidates = [
		// 生产环境：dist/index.mjs所在目录下的prompts
		path.resolve(import.meta.dirname, "prompts"),
		// 开发环境：src/utils/prompt.ts往上找到src/prompts
		path.resolve(import.meta.dirname, "../prompts"),
	];
	dir = candidates.find((dir) => fs.existsSync(dir));
	if (!dir) {
		throw new Error(`找不到提示词目录，已尝试：${candidates.join("、")}`);
	}
	return dir;
};

/** 加载提示词，替换其中的{xxx}变量，首次加载后常驻内存 */
const loadPrompt = (filename: string): string => {
	const cached = cache.get(filename);
	if (cached) {
		return cached;
	}

	const prompt = fs
		.readFileSync(path.join(getPromptsDir(), `${filename}.md`), "utf-8")
		.replace(/\{[^}]+\}/g, (match) => {
			const path = match.slice(1, -1);
			const value = get(config, path);
			return String(value || match);
		});
	logger(`载入提示词：${filename}（~${estimateTextTokens(prompt)}tokens）`);
	cache.set(filename, prompt);
	return prompt;
};

/** 维持人设的临时系统提示词 */
export const getIdentityAnchorPrompt = () => {
	return loadPrompt("identity-anchor");
};

/** 消息数量达到阈值时总结一部分消息 */
export const getSummarizePrompt = () => {
	return loadPrompt("summarize");
};

/** 常规聊天系统提示词 */
export const getSystemPrompt = () => {
	return loadPrompt("base");
};

/** 总结压缩前，从待丢弃的消息中采集记忆的系统提示词 */
export const getCollectMemoriesPrompt = () => {
	return loadPrompt("collect-memories");
};

/** 图片翻译提示词 */
export const getVisionUnderstandingPrompt = () => {
	return loadPrompt("vision-understanding");
};
