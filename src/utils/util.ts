import { basename, extname } from "node:path";

/** 格式化数字为紧凑格式，例如 1000 显示为 1k */
export const formatNumberCompact = (num: number) => {
	return new Intl.NumberFormat("zh-CN", {
		notation: "compact",
		compactDisplay: "short",
	}).format(num);
};

/**
 * 判断地址是本地/远程/base64
 */
export const checkUrlType = (str: string) => {
	// 网络地址
	if (/^https?:\/\//.test(str)) {
		return "remote";
	}
	// base64 Data URL
	if (/^data:/.test(str)) {
		return "base64";
	}
	// 本地文件路径：
	// - 相对路径 ./ ../
	// - 绝对路径 C:\ D:/
	if (/^(\.{1,2}[/\\]|[a-zA-Z]:[/\\])/.test(str)) {
		return "local";
	}
	return "";
};

/** 将字节数转换为人类可读的字符串，例如 1024 => 1 KB */
export const formatBytes = (bytes: number) => {
	if (bytes >= 1024 * 1024) {
		return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
	}
	if (bytes >= 1024) {
		return `${(bytes / 1024).toFixed(2)} KB`;
	}
	return `${bytes} B`;
};

/**
 * 移除文本中的不自然内容：
 * - 思考标签
 * - 字面量换行 => 真换行
 * - 各平台的换行符 => \n
 * - 多重换行 => \n
 */
export const normalizeText = (text: string) => {
	return (
		text
			// 移除可能残留的思考标签及其内容
			.replace(/<think>[\s\S]*?<\/think>/gi, "")
			.replace(/<thought>[\s\S]*?<\/thought>/gi, "")
			// 把字面量换行还原成真换行
			.replace(/\\r\\n|\\n/g, "\n")
			// 统一换行符，Windows的\r\n会在段落尾部残留\r
			.replace(/\r\n?/g, "\n")
			// 合并多重换行
			.replace(/\n\s*\n/g, "\n")
	);
};

/**
 * lodash.get()
 *
 * @example
 * const obj = { a: { b: [1, 2, 3] } };
 * get(obj, "a.b[1]"); // 2
 */
export const get = (obj: Record<string, any>, path: string) => {
	// "a.b[0].c" => "a.b.0.c" => ["a", "b", "0", "c"]
	const segments = path
		.replace(/\[(\d+)\]/g, ".$1")
		.split(".")
		.filter(Boolean);

	return segments.reduce((result, key) => {
		if (typeof result !== "object" || result === null) {
			return undefined;
		}
		return result[key];
	}, obj);
};

/**
 * 生成UUID
 * @param needSafe 是否改用crypto.randomUUID()生成更安全的版本
 * @remarks 默认基于时间戳生成
 */
export const generateUUID = (needSafe = false) => {
	return needSafe ? crypto.randomUUID() : Date.now().toString(36);
};

/**
 * 剥离文件名及其后缀
 * @param filename 文件名，如"test.wav"
 * @returns ["test", "wav"]
 */
export const splitFilename = (filename: string) => {
	const ext = extname(filename);
	const base = basename(filename, ext);
	return [base, ext.startsWith(".") ? ext.slice(1) : ext];
};
