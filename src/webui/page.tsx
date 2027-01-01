import type { FC } from "hono/jsx";

/** WebUI服务端外壳页面，加载Oat样式/脚本与hono/jsx/dom客户端脚本 */
export const WebUIPage: FC = () => {
	return (
		<html lang="zh-CN">
			<head>
				<meta charset="utf-8" />
				<meta name="viewport" content="width=device-width,initial-scale=1" />
				<title>amadeus配置控制台</title>
				<link rel="stylesheet" href="/webui/oat.min.css" />
				<link rel="stylesheet" href="/webui/styles.css" />
			</head>
			<body>
				<div id="root">
					<main class="page-wrap">
						<p class="text-light">正在加载amadeus配置控制台...</p>
					</main>
				</div>
				<script src="/webui/oat.min.js" defer />
				<script src="/webui/client.js" defer />
			</body>
		</html>
	);
};

/** 仅允许本机访问时的错误提示页 */
export const ForbiddenPage: FC<{ message: string }> = ({ message }) => {
	return (
		<html lang="zh-CN">
			<head>
				<meta charset="utf-8" />
				<meta name="viewport" content="width=device-width,initial-scale=1" />
				<title>访问受限 - amadeus</title>
			</head>
			<body style="margin:0;padding:48px 20px;font-family:ui-sans-serif,-apple-system,sans-serif;">
				<div style="max-width:460px;margin:80px auto;padding:16px 20px;border-left:6px solid #d32f2f;border-radius:4px;background:#fef2f2;color:#b91c1c;font-size:14px;">
					{message}
				</div>
			</body>
		</html>
	);
};
