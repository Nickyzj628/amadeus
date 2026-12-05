import { defineTool } from "@nickyzj2023/ai";
import { fetcher, to } from "@nickyzj2023/utils";
import { array, nullable, number, object, optional, safeParse, string } from "valibot";
import config from "@/common/config.js";

const ResponseSchema = object({
	results: array(
		object({
			/** 网页标题 */
			title: string(),
			/** 网页链接 */
			url: string(),
			/** 网页内容摘要 */
			snippet: optional(nullable(string())),
			/** 站点名称 */
			site_name: optional(nullable(string())),
			/** 发布时间，ISO 8601字符串 */
			date: optional(nullable(string())),
		}),
	),
});

export default defineTool(
	"web_search",
	"按query搜索网页，返回结构化的结果列表",
	{
		query: {
			type: "string",
			description:
				"搜索词。支持site:、-site:、引号等搜索语法。必须为1-128个Unicode字符，且不能全为空白",
			required: true,
		},
	},
	async ({ query }) => {
		const { tinyfish: apikey } = config.apiKeys;
		if (!apikey) {
			return "搜索失败：请先配置config.apiKeys.tinyfish，才能获得TinyFish联网搜索工具的使用能力";
		}

		const [error, response] = await to(
			fetcher().get("https://api.search.tinyfish.ai", {
				headers: {
					"X-API-Key": apikey,
				},
				params: {
					query,
				},
			}),
		);
		if (error) {
			return `搜索失败：${error.message}`;
		}

		const validation = safeParse(ResponseSchema, response);
		if (!validation.success) {
			return `搜索成功，但数据结构校验失败：${validation.issues[0].message}`;
		}

		const { results } = validation.output;
		if (results.length === 0) {
			return "搜索成功，但结果是空的";
		}
		return results;
	},
);
