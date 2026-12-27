import { readFile, unlink } from "node:fs/promises";
import { basename, extname } from "node:path";
import { fetcher } from "@nickyzj2023/utils";
import config from "./config";
import { checkUrlType } from "./util";

const EXT_TO_MIME: Record<string, string> = {
	".png": "image/png",
	".jpg": "image/jpeg",
	".jpeg": "image/jpeg",
	".gif": "image/gif",
	".webp": "image/webp",
	".avif": "image/avif",
	".mp4": "video/mp4",
	".webm": "video/webm",
};

export type SugiExpire = "1h" | "12h" | "72h";

interface SugiUploadResponse {
	url: string;
	id: string;
	page: string;
	size: number;
	type: string;
	name: string;
	expires_at: string | null;
	delete_token: string;
}

/**
 * 上传文件到sugi.moe
 * @param url 本地/网络地址
 * @returns 文件上传后的公网URL
 * @remarks 可能抛出异常
 */
export const uploadToSugi = async (
	url: string,
	options?: {
		/**
		 * 过期时间，不填为永久
		 */
		expire?: SugiExpire;
		/**
		 * 上传后是否删除本地源文件
		 * @default false
		 */
		deleteAfterUpload?: boolean;
	},
) => {
	const { expire, deleteAfterUpload } = options ?? {};

	const urlType = checkUrlType(url);
	if (urlType !== "remote" && urlType !== "local") {
		throw new Error(`不支持的地址：${url}`);
	}

	// 上传
	const form = new FormData();
	if (urlType === "local") {
		const buffer = await readFile(url);
		const type = EXT_TO_MIME[extname(url).toLowerCase()] ?? "application/octet-stream";
		form.append("file", new File([buffer], basename(url), { type }));
	} else {
		form.append("url", url);
	}
	if (expire) {
		form.append("expire", expire);
	}

	const headers: Record<string, string> = {
		Accept: "application/json",
	};
	if (config.apiKeys.sugi) {
		headers.Authorization = `Bearer ${config.apiKeys.sugi}`;
	}

	const api = fetcher("https://sugi.moe/api", { headers });
	const res = await api.post<SugiUploadResponse>("/upload", form);

	// 后处理
	if (deleteAfterUpload && urlType === "local") {
		await unlink(url);
	}

	return res.url;
};