/** @jsxImportSource hono/jsx/dom */
import type { FC } from "hono/jsx/dom";
import {
	Banners,
	Field,
	IconBase,
	JsonExtraEditor,
	NumberInput,
	PasswordInput,
} from "../components";
import type { ModelItem, TabCommonProps } from "../types";
import { extractExtra, mergeExtra, MODALITIES, MODEL_KNOWN_KEYS } from "../utils";

interface ModelsTabProps extends TabCommonProps {
	onJsonError: (key: string, message: string | null) => void;
}

export const ModelsTab: FC<ModelsTabProps> = ({
	config,
	desc,
	globalError,
	issues,
	updateConfig,
	onJsonError,
}) => {
	return (
		<div class="vstack gap-4">
			<div class="flex items-center justify-between gap-4">
				<div>
					<h1 class="section-title">模型列表</h1>
					<p class="section-desc">{desc(["models"], "按顺序作为主模型和故障轮换列表")}</p>
				</div>
				<button
					type="button"
					onClick={() => {
						updateConfig((draft) => {
							draft.models.push({
								baseUrl: "https://api.openai.com/v1",
								model: "",
								modalities: ["text"],
							});
							return draft;
						});
						return;
					}}
				>
					<IconBase strokeWidth={2}>
						<path d="M12 5v14" />
						<path d="M5 12h14" />
					</IconBase>
					<span>添加模型</span>
				</button>
			</div>
			<Banners globalError={globalError} issues={issues} />
			{config.models.map((model, idx) => {
				const modalities = Array.isArray(model.modalities) ? model.modalities : [];
				const extra = extractExtra(model as Record<string, unknown>, MODEL_KNOWN_KEYS);
				const title = model.model || model.baseUrl || "未命名模型";
				const updateModel = (fn: (m: ModelItem) => ModelItem) => {
					updateConfig((draft) => {
						const cur = draft.models[idx];
						if (cur) {
							draft.models[idx] = fn(cur);
						}
						return draft;
					});
				};
				return (
					<details class="card card-flush model-accordion" key={`model-${idx}`}>
						<summary class="card-head">
							<div class="hstack gap-2 model-accordion-head">
								<span class="badge outline tabular">#{idx + 1}</span>
								<strong>{title}</strong>
								<div class="hstack gap-1 model-accordion-actions">
									<button
										type="button"
										class="ghost small icon"
										title="上移"
										disabled={idx === 0}
										onClick={(e) => {
											e.preventDefault();
											updateConfig((draft) => {
												const prev = draft.models[idx - 1];
												const cur = draft.models[idx];
												if (prev && cur) {
													draft.models[idx - 1] = cur;
													draft.models[idx] = prev;
												}
												return draft;
											});
											return;
										}}
									>
										<IconBase>
											<path d="m18 15-6-6-6 6" />
										</IconBase>
									</button>
									<button
										type="button"
										class="ghost small icon"
										title="下移"
										disabled={idx === config.models.length - 1}
										onClick={(e) => {
											e.preventDefault();
											updateConfig((draft) => {
												const next = draft.models[idx + 1];
												const cur = draft.models[idx];
												if (next && cur) {
													draft.models[idx + 1] = cur;
													draft.models[idx] = next;
												}
												return draft;
											});
											return;
										}}
									>
										<IconBase>
											<path d="m6 9 6 6 6-6" />
										</IconBase>
									</button>
									<button
										type="button"
										class="ghost small icon"
										data-variant="danger"
										title="删除"
										disabled={config.models.length <= 1}
										onClick={(e) => {
											e.preventDefault();
											updateConfig((draft) => {
												draft.models.splice(idx, 1);
												return draft;
											});
											onJsonError(`model-extra-${idx}`, null);
											return;
										}}
									>
										<IconBase>
											<path d="M3 6h18" />
											<path d="M8 6V4h8v2" />
											<path d="M19 6l-1 14H6L5 6" />
										</IconBase>
									</button>
								</div>
							</div>
						</summary>
						<div class="card-body">
							<div class="row">
								<Field
									label="模型名"
									fieldKey="model"
									hint={desc(["models", "[]", "model"])}
									col={6}
								>
									<input
										class="mono"
										type="text"
										value={model.model ?? ""}
										placeholder="例如deepseek-chat"
										onInput={(e) => {
											const val = (e.currentTarget as HTMLInputElement).value;
											updateModel((m) => {
												if (!val) {
													delete m.model;
												} else {
													m.model = val;
												}
												return m;
											});
											return;
										}}
									/>
								</Field>
								<Field
									label="最大上下文"
									fieldKey="context"
									hint={desc(["models", "[]", "context"])}
									col={6}
								>
									<NumberInput
										value={model.context}
										min={1}
										optional
										placeholder="默认131072"
										onValue={(val) => {
											updateModel((m) => {
												if (val === undefined) {
													delete m.context;
												} else {
													m.context = val;
												}
												return m;
											});
											return;
										}}
									/>
								</Field>
								<Field
									label="接口地址"
									fieldKey="baseUrl"
									hint={desc(["models", "[]", "baseUrl"])}
								>
									<input
										class="mono"
										type="text"
										value={model.baseUrl}
										placeholder="https://api.deepseek.com"
										onInput={(e) => {
											const val = (e.currentTarget as HTMLInputElement).value;
											updateModel((m) => {
												m.baseUrl = val;
												return m;
											});
											return;
										}}
									/>
								</Field>
								<Field
									label="API密钥"
									fieldKey="apiKey"
									hint={desc(["models", "[]", "apiKey"])}
								>
									<PasswordInput
										value={model.apiKey}
										placeholder="本地服务可留空"
										onInput={(val) => {
											updateModel((m) => {
												if (!val) {
													delete m.apiKey;
												} else {
													m.apiKey = val;
												}
												return m;
											});
											return;
										}}
									/>
								</Field>
								<Field
									label="支持输入模态"
									fieldKey="modalities"
									hint={desc(["models", "[]", "modalities"])}
								>
									<div class="hstack gap-2">
										{MODALITIES.map((mod) => {
											const selected = modalities.includes(mod.id);
											return (
												<button
													key={mod.id}
													type="button"
													class={selected ? "small" : "outline small"}
													data-variant={selected ? undefined : "secondary"}
													onClick={() => {
														updateModel((m) => {
															const list = Array.isArray(m.modalities)
																? [...m.modalities]
																: [];
															const pos = list.indexOf(mod.id);
															if (pos >= 0) {
																list.splice(pos, 1);
															} else {
																list.push(mod.id);
															}
															if (list.length === 0) {
																delete m.modalities;
															} else {
																m.modalities = list;
															}
															return m;
														});
														return;
													}}
												>
													{mod.label}
												</button>
											);
										})}
									</div>
								</Field>
							</div>
							<JsonExtraEditor
								value={extra}
								summary="额外自定义字段（JSON对象）"
								label="透传到请求体的额外参数"
								hint="例如chat_template_kwargs等自定义字段，留空或填{}表示无额外字段"
								errorKey={`model-extra-${idx}`}
								onJsonError={onJsonError}
								onValidJson={(obj) => {
									updateModel((m) => {
										return mergeExtra(
											m as Record<string, unknown>,
											MODEL_KNOWN_KEYS,
											obj,
										) as ModelItem;
									});
									return;
								}}
							/>
						</div>
					</details>
				);
			})}
		</div>
	);
};
