/** @jsxImportSource hono/jsx/dom */
import type { FC } from "hono/jsx/dom";
import { Banners, Field, NumberInput, PasswordInput, SwitchRow } from "../components";
import type { TabCommonProps } from "../types";

export const RelayTab: FC<TabCommonProps> = ({
	config,
	desc,
	globalError,
	issues,
	updateConfig,
}) => {
	const relay = config.relay;
	return (
		<div class="vstack gap-4">
			<div>
				<h1 class="section-title">模型中转</h1>
				<p class="section-desc">{desc(["relay"], "把已配置模型暴露为OpenAI兼容接口")}</p>
			</div>
			<Banners globalError={globalError} issues={issues} />
			<div class="card">
				<SwitchRow
					label="启用模型中转服务"
					hint={desc(["relay", "enabled"])}
					checked={relay.enabled}
					onChange={(checked) => {
						updateConfig((draft) => {
							draft.relay.enabled = checked;
							return draft;
						});
						return;
					}}
				/>
				<hr class="divider" />
				<div class="row">
					<Field label="监听端口" fieldKey="relay.port" hint={desc(["relay", "port"])} col={6}>
						<NumberInput
							value={relay.port}
							min={1}
							max={65535}
							onValue={(val) => {
								updateConfig((draft) => {
									draft.relay.port = val as number;
									return draft;
								});
								return;
							}}
						/>
					</Field>
					<Field
						label="主密码"
						fieldKey="relay.masterPassword"
						hint={desc(["relay", "masterPassword"])}
						col={6}
					>
						<PasswordInput
							value={relay.masterPassword}
							placeholder="务必设置强密码"
							onInput={(val) => {
								updateConfig((draft) => {
									draft.relay.masterPassword = val;
									return draft;
								});
								return;
							}}
						/>
					</Field>
				</div>
				<hr class="divider" />
				<SwitchRow
					label="启用HTTPS（SSL证书）"
					hint={desc(["relay", "ssl"])}
					checked={Boolean(relay.ssl)}
					onChange={(checked) => {
						updateConfig((draft) => {
							if (checked) {
								draft.relay.ssl = { cert: "", key: "" };
							} else {
								delete draft.relay.ssl;
							}
							return draft;
						});
						return;
					}}
				/>
				{relay.ssl ? (
					<div class="row mt-4">
						<Field
							label="SSL证书路径"
							fieldKey="relay.ssl.cert"
							hint={desc(["relay", "ssl", "cert"])}
							col={6}
						>
							<input
								class="mono"
								type="text"
								value={relay.ssl.cert}
								placeholder="path/to/cert.pem"
								onInput={(e) => {
									const val = (e.currentTarget as HTMLInputElement).value;
									updateConfig((draft) => {
										if (draft.relay.ssl) {
											draft.relay.ssl.cert = val;
										}
										return draft;
									});
									return;
								}}
							/>
						</Field>
						<Field
							label="SSL私钥路径"
							fieldKey="relay.ssl.key"
							hint={desc(["relay", "ssl", "key"])}
							col={6}
						>
							<input
								class="mono"
								type="text"
								value={relay.ssl.key}
								placeholder="path/to/privkey.key"
								onInput={(e) => {
									const val = (e.currentTarget as HTMLInputElement).value;
									updateConfig((draft) => {
										if (draft.relay.ssl) {
											draft.relay.ssl.key = val;
										}
										return draft;
									});
									return;
								}}
							/>
						</Field>
					</div>
				) : null}
			</div>
		</div>
	);
};
