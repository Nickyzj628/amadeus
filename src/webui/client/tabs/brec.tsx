/** @jsxImportSource hono/jsx/dom */
import type { FC } from "hono/jsx/dom";
import { Banners, Field, SwitchRow } from "../components";
import type { TabCommonProps } from "../types";
import { parseNumberList } from "../utils";

export const BrecTab: FC<TabCommonProps> = ({
	config,
	desc,
	globalError,
	issues,
	updateConfig,
}) => {
	const brec = config.brec;
	return (
		<div class="vstack gap-4">
			<div>
				<h1 class="section-title">B站直播推送</h1>
				<p class="section-desc">{desc(["brec"], "订阅UP主开播并推送到指定QQ群")}</p>
			</div>
			<Banners globalError={globalError} issues={issues} />
			<div class="card">
				<SwitchRow
					label="配置brec节"
					hint="关闭时会从config.json中移除brec字段"
					checked={Boolean(brec)}
					onChange={(checked) => {
						updateConfig((draft) => {
							if (checked) {
								draft.brec = { enabled: false, uids: [], groupIds: [] };
							} else {
								delete draft.brec;
							}
							return draft;
						});
						return;
					}}
				/>
				{brec ? (
					<>
						<hr class="divider" />
						<div class="vstack gap-4">
							<SwitchRow
								label="启用B站直播推送"
								hint={desc(["brec", "enabled"])}
								checked={brec.enabled}
								onChange={(checked) => {
									updateConfig((draft) => {
										if (draft.brec) {
											draft.brec.enabled = checked;
										}
										return draft;
									});
									return;
								}}
							/>
							<Field
								label="订阅UP主UID"
								fieldKey="brec.uids"
								hint={`${desc(["brec", "uids"])}；用逗号、空格或换行分隔`}
							>
								<textarea
									class="mono"
									value={brec.uids.join(", ")}
									placeholder="63231, 433351"
									onInput={(e) => {
										const list = parseNumberList((e.currentTarget as HTMLTextAreaElement).value);
										updateConfig((draft) => {
											if (draft.brec) {
												draft.brec.uids = list;
											}
											return draft;
										});
										return;
									}}
								/>
							</Field>
							<Field
								label="推送目标QQ群"
								fieldKey="brec.groupIds"
								hint={`${desc(["brec", "groupIds"])}；用逗号、空格或换行分隔`}
							>
								<textarea
									class="mono"
									value={brec.groupIds.join(", ")}
									placeholder="1234567890"
									onInput={(e) => {
										const list = parseNumberList((e.currentTarget as HTMLTextAreaElement).value);
										updateConfig((draft) => {
											if (draft.brec) {
												draft.brec.groupIds = list;
											}
											return draft;
										});
										return;
									}}
								/>
							</Field>
						</div>
					</>
				) : null}
			</div>
		</div>
	);
};
