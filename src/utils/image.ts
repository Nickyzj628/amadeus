import { logger } from "@nickyzj2023/utils";
import { spawn } from "node:child_process";
import gifsicle from "gifsicle";
import sharp from "sharp";
import { checkUrlType, formatBytes } from "./util";

/**
 * 调用gifsicle处理GIF，输入和输出都走Buffer
 */
const runGifsicle = (args: string[], input: Buffer) => {
	return new Promise<Buffer>((resolve, reject) => {
		const child = spawn(gifsicle, args);
		const chunks: Buffer[] = [];
		let stderr = "";
		child.stdout.on("data", (chunk: Buffer) => {
			chunks.push(chunk);
		});
		child.stderr.on("data", (chunk: Buffer) => {
			stderr += chunk.toString();
		});
		child.on("error", reject);
		child.on("close", (code) => {
			if (code !== 0) {
				reject(new Error(`gifsicle处理失败：${stderr}`));
				return;
			}
			resolve(Buffer.concat(chunks));
		});
		child.stdin.end(input);
	});
};

/**
 * 使用sharp压缩图片，动图转gif，静态图转webp
 * @param input 支持远程地址和base64
 * @param options 压缩参数
 * @returns base64
 */
export const compressImage = async (
	input: string,
	options?: {
		/**
		 * 压到指定大小以内
		 * @default 5 * 1024 * 1024
		 */
		maxSize?: number;
		/**
		 * 压到指定高度以内
		 * @default 600
		 */
		maxHeight?: number;
	},
): Promise<string> => {
	const { maxSize = 5 * 1024 * 1024, maxHeight = 600 } = options ?? {};

	/**
	 * 把图片统一处理成Buffer，便于sharp解析
	 */
	let sharpInput: Buffer;
	const inputType = checkUrlType(input);
	switch (inputType) {
		default: {
			throw new Error(`只支持远程地址和base64`);
		}
		case "remote": {
			const response = await fetch(input);
			const arrayBuffer = await response.arrayBuffer();
			sharpInput = Buffer.from(arrayBuffer);
			break;
		}
		case "base64": {
			sharpInput = Buffer.from(input.split(",")[1]!, "base64");
			break;
		}
	}

	const metadata = await sharp(sharpInput, { animated: true }).metadata();
	const frames = metadata.pages ?? 1;
	const isAnimated = frames > 1;
	// 动图的metadata.height是全部帧堆叠的总高，要除以帧数才能还原出单帧高度
	const frameHeight = metadata.pageHeight ?? Math.round((metadata.height ?? 0) / frames);

	let outputBuffer: Buffer;
	let mime: string;

	// 动图：压缩宽高、色数，输出gif
	if (isAnimated) {
		// 必须是gif（部分模型不认animated webp）
		mime = "image/gif";

		// gifsicle只吃gif，先用sharp统一转成gif
		const gifInput = await sharp(sharpInput, { animated: true }).gif().toBuffer();
		const width =
			frameHeight > maxHeight
				? Math.max(1, Math.round(((metadata.width ?? 0) * maxHeight) / frameHeight))
				: undefined;

		const baseArgs = ["--optimize=3", "--loopcount", "--no-warnings"];
		if (width) {
			baseArgs.push("--resize-width", String(width));
		}

		// 逐级加大压缩力度，达标即止
		const levels = [
			{ colours: 128, lossy: 0 },
			{ colours: 64, lossy: 0 },
			{ colours: 64, lossy: 30 },
			{ colours: 32, lossy: 0 },
			{ colours: 32, lossy: 60 },
			{ colours: 32, lossy: 100 },
		];
		let compressed: Buffer = gifInput;
		for (const { colours, lossy } of levels) {
			const args = [...baseArgs, "--colors", String(colours)];
			if (lossy) {
				args.push(`--lossy=${lossy}`);
			}
			compressed = await runGifsicle(args, gifInput);
			if (compressed.length <= maxSize) {
				break;
			}
		}
		outputBuffer = compressed;
	}
	// 静态图：压缩宽高、体积，输出webp
	else {
		mime = "image/webp";
		let image = sharp(sharpInput);

		// 压缩到maxHeight以内
		if (metadata.height && metadata.height > maxHeight) {
			image = image.resize({
				height: maxHeight,
				fit: "inside",
				withoutEnlargement: true,
			});
		}

		// 压缩到maxSize以内
		let compressed: Buffer;
		for (let quality = 80; quality >= 40; quality -= 10) {
			compressed = await image.webp({ quality }).toBuffer();
			if (compressed.length <= maxSize) {
				break;
			}
		}
		outputBuffer = compressed!;
	}

	logger(
		`压缩了一张${mime}图片：${formatBytes(metadata.size ?? 0)} => ${formatBytes(outputBuffer.length)}`,
	);
	return `data:${mime};base64,${outputBuffer.toString("base64")}`;
};
