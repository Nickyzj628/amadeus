import { serve } from "@hono/node-server";
import { logger } from "@nickyzj2023/utils";
import { setupSystemProxy } from "@nickyzj2023/utils/node";
import { Hono } from "hono";
import { onebotApp } from "./onebot";
import { saveMessages } from "./openai/utils/messages";
import { startRelayServer } from "./relay";
import { startBiliLiveTimer } from "./utils/bililive";
import config, { checkRequiredConfig } from "./utils/config";
import { webuiApp } from "./webui";

checkRequiredConfig();
setupSystemProxy();

const app = new Hono();

// 挂载WebUI配置页面：http://127.0.0.1:{config.bot.onebotHttpPostPort}/webui
const webuiEnabled = config.webui?.enabled ?? true;
if (webuiEnabled) {
	app.get("/webui/", (c) => {
		return c.redirect("/webui");
	});
	app.route("/webui", webuiApp);
}

// 挂载OneBot HTTP POST路由
app.route("/", onebotApp);

// 启动OneBot HTTP POST服务器
const server = serve({
	fetch: app.fetch,
	port: config.bot.onebotHttpPostPort,
});
server.on("listening", () => {
	logger("启动OneBot HTTP POST服务：", server.address());
	if (webuiEnabled) {
		logger("启动本地WebUI：", `http://127.0.0.1:${config.bot.onebotHttpPostPort}/webui`);
	}
});

// 启动模型中转服务
const relayServer = startRelayServer();

// 启动B站直播推送
const stopBiliLiveTimer = startBiliLiveTimer();

// 优雅退出程序
const onShutdown = async (signal: string) => {
	logger(`收到${signal}信号，正在关闭服务器...`);

	await saveMessages();
	stopBiliLiveTimer();

	let pending = relayServer ? 2 : 1;
	const onClose = () => {
		if (--pending === 0) {
			process.exit(0);
		}
	};
	server.close(onClose);
	relayServer?.close(onClose);
};
process.on("SIGINT", onShutdown);
process.on("SIGTERM", onShutdown);
