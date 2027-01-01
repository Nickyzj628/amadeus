/** @jsxImportSource hono/jsx/dom */
import type { FC } from "hono/jsx/dom";
import { Banners, Field, NumberInput } from "../components";
import type { TabCommonProps } from "../types";

export const BotTab: FC<TabCommonProps> = ({ config, desc, globalError, issues, updateConfig }) => {
	return (
		<div class="vstack gap-4">
			<div>
				<h1 class="section-title">机器人核心</h1>
				<p class="section-desc">{desc(["bot"], "机器人QQ号与OneBot协议端通信端口")}</p>
			</div>
			<Banners globalError={globalError} issues={issues} />
			<div class="card">
				<div class="row">
					<Field label="机器人QQ号" fieldKey="bot.selfId" hint={desc(["bot", "selfId"])}>
						<input
							class="mono"
							type="text"
							value={config.bot.selfId}
							placeholder="例如12345678"
							onInput={(e) => {
								const val = (e.currentTarget as HTMLInputElement).value;
								updateConfig((draft) => {
									draft.bot.selfId = val;
									return draft;
								});
								return;
							}}
						/>
					</Field>
					<Field
						label="OneBot HTTP端口"
						fieldKey="bot.onebotHttpPort"
						hint={desc(["bot", "onebotHttpPort"])}
						col={6}
					>
						<NumberInput
							value={config.bot.onebotHttpPort}
							min={1}
							max={65535}
							onValue={(val) => {
								updateConfig((draft) => {
									draft.bot.onebotHttpPort = val as number;
									return draft;
								});
								return;
							}}
						/>
					</Field>
					<Field
						label="OneBot HTTP POST端口"
						fieldKey="bot.onebotHttpPostPort"
						hint={desc(["bot", "onebotHttpPostPort"])}
						col={6}
					>
						<NumberInput
							value={config.bot.onebotHttpPostPort}
							min={1}
							max={65535}
							onValue={(val) => {
								updateConfig((draft) => {
									draft.bot.onebotHttpPostPort = val as number;
									return draft;
								});
								return;
							}}
						/>
					</Field>
				</div>
			</div>
			<div role="alert">修改端口或QQ号保存后，需要重启机器人进程才会生效。</div>
		</div>
	);
};
