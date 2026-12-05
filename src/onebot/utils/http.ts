import config from "@/common/config.js";
import type { Segment } from "@/onebot/schemas/http-post.js";
import {
	GetForwardMessageResponseSchema,
	GetGroupFileUrlResponseSchema,
	GetMessageHistoryResponseSchema,
	GetMessageResponseSchema,
	GetRecordResponseSchema,
} from "@/onebot/schemas/http.js";
import { fetcher } from "@nickyzj2023/utils";
import { safeParse } from "valibot";

const api = fetcher(`http://127.0.0.1:${config.bot.onebotHttpPort}`);

/**
 * 获取群历史消息
 * @see https://api.luckylillia.com/api-156808591
 */
export const getGroupMessageHistory = async (groupId: number, count = 30) => {
	const response = await api.post("/get_group_msg_history", {
		group_id: groupId,
		count,
	});

	const validation = safeParse(GetMessageHistoryResponseSchema, response);
	if (!validation.success) {
		throw new Error(validation.issues[0].message);
	}

	return validation.output.data.messages;
};

/**
 * 获取消息详情
 * @see https://api.luckylillia.com/api-147574979
 */
export const getMessage = async (messageId: string) => {
	const response = await api.post("/get_msg", {
		message_id: messageId,
	});

	const validation = safeParse(GetMessageResponseSchema, response);
	if (!validation.success) {
		throw new Error(validation.issues[0].message);
	}

	return validation.output.data;
};

/**
 * 获取转发消息详情
 * @see https://api.luckylillia.com/api-159742006
 */
export const getForwardMessage = async (messageId: string) => {
	const response = await api.post("/get_forward_msg", {
		message_id: messageId,
	});

	const validation = safeParse(GetForwardMessageResponseSchema, response);
	if (!validation.success) {
		throw new Error(validation.issues[0].message);
	}

	return validation.output.data.messages;
};

/**
 * 获取群文件资源链接
 * @see https://api.luckylillia.com/api-227239277
 */
export const getFileUrl = async (groupId: number, fileId: string) => {
	const response = await api.post("/get_group_file_url", {
		group_id: groupId,
		file_id: fileId,
	});

	const validation = safeParse(GetGroupFileUrlResponseSchema, response);
	if (!validation.success) {
		throw new Error(validation.issues[0].message);
	}

	return validation.output.data.url;
};

/**
 * 获取消息语音详情
 * @see https://api.luckylillia.com/api-151571424
 */
export const getRecord = async (file: string, outFormat = "wav") => {
	const response = await api.post("/get_record", {
		file,
		out_format: outFormat,
	});

	const validation = safeParse(GetRecordResponseSchema, response);
	if (!validation.success) {
		throw new Error(validation.issues[0].message);
	}

	return validation.output.data;
};

/**
 * 发送群聊文本消息
 * @see https://api.luckylillia.com/api-226300081
 */
export const sendGroupMessage = async (groupId: number, message: Segment[]) => {
	return api.post("/send_group_msg", {
		group_id: groupId,
		message,
	});
};
