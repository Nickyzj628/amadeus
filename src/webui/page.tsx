import type { FC } from "hono/jsx";

const FAVICON =
	"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='12' fill='%23000'/%3E%3Ctext x='32' y='46' text-anchor='middle' font-family='sans-serif' font-size='40' font-weight='600' fill='%23fff'%3EA%3C/text%3E%3C/svg%3E";

/** WebUI服务端外壳页面，加载Oat样式/脚本与hono/jsx/dom客户端脚本 */
export const WebUIPage: FC = () => {
	return (
		<html lang="zh-CN">
			<head>
				<meta charset="utf-8" />
				<meta name="viewport" content="width=device-width,initial-scale=1" />
				<title>Amadeus</title>
				<link rel="icon" type="image/svg+xml" href={FAVICON} />
				<link rel="stylesheet" href="/webui/oat.min.css" />
				<link rel="stylesheet" href="/webui/styles.css" />
			</head>
			<body>
				<div id="root">
					<main class="page-wrap">
						<p class="text-light">正在加载Amadeus...</p>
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
				<title>访问受限 - Amadeus</title>
				<link rel="icon" type="image/svg+xml" href={FAVICON} />
			</head>
			<body style="margin:0;padding:48px 20px;font-family:ui-sans-serif,-apple-system,sans-serif;">
				<div style="max-width:460px;margin:80px auto;padding:16px 20px;border-left:6px solid #d32f2f;border-radius:4px;background:#fef2f2;color:#b91c1c;font-size:14px;">
					{message}
				</div>
			</body>
		</html>
	);
};
