/** @jsxImportSource hono/jsx/dom */
import type { FC } from "hono/jsx/dom";
import type { Config } from "../../../schemas/config";
import { Banners, Field, IconBase, JsonExtraEditor } from "../components";
import type { McpServerItem, TabCommonProps } from "../types";
import { extractExtra, MCP_KNOWN_KEYS, mergeExtra, notify, parseStringList } from "../utils";

interface McpTabProps extends TabCommonProps {
	onJsonError: (key: string, message: string | null) => void;
}

export const McpTab: FC<McpTabProps> = ({
	config,
	desc,
	globalError,
	issues,
	updateConfig,
	onJsonError,
}) => {
	const entries = Object.entries(config.mcpServers || {});
	return (
		<div class="vstack gap-4">
			<div class="flex items-center justify-between gap-4">
				<div>
					<h1 class="section-title">MCP服务</h1>
					<p class="section-desc">{desc(["mcpServers"], "远程MCP工具服务器配置")}</p>
				</div>
				<button
					type="button"
					onClick={() => {
						updateConfig((draft) => {
							let n = 1;
							let key = `server-${n}`;
							while (Object.prototype.hasOwnProperty.call(draft.mcpServers, key)) {
								n += 1;
								key = `server-${n}`;
							}
							draft.mcpServers[key] = { type: "streamable_http", url: "" };
							return draft;
						});
						return;
					}}
				>
					<IconBase strokeWidth={2}>
						<path d="M12 5v14" />
						<path d="M5 12h14" />
					</IconBase>
					<span>添加服务</span>
				</button>
			</div>
			<Banners globalError={globalError} issues={issues} />
			{entries.length === 0 ? (
				<div class="empty-box">还没有配置远程MCP服务，点击右上角「添加服务」新增。</div>
			) : (
				entries.map(([name, server]) => {
					const extra = extractExtra(server as Record<string, unknown>, MCP_KNOWN_KEYS);
					const headersObj =
						server.headers && typeof server.headers === "object"
							? (server.headers as Record<string, unknown>)
							: {};
					const updateServer = (fn: (s: McpServerItem) => McpServerItem) => {
						updateConfig((draft) => {
							const cur = draft.mcpServers[name];
							if (cur) {
								draft.mcpServers[name] = fn(cur);
							}
							return draft;
						});
					};
					return (
						<article class="card card-flush" key={name}>
							<header class="card-head">
								<div class="hstack gap-2">
									<span class="badge outline">MCP</span>
									<strong>{name}</strong>
								</div>
								<button
									type="button"
									class="ghost small icon"
									data-variant="danger"
									title="删除"
									onClick={() => {
										updateConfig((draft) => {
											delete draft.mcpServers[name];
											return draft;
										});
										onJsonError(`mcp-headers-${name}`, null);
										onJsonError(`mcp-extra-${name}`, null);
										return;
									}}
								>
									<IconBase>
										<path d="M3 6h18" />
										<path d="M8 6V4h8v2" />
										<path d="M19 6l-1 14H6L5 6" />
									</IconBase>
								</button>
							</header>
							<div class="card-body">
								<div class="row">
									<Field label="服务键名" hint="唯一标识，失焦后替换键名" col={6}>
										<input
											class="mono"
											type="text"
											value={name}
											onChange={(e) => {
												const el = e.currentTarget as HTMLInputElement;
												const nextName = el.value.trim();
												if (!nextName) {
													el.value = name;
													notify("服务键名不能为空", "danger");
													return;
												}
												if (nextName === name) {
													return;
												}
												if (Object.prototype.hasOwnProperty.call(config.mcpServers, nextName)) {
													el.value = name;
													notify(`键名已存在：${nextName}`, "danger");
													return;
												}
												updateConfig((draft) => {
													const nextMap: Config["mcpServers"] = {};
													for (const [k, v] of Object.entries(draft.mcpServers)) {
														nextMap[k === name ? nextName : k] = v;
													}
													draft.mcpServers = nextMap;
													return draft;
												});
												return;
											}}
										/>
									</Field>
									<Field
										label="连接方式"
										fieldKey="type"
										hint={desc(["mcpServers", "*", "type"])}
										col={6}
									>
										<select
											value={server.type}
											onChange={(e) => {
												const val = (e.currentTarget as HTMLSelectElement)
													.value as McpServerItem["type"];
												updateServer((s) => {
													s.type = val;
													return s;
												});
												return;
											}}
										>
											<option value="streamable_http">streamable_http</option>
											<option value="sse">sse</option>
										</select>
									</Field>
									<Field
										label="MCP服务地址"
										fieldKey="url"
										hint={desc(["mcpServers", "*", "url"])}
									>
										<input
											class="mono"
											type="text"
											value={server.url}
											placeholder="https://example.com/mcp"
											onInput={(e) => {
												const val = (e.currentTarget as HTMLInputElement).value;
												updateServer((s) => {
													s.url = val;
													return s;
												});
												return;
											}}
										/>
									</Field>
									<Field
										label="忽略的工具名"
										fieldKey="ignoredToolNames"
										hint="多个工具名用逗号分隔"
									>
										<input
											class="mono"
											type="text"
											value={(server.ignoredToolNames ?? []).join(", ")}
											placeholder="tool_a, tool_b"
											onInput={(e) => {
												const arr = parseStringList((e.currentTarget as HTMLInputElement).value);
												updateServer((s) => {
													if (arr.length === 0) {
														delete s.ignoredToolNames;
													} else {
														s.ignoredToolNames = arr;
													}
													return s;
												});
												return;
											}}
										/>
									</Field>
								</div>
								<JsonExtraEditor
									value={headersObj}
									summary="请求头headers（JSON对象）"
									label="HTTP请求头"
									hint={desc(["mcpServers", "*", "headers"])}
									placeholder='{"x-api-key":"xxxxx"}'
									errorKey={`mcp-headers-${name}`}
									onJsonError={onJsonError}
									onValidJson={(obj) => {
										updateServer((s) => {
											if (Object.keys(obj).length === 0) {
												delete s.headers;
											} else {
												s.headers = obj;
											}
											return s;
										});
										return;
									}}
								/>
								<JsonExtraEditor
									value={extra}
									summary="额外自定义字段（JSON对象）"
									label="透传到MCP配置的额外字段"
									errorKey={`mcp-extra-${name}`}
									onJsonError={onJsonError}
									onValidJson={(obj) => {
										updateServer((s) => {
											return mergeExtra(
												s as Record<string, unknown>,
												MCP_KNOWN_KEYS,
												obj,
											) as McpServerItem;
										});
										return;
									}}
								/>
							</div>
						</article>
					);
				})
			)}
		</div>
	);
};
