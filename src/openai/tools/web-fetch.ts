import config from "@/common/config.js";
import { defineTool } from "@nickyzj2023/ai";
import { fetcher, to } from "@nickyzj2023/utils";
import { array, nullable, object, safeParse, string } from "valibot";

// 注释出自TinyFish文档：https://docs.tinyfish.ai/tinyfetch/reference#response
const ResponseSchema = object({
	results: array(
		object({
			/** Page title, preferring og:title over <title>. null if not found. */
			title: nullable(string()),
			/** Meta description, preferring og:description over <meta name="description">. null if not found. */
			description: nullable(string()),
			/** Extracted page content */
			text: string(),
		}),
	),
	errors: array(
		object({
			/** Structured error code identifying the failure type. One of: target_http_error, page_not_found, target_unreachable, timeout, bot_blocked, empty_content, login_required, content_too_large, invalid_url, invalid_redirect_url, proxy_error, conditional_unsupported, selector_not_matched, selector_unsupported. */
			error: string(),
		}),
	),
});

export default defineTool(
	"web_fetch",
	"抓取网页，返回页面标题与Markdown格式的内容",
	{
		url: {
			type: "string",
			description: "要抓取的网页地址，长度不超过8192；必须为公网可访问的HTTP/HTTPS URL",
			required: true,
		},
	},
	async ({ url }) => {
		const { tinyfish: apikey } = config.apiKeys;
		if (!apikey) {
			return "抓取失败：请先配置config.apiKeys.tinyfish，才能获得TinyFish网页抓取工具的使用能力";
		}

		const [error, response] = await to(
			fetcher().post(
				"https://api.fetch.tinyfish.ai",
				{ urls: [url] },
				{
					headers: {
						"X-API-Key": apikey,
					},
				},
			),
		);
		if (error) {
			return `抓取失败：${error.message}`;
		}

		const validation = safeParse(ResponseSchema, response);
		if (!validation.success) {
			return `抓取失败：${validation.issues[0].message}`;
		}

		const { output } = validation;
		const err = output.errors[0];
		const res = output.results[0];
		if (err || !res) {
			return `抓取失败：${err?.error ?? "无法处理TinyFish返回的数据结构"}`;
		}
		return res;
	},
);
