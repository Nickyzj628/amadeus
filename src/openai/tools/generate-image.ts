import { defineTool } from "@nickyzj2023/ai";
import { fetcher, logger, to } from "@nickyzj2023/utils";
import { array, number, object, optional, safeParse, string } from "valibot";
import config from "@/utils/config";
import { sendGroupMessage } from "@/onebot/utils/http";
import { urlToImageSegment } from "@/onebot/utils/segment";
import { uploadToWebdav } from "@/utils/webdav";

// 真正要用的只有图片地址，其余都是元信息和消耗，缺了也不影响发图，所以一律optional
const ResponseSchema = object({
	created: optional(number()),
	data: array(
		object({
			url: string(),
		}),
	),
	output_format: optional(string()),
	size: optional(string()),
	usage: optional(
		object({
			input_tokens: optional(number()),
			input_tokens_details: optional(
				object({
					image_tokens: optional(number()),
					text_tokens: optional(number()),
				}),
			),
			output_tokens: optional(number()),
			total_tokens: optional(number()),
			images_count: optional(number()),
			input_image_count: optional(number()),
			output_image_count: optional(number()),
			output_image_type: optional(string()),
		}),
	),
});

export default defineTool(
	"generate_image",
	"生成一张图片。何时调用：用户主动要求你生成一张图片，且提供了生图提示词（prompt）",
	{
		prompt: {
			type: "string",
			description: "生图提示词，如：DeepSeek的Q版二次元形象图",
			required: true,
		},
	},
	async ({ groupId, prompt }) => {
		const api = fetcher("https://token.sensenova.cn/v1", {
			headers: {
				Authorization: `Bearer ${config.apiKeys.sensenova}`,
			},
		});
		const [error, response] = await to(
			api.post("/images/generations", {
				model: "sensenova-u1.6-lite",
				prompt,
				watermark: false,
				response_format: "url",
			}),
		);
		if (error) {
			return `图片生成失败：${error.message}`;
		}

		const validation = safeParse(ResponseSchema, response);
		if (!validation.success) {
			return `图片生成失败：${validation.issues[0].message}`;
		}

		const { data, usage } = validation.output;
		const { url } = data[0] ?? {};
		if (!url) {
			return "图片生成失败：服务调用成功，但未返回任何图片地址";
		}
		usage && logger("生成了一张图片，消耗", usage);

		// 上传到webdav
		const [error2, webdavUrl] = await to(uploadToWebdav(url, { filename: `sensenova-generated-${Date.now()}.png` }));
		if (error2) {
			logger(`图片未能上传到WebDav：${error2.message}`);
		}

		const finalUrl = webdavUrl || url;
		await sendGroupMessage(groupId, [urlToImageSegment(finalUrl)]);
		return `生成了一张图片：${finalUrl}\n已经发送给用户，你可以和TA继续对话，或者调用skip_reply就此打住`;
	},
);
