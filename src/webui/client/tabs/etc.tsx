/** @jsxImportSource hono/jsx/dom */
import type { FC } from "hono/jsx/dom";
import type { Config } from "../../../schemas/config";
import { Banners, Field, NumberInput } from "../components";
import type { TabCommonProps } from "../types";

type NumericEtcKey = Exclude<
	{
		[K in keyof Config["etc"]]: Config["etc"][K] extends number ? K : never;
	}[keyof Config["etc"]],
	undefined
>;

const NUMERIC_FIELDS: Array<{
	key: NumericEtcKey;
	label: string;
	min: number;
	max?: number;
	step?: string;
	float?: boolean;
	hintSuffix?: string;
}> = [
	{ key: "maxActiveGroupCount", label: "同时活跃群聊数", min: 1 },
	{
		key: "replyProbabilityNotAt",
		label: "未被@回复概率",
		min: 0,
		max: 1,
		step: "0.01",
		float: true,
		hintSuffix: "（0~1）",
	},
	{
		key: "ratioToCompactToolResult",
		label: "压缩工具结果阈值",
		min: 0,
		max: 1,
		step: "0.05",
		float: true,
	},
	{
		key: "ratioToCompactMedia",
		label: "压缩媒体消息阈值",
		min: 0,
		max: 1,
		step: "0.05",
		float: true,
	},
	{
		key: "ratioToClearSoftDeletedMessages",
		label: "清理软删除占位阈值",
		min: 0,
		max: 1,
		step: "0.05",
		float: true,
	},
	{
		key: "ratioToSummarize",
		label: "总结上下文阈值",
		min: 0,
		max: 1,
		step: "0.05",
		float: true,
	},
	{ key: "budgetOfSummary", label: "总结最长字数", min: 1 },
	{ key: "NDayToSummarize", label: "自动压缩N天前消息", min: 1 },
	{ key: "budgetOfUserMemory", label: "用户记忆最长字数", min: 1 },
	{ key: "maxTurnsToReply", label: "最大模型往返次数", min: 1 },
];

export const EtcTab: FC<TabCommonProps> = ({ config, desc, globalError, issues, updateConfig }) => {
	const etc = config.etc;
	return (
		<div class="vstack gap-4">
			<div>
				<h1 class="section-title">杂项设置</h1>
				<p class="section-desc">
					{desc(["etc"], "上下文压缩、记忆预算与回复策略（建议保留默认）")}
				</p>
			</div>
			<Banners globalError={globalError} issues={issues} />
			<div class="card">
				<div class="row">
					{NUMERIC_FIELDS.map((item) => {
						return (
							<Field
								key={item.key}
								label={item.label}
								fieldKey={item.key}
								hint={`${desc(["etc", item.key])}${item.hintSuffix || ""}`}
								col={6}
							>
								<NumberInput
									value={etc[item.key]}
									min={item.min}
									max={item.max}
									step={item.step}
									float={item.float}
									onValue={(val) => {
										updateConfig((draft) => {
											draft.etc[item.key] = val as number;
											return draft;
										});
										return;
									}}
								/>
							</Field>
						);
					})}
					<Field label="安全词" fieldKey="safeWord" hint={desc(["etc", "safeWord"])}>
						<input
							class="mono"
							type="text"
							value={etc.safeWord}
							onInput={(e) => {
								const val = (e.currentTarget as HTMLInputElement).value;
								updateConfig((draft) => {
									draft.etc.safeWord = val;
									return draft;
								});
								return;
							}}
						/>
					</Field>
					<Field label="ffmpegAddon路径" fieldKey="ffmpegPath" hint={desc(["etc", "ffmpegPath"])}>
						<input
							class="mono"
							type="text"
							value={etc.ffmpegPath ?? ""}
							placeholder="留空则跳过语音转码"
							onInput={(e) => {
								const val = (e.currentTarget as HTMLInputElement).value;
								updateConfig((draft) => {
									if (!val) {
										delete draft.etc.ffmpegPath;
									} else {
										draft.etc.ffmpegPath = val;
									}
									return draft;
								});
								return;
							}}
						/>
					</Field>
				</div>
			</div>
		</div>
	);
};
