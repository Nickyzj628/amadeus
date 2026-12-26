import config from "@/utils/config";
import { estimateTextTokens, getWeather } from "@nickyzj2023/ai";
import { loadMCPTools } from "@nickyzj2023/ai/mcp";
import { logger } from "@nickyzj2023/utils";
import changeModel from "./change-model";
import decodeAbbr from "./decode-abbr";
import deleteMemory from "./delete-memory";
import generateImage from "./generate-image";
import loadMemory from "./load-memory";
import saveMemory from "./save-memory";
import skipReply from "./skip-reply";
import webFetch from "./web-fetch";
import webSearch from "./web-search";

/**
 * 可直接传入/chat/completions的tools参数
 */
export const openaiTools = [
	changeModel,
	getWeather,
	decodeAbbr,
	skipReply,
	loadMemory,
	saveMemory,
	deleteMemory,
];

// 提供了特定平台的apikey时，启用特定工具
if (config.apiKeys.tinyfish) {
	openaiTools.push(webSearch, webFetch);
}
if (config.apiKeys.sensenova) {
	openaiTools.push(generateImage);
}

// 提供了MCP Servers时，启用MCP工具
if (Object.keys(config.mcpServers).length > 0) {
	openaiTools.push(...(await loadMCPTools(config.mcpServers)));
}

openaiTools.forEach((tool) => {
	logger(
		`启用工具：${tool.function.name}（~${estimateTextTokens(JSON.stringify(tool.function))}tokens）`,
	);
});
