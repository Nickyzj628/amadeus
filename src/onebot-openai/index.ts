import { checkUrlType } from "@/utils/util";
import {
	isAtSegment,
	isAudioSegment,
	isForwardSegment,
	isImageSegment,
	isReplySegment,
	isTextSegment,
	isVideoSegment,
	type MinimalMessageEvent,
} from "@/schemas/http-post";
import { modelRef } from "@/openai/utils/model";
import type { ContentPart, Message } from "@nickyzj2023/ai";
import { createXMLText, to } from "@nickyzj2023/utils";
import {
	forwardSegmentToEvents,
	replySegmentToEvent,
	stringifyAudioSegment,
	stringifyImageSegment,
	stringifyVideoSegment,
} from "./segment";

/** 构造 OpenAI API 消息对象 */
export const contentToMessage = (
	content: Message["content"],
	options?: {
		/**
		 * 指定消息对应的角色
		 * @default "user"
		 */
		role?: Message["role"];
		/** 指定消息对应的工具调用 ID */
		tool_call_id?: string;
	},
): Message => {
	const { role = "user", ...restOptions } = options ?? {};

	return {
		role,
		content,
		...restOptions,
	};
};

/**
 * 构造 OpenAI API 视觉类型的消息 content[] 字段
 * @param type 图片、音频、视频
 * @param url base64 或公网可访问的 URL
 * @param format 音频必填，如 "wav"
 */
export const urlToContentPart = (
	url: string,
	options?: {
		type?: "image" | "video" | "audio";
		format?: string;
	},
) => {
	const { type = "image", format = "wav" } = options ?? {};

	const _type = type === "image" ? "image_url" : type === "video" ? "video_url" : "input_audio";

	const contentPart: Record<string, any> = {
		type: _type,
		[_type]: {
			url,
		},
	};

	if (_type === "input_audio") {
		contentPart[_type].format = format;
		// 音频的base64/url都应该放到data字段，而不是url
		delete contentPart[_type].url;
		contentPart[_type].data = url.split("base64,").at(-1);
	}

	return contentPart as ContentPart;
};

export const buildMessageXML = (props: {
	isQuoted?: boolean;
	userId: number;
	nickname: string;
	body: string;
	mentionedUserIds?: string[];
}) => {
	return createXMLText(
		"message",
		`
					${props.isQuoted ? createXMLText("is_quoted", props.isQuoted) : ""}
					${createXMLText("user_id", props.userId)}
					${createXMLText("user_name", props.nickname)}
					${createXMLText("body", props.body)}
					${props.mentionedUserIds?.length ? createXMLText("mentioned_user_ids", props.mentionedUserIds.join(",")) : ""}
					${createXMLText("time", new Date().toLocaleString())}`,
	).replace(/[\t\n]+/g, (m) => [...new Set(m)].join(""));
};

/**
 * 把消息格式从OneBot转成OpenAI API
 * @remarks 保证安全返回消息对象
 */
export const onebotToOpenAI = async (
	e: MinimalMessageEvent,
	options?: {
		/** 是否为被引用的上下文消息 */
		isQuoted?: boolean;
	},
) => {
	const {
		sender: { nickname, user_id: userId },
	} = e;
	const { isQuoted = false } = options ?? {};

	const { modalities } = modelRef.current;

	const bodyItems: string[] = [];
	const imageItems: string[] = [];
	const videoItems: string[] = [];
	const audioItems: string[] = [];

	const mentionedUserIds: string[] = [];
	const quotedMessages: Message[] = [];

	/**
	 * 解析消息段数组
	 * 越高频的消息类型，if语句越靠前
	 */
	for (const segment of e.message) {
		// @某人
		if (isAtSegment(segment)) {
			mentionedUserIds.push(segment.data.qq);
		}
		// 文字
		if (isTextSegment(segment)) {
			bodyItems.push(segment.data.text);
		}
		// 图片：转成base64/自然语言
		else if (isImageSegment(segment)) {
			imageItems.push(
				await stringifyImageSegment(segment, {
					hasImageModality: modalities?.includes("image"),
				}),
			);
		}
		// 音频：转成wav -> 转成base64 / 上传到WebDAV、转译成自然语言
		else if (isAudioSegment(segment)) {
			audioItems.push(
				await stringifyAudioSegment(segment, {
					hasAudioModality: modalities?.includes("audio"),
				}),
			);
		}
		// 视频：上传到WebDAV -> 转译成自然语言
		else if (isVideoSegment(segment)) {
			videoItems.push(await stringifyVideoSegment(segment));
		}
		// 合并转发：递归平铺后加上is_quoted属性
		else if (isForwardSegment(segment)) {
			for (const quotedEvent of await forwardSegmentToEvents(segment, e)) {
				quotedMessages.push(...(await onebotToOpenAI(quotedEvent, { isQuoted: true })));
			}
		}
		// 回复：递归平铺后加上is_quoted属性
		else if (isReplySegment(segment)) {
			const [error, repliedEvent] = await to(replySegmentToEvent(segment));
			if (repliedEvent) {
				quotedMessages.push(...(await onebotToOpenAI(repliedEvent, { isQuoted: true })));
			}
		}
	}

	// 把不同类型的消息合并为一个复合数组返回
	return [
		// 转发/回复消息
		...quotedMessages,
		// 多模态消息
		...imageItems.map((item) => {
			const type = checkUrlType(item);
			const content =
				type === "base64" || type === "remote"
					? [urlToContentPart(item)]
					: createXMLText("image", item, {
							sender_id: userId,
							sender_name: nickname,
						});
			return contentToMessage(content);
		}),
		...videoItems.map((item) => {
			const type = checkUrlType(item);
			const content =
				type === "base64" || type === "remote"
					? [urlToContentPart(item, { type: "video" })]
					: createXMLText("video", item, {
							sender_id: userId,
							sender_name: nickname,
						});
			return contentToMessage(content);
		}),
		...audioItems.map((item) => {
			const type = checkUrlType(item);
			const content =
				type === "base64" || type === "remote"
					? [urlToContentPart(item, { type: "audio", format: "wav" })]
					: createXMLText("audio", item, {
							sender_id: userId,
							sender_name: nickname,
						});
			return contentToMessage(content);
		}),
		// 文本消息
		bodyItems.length > 0 &&
			contentToMessage(
				buildMessageXML({
					userId,
					nickname,
					body: bodyItems.join("\n").trim(),
					isQuoted,
					mentionedUserIds,
				}),
			),
	].filter(Boolean) as Message[];
};
