import config from "@/common/config.js";
import type { GetRecordResponse } from "@/onebot/schemas/http.js";
import { readFile, stat, unlink, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { checkUrlType, generateUUID, splitFilename } from "./util.js";

/** decodeAudioToFmt的返回值 */
type DecodeAudioResult = {
	result: boolean;
	sampleRate: number;
	channels: number;
	format: string;
};

/** 本地ffmpegAddon原生模块暴露的接口 */
type FfmpegAddon = {
	/** 把音频转成指定格式 */
	decodeAudioToFmt: (
		inputPath: string,
		outputPath: string,
		targetFormat: string,
	) => Promise<DecodeAudioResult>;
};

/** 懒加载本地ffmpegAddon原生模块 */
const getAddon = () => {
	if (addon) {
		return addon;
	}

	const path = config.etc.ffmpegPath;
	if (!path) {
		throw new Error("未配置etc.ffmpegPath，无法进行音频转码");
	}

	// 原生模块只能用CommonJS的require加载
	const require = createRequire(import.meta.url);
	addon = require(path) as FfmpegAddon;
	return addon;
};
let addon: FfmpegAddon | null = null;

/**
 * 用FFmpeg确保音频格式
 * @param record getRecord返回的data
 * @param format 期望的格式
 * @returns 无返回值，转换结果会直接assign到传入的record对象里，如果经过FFmpeg转换，file会变成本地路径
 * @remarks 转换失败会抛异常
 */
export const ensureAudioFormat = async (record: GetRecordResponse["data"], format: string) => {
	// 先把音频下载到本地
	let inputPath = record.file;
	let downloaded = false;
	if (checkUrlType(record.file) === "remote") {
		inputPath = join(tmpdir(), `amadeus-record-${generateUUID()}${extname(record.file_name)}`);
		await writeFile(inputPath, Buffer.from(await (await fetch(record.file)).arrayBuffer()));
		downloaded = true;
	}

	/**
	 * 去掉原扩展名，换成目标格式
	 */
	const [fileNameNoExt] = splitFilename(record.file_name);
	const head = (await readFile(inputPath)).subarray(0, 12);
	const isWav =
		head.subarray(0, 4).toString("ascii") === "RIFF" &&
		head.subarray(8, 12).toString("ascii") === "WAVE";

	// 如果已经是wav，则只修正文件名
	if (isWav) {
		Object.assign(record, {
			file: inputPath,
			file_name: `${fileNameNoExt}.wav`,
		});
		return;
	}

	// 转码
	const outputPath = join(tmpdir(), `amadeus-record-${generateUUID()}.${format}`);
	const { result } = await getAddon().decodeAudioToFmt(inputPath, outputPath, format);
	if (!result) {
		throw new Error(`音频转换失败：${inputPath} => ${format}`);
	}

	// 临时文件用完就删
	if (downloaded) {
		await unlink(inputPath);
	}

	const { size } = await stat(outputPath);
	Object.assign(record, {
		file: outputPath.replaceAll("\\", "/"),
		file_name: `${fileNameNoExt}.${format}`,
		file_size: String(size),
	});
	return;
};
