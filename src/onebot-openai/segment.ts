import { ensureAudioFormat } from "@/utils/ffmpeg";
import { compressImage } from "@/utils/image";
import {
	type AudioSegment,
	type ForwardSegment,
	type ImageSegment,
	type MinimalMessageEvent,
	type ReplySegment,
	type VideoSegment,
} from "@/schemas/http-post";
import { getForwardMessage, getMessage, getRecord } from "@/onebot/utils/http";
import { logger, to } from "@nickyzj2023/utils";
import { visionToText } from "../openai/utils/generate-content";
import { readFile } from "node:fs/promises";
import { uploadToSugi } from "@/utils/sugi";

export const stringifyImageSegment = async (
	segment: ImageSegment,
	options?: { hasImageModality?: boolean },
) => {
	const { url: tempUrl } = segment.data;
	const fallbackItem = "（无法识别图片）";

	// 1. 压缩 + base64
	const [error, base64] = await to(compressImage(tempUrl));
	if (error) {
		logger(`图片压缩失败：${error.message}`);
		return fallbackItem;
	}

	// 2. 对于多模态，直接使用压缩后的base64
	if (options?.hasImageModality) {
		return base64;
	}

	// 2. 对于纯语言模型，使用多模态翻译后的自然语言
	const [error2, text] = await to(visionToText(base64));
	if (error2) {
		logger(`图片翻译失败：${error2.message}`);
		return fallbackItem;
	}
	return text;
};

export const stringifyVideoSegment = async (segment: VideoSegment) => {
	const { file: filename, url: tempUrl } = segment.data;
	const fallbackItem = "（无法识别视频）";

	// 1. 检查WebDav是否存在相同视频
	// let webdavURL = filename ? await checkSameFileName(filename) : "";
	// if (!webdavURL) {
	// 	// 2. 上传到WebDav
	// 	const [error, url] = await to(uploadToWebdav(tempUrl, { filename }));
	// 	if (error) {
	// 		logger(`上传视频失败：${error.message}`);
	// 		return fallbackItem;
	// 	}
	// 	webdavURL = url;
	// }

	// 1. 上传到sugi.moe
	const [error, remoteURL] = await to(uploadToSugi(tempUrl));
	if (error) {
		logger(`上传视频失败：${error.message}`);
		return fallbackItem;
	}

	// 3. 使用多模态翻译后的视频描述
	const [error3, text] = await to(visionToText(remoteURL, "video"));
	if (error3) {
		logger(`视频翻译失败：${error3.message}`);
		return fallbackItem;
	}
	return text;
};

export const stringifyAudioSegment = async (
	segment: AudioSegment,
	options?: { hasAudioModality?: boolean },
) => {
	let { file: filename } = segment.data;
	const fallbackItem = "（无法识别音频）";

	// 1. 读取音频
	const format = "wav";
	const [error, record] = await to(getRecord(filename, format));
	if (error) {
		logger(`读取音频失败：${error.message}`);
		return fallbackItem;
	}

	// 2. 确保音频格式
	const [error2] = await to(ensureAudioFormat(record, format));
	if (error2) {
		logger(`转换音频格式失败：${error2.message}`);
		return fallbackItem;
	}
	// filename = record.file_name;

	// 3. 检查WebDav是否存在相同音频
	// let webdavURL = filename ? await checkSameFileName(filename) : "";
	// if (!webdavURL) {
	// 	// 4. 上传到WebDav
	// 	const [error4, url] = await to(uploadToWebdav(record.file, { filename }));
	// 	if (error4) {
	// 		logger(`上传音频失败：${error4.message}`);
	// 		return fallbackItem;
	// 	}
	// 	webdavURL = url;
	// }

	// 此时已经确保record.file是本地wav文件了，直接拼成base64地址
	const base64 = await readFile(record.file, "base64");
	const base64URL = `data:audio/${format};base64,${base64}`;

	// 5. 对于多模态，直接使用base64
	if (options?.hasAudioModality) {
		return base64URL;
	}

	// 5. 对于非多模态，使用其他多模态翻译后的音频描述
	const [error5, text] = await to(visionToText(base64URL, "audio"));
	if (error5) {
		logger(`音频翻译失败：${error5.message}`);
		return fallbackItem;
	}
	return text;
};

/**
 * 把合并转发消息解析为消息事件数组
 * @remarks 嵌套的转发交给调用方递归处理，避免循环引用
 */
export const forwardSegmentToEvents = async (segment: ForwardSegment, e: MinimalMessageEvent) => {
	// 获取转发消息
	const forwardMessages = await getForwardMessage(segment.data.id);

	// 把ForwardMessageEvent伪造成MinimalMessageEvent，统一数据结构
	// 20261215：换成NeroNet后数据结构已经和GroupMessageEventSchema一样了
	return forwardMessages.map((fme) => ({ ...e, ...fme }));
};

/**
 * 把回复消息解析为消息事件
 * @remarks 嵌套的转发交给调用方递归处理，避免循环引用
 */
export const replySegmentToEvent = async (segment: ReplySegment) => {
	return await getMessage(segment.data.id);
};
