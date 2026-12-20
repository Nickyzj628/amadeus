// ================================
// 构建并打包发布产物：out/amadeus-v{version}.7z
// 解压后包含dist、node_modules、run.bat，可直接运行run.bat
// ================================

import { execSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const OUT_DIR = resolve("out");
const STAGE_DIR = resolve(OUT_DIR, "amadeus");

// --- 构建 ---
execSync("tsx scripts/build.ts", { stdio: "inherit" });

// --- 准备发布目录 ---
rmSync(STAGE_DIR, { recursive: true, force: true });
mkdirSync(STAGE_DIR, { recursive: true });

// dist里不能带本地config.json（含密钥），用户从config.example.json开始配
cpSync("dist", resolve(STAGE_DIR, "dist"), {
	recursive: true,
	filter: (src) => {
		return resolve(src) !== resolve("dist/config.json");
	},
});
cpSync("run.bat", resolve(STAGE_DIR, "run.bat"));
cpSync("README.md", resolve(STAGE_DIR, "README.md"));

// 生成只含运行期依赖的package.json，避免把本地开发字段带进发布包
const pkg = JSON.parse(readFileSync("package.json", "utf-8"));
const releasePkg = {
	name: pkg.name,
	version: pkg.version,
	private: true,
	type: "module",
	dependencies: pkg.dependencies,
	// npm默认拦截依赖的install脚本，gifsicle需要它下载平台二进制
	allowScripts: {
		gifsicle: true,
	},
};
writeFileSync(resolve(STAGE_DIR, "package.json"), `${JSON.stringify(releasePkg, null, "\t")}\n`);

// 安装生产依赖（从npm源重新装，避免把本地link依赖和devDependencies打进去）
execSync("npm install --omit=dev --no-audit --no-fund --no-package-lock", {
	cwd: STAGE_DIR,
	stdio: "inherit",
});
// npm会在node_modules里留一份隐藏lockfile，里面是临时目录路径，删掉
rmSync(resolve(STAGE_DIR, "node_modules/.package-lock.json"), { force: true });

// 本地link依赖可能比npm上已发布的版本新，把本地包覆盖进node_modules
const workspaceYaml = existsSync("pnpm-workspace.yaml")
	? readFileSync("pnpm-workspace.yaml", "utf-8")
	: "";
for (const match of workspaceYaml.matchAll(
	/["']?(@?[^"':\s]+)["']?\s*:\s*link:([^\s]+)/g,
)) {
	const name = match[1];
	const linkPath = match[2];
	if (!name || !linkPath) {
		continue;
	}
	const localDir = resolve(linkPath);
	const localPkgPath = resolve(localDir, "package.json");
	if (!existsSync(localPkgPath)) {
		continue;
	}
	const localPkg = JSON.parse(readFileSync(localPkgPath, "utf-8"));
	const targetDir = resolve(STAGE_DIR, "node_modules", name);
	rmSync(targetDir, { recursive: true, force: true });
	mkdirSync(targetDir, { recursive: true });
	cpSync(localPkgPath, resolve(targetDir, "package.json"));
	// package.json的files字段决定了发布时带哪些文件，默认只有dist
	const files = localPkg.files ?? ["dist"];
	for (const file of files) {
		const src = resolve(localDir, file);
		if (existsSync(src)) {
			cpSync(src, resolve(targetDir, file), { recursive: true });
		}
	}
}

// --- 打包7z ---
const version = pkg.version ?? "dev";
const sevenZipPath = resolve(OUT_DIR, `amadeus-v${version}.7z`);
if (existsSync(sevenZipPath)) {
	rmSync(sevenZipPath);
}
execSync(`7z a -t7z "${sevenZipPath}" .`, { cwd: STAGE_DIR, stdio: "inherit" });

// 只保留压缩包
rmSync(STAGE_DIR, { recursive: true, force: true });

console.log(`发布包已生成：${sevenZipPath}`);
