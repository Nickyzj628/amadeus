/** @jsxImportSource hono/jsx/dom */
import type { FC } from "hono/jsx/dom";
import { Banners, Field, PasswordInput } from "../components";
import type { TabCommonProps } from "../types";

export const ApiKeysTab: FC<TabCommonProps> = ({
	config,
	desc,
	globalError,
	issues,
	updateConfig,
}) => {
	const setApiKey = (key: "sugi" | "tinyfish" | "sensenova", val: string) => {
		updateConfig((draft) => {
			if (!val) {
				delete draft.apiKeys[key];
			} else {
				draft.apiKeys[key] = val;
			}
			return draft;
		});
	};

	return (
		<div class="vstack gap-4">
			<div>
				<h1 class="section-title">API密钥</h1>
				<p class="section-desc">
					{desc(["apiKeys"], "可选工具依赖的第三方API密钥，留空会移除对应键")}
				</p>
			</div>
			<Banners globalError={globalError} issues={issues} />
			<div class="card">
				<Field label="sugi.moe图床" fieldKey="apiKeys.sugi" hint={desc(["apiKeys", "sugi"])}>
					<PasswordInput
						value={config.apiKeys.sugi}
						placeholder="留空则不使用"
						onInput={(val) => {
							setApiKey("sugi", val);
							return;
						}}
					/>
				</Field>
				<Field
					label="TinyFish联网搜索"
					fieldKey="apiKeys.tinyfish"
					hint={`${desc(["apiKeys", "tinyfish"])}；填写后启用web-search/web-fetch工具`}
				>
					<PasswordInput
						value={config.apiKeys.tinyfish}
						placeholder="留空则不启用联网搜索工具"
						onInput={(val) => {
							setApiKey("tinyfish", val);
							return;
						}}
					/>
				</Field>
				<Field
					label="商汤日日新文生图"
					fieldKey="apiKeys.sensenova"
					hint={`${desc(["apiKeys", "sensenova"])}；填写后启用generate-image工具`}
				>
					<PasswordInput
						value={config.apiKeys.sensenova}
						placeholder="留空则不启用生图工具"
						onInput={(val) => {
							setApiKey("sensenova", val);
							return;
						}}
					/>
				</Field>
			</div>
		</div>
	);
};
