/** @jsxImportSource hono/jsx/dom */
import { type FC, Fragment, render } from "hono/jsx/dom";
import { computed, effect, signal } from "hono/jsx/signal";
import type { Config } from "../schemas/config";
import { Banners, IconBase, TabIcon } from "./client/components";
import { ApiKeysTab } from "./client/tabs/api-keys";
import { BotTab } from "./client/tabs/bot";
import { BrecTab } from "./client/tabs/brec";
import { EtcTab } from "./client/tabs/etc";
import { McpTab } from "./client/tabs/mcp";
import { ModelsTab } from "./client/tabs/models";
import { RawTab } from "./client/tabs/raw";
import { RelayTab } from "./client/tabs/relay";
import type { JsonSchemaNode, TabId, ValidationIssue } from "./client/types";
import { cloneJson, getSchemaDesc, notify, TABS } from "./client/utils";

const App: FC = () => {
	const config = signal<Config | null>(null);
	const originalSnapshot = signal("");
	const schema = signal<JsonSchemaNode | null>(null);
	const configPath = signal("dist/config.json");
	const activeTab = signal<TabId>("bot");
	const saving = signal(false);
	const savedFlash = signal(false);
	const globalError = signal("");
	const issues = signal<ValidationIssue[]>([]);
	const rawText = signal("");
	const rawError = signal("");
	const jsonErrors = signal<Record<string, string>>({});

	const setJsonError = (key: string, message: string | null) => {
		const next = { ...jsonErrors.value };
		if (!message) {
			delete next[key];
		} else {
			next[key] = message;
		}
		jsonErrors.value = next;
		return;
	};

	const loadConfig = async (announce = false) => {
		globalError.value = "";
		issues.value = [];
		try {
			const res = await fetch("/webui/api/config", { headers: { Accept: "application/json" } });
			const data = (await res.json()) as {
				config?: Config;
				schema?: JsonSchemaNode | null;
				path?: string;
				error?: string;
			};
			if (!res.ok || !data.config) {
				throw new Error(data.error || `HTTP ${res.status}`);
			}
			config.value = data.config;
			originalSnapshot.value = JSON.stringify(data.config);
			schema.value = data.schema ?? null;
			rawText.value = JSON.stringify(data.config, null, "\t");
			rawError.value = "";
			jsonErrors.value = {};
			savedFlash.value = false;
			if (data.path) {
				configPath.value = data.path;
			}
			if (announce) {
				notify("已重新读取dist/config.json", "info");
			}
		} catch (error) {
			globalError.value = `无法读取配置：${(error as Error).message}`;
		}
		return;
	};

	effect(() => {
		void loadConfig();
		return;
	});

	const updateConfig = (updater: (draft: Config) => Config) => {
		const prev = config.value;
		if (!prev) {
			return;
		}
		config.value = updater(cloneJson(prev));
		savedFlash.value = false;
		return;
	};

	const isDirty = computed(() => {
		const current = config.value;
		if (!current) {
			return false;
		}
		if (activeTab.value === "raw") {
			if (rawError.value) {
				return true;
			}
			try {
				return JSON.stringify(JSON.parse(rawText.value)) !== originalSnapshot.value;
			} catch {
				return true;
			}
		}
		return JSON.stringify(current) !== originalSnapshot.value || Object.keys(jsonErrors.value).length > 0;
	});

	effect(() => {
		const onBeforeUnload = (e: BeforeUnloadEvent) => {
			if (isDirty.value) {
				e.preventDefault();
				e.returnValue = "";
			}
			return;
		};
		window.addEventListener("beforeunload", onBeforeUnload);
		return () => {
			window.removeEventListener("beforeunload", onBeforeUnload);
			return;
		};
	});

	const saveConfig = async () => {
		const current = config.value;
		if (!current || saving.value) {
			return;
		}
		let payload = current;
		if (activeTab.value === "raw") {
			try {
				const parsed = JSON.parse(rawText.value);
				if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
					rawError.value = "根值必须是JSON对象";
					notify("JSON根值必须是对象", "danger");
					return;
				}
				payload = parsed as Config;
				config.value = payload;
				rawError.value = "";
			} catch (error) {
				rawError.value = (error as Error).message;
				notify("JSON语法有误，无法保存", "danger");
				return;
			}
		}
		const errorValues = Object.values(jsonErrors.value);
		if (errorValues.length > 0) {
			notify(`有JSON字段格式有误：${errorValues[0]}`, "danger");
			return;
		}

		saving.value = true;
		globalError.value = "";
		issues.value = [];
		try {
			const res = await fetch("/webui/api/config", {
				method: "PUT",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(payload),
			});
			const data = (await res.json()) as {
				config?: Config;
				issues?: ValidationIssue[];
				message?: string;
				error?: string;
			};
			if (!res.ok || !data.config) {
				issues.value = Array.isArray(data.issues) ? data.issues : [];
				globalError.value = data.issues ? "" : data.error || "保存失败";
				notify(data.error || "保存失败", "danger");
				return;
			}
			config.value = data.config;
			originalSnapshot.value = JSON.stringify(data.config);
			rawText.value = JSON.stringify(data.config, null, "\t");
			savedFlash.value = true;
			notify(data.message || "已保存", "success");
		} catch (error) {
			const msg = (error as Error).message;
			globalError.value = `保存请求失败：${msg}`;
			notify(`保存请求失败：${msg}`, "danger");
		} finally {
			saving.value = false;
		}
		return;
	};

	effect(() => {
		const onKeyDown = (e: KeyboardEvent) => {
			if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
				e.preventDefault();
				void saveConfig();
			}
			return;
		};
		window.addEventListener("keydown", onKeyDown);
		return () => {
			window.removeEventListener("keydown", onKeyDown);
			return;
		};
	});

	const resetConfig = () => {
		if (!originalSnapshot.value) {
			return;
		}
		const restored = JSON.parse(originalSnapshot.value) as Config;
		config.value = restored;
		rawText.value = JSON.stringify(restored, null, "\t");
		rawError.value = "";
		globalError.value = "";
		issues.value = [];
		jsonErrors.value = {};
		savedFlash.value = false;
		notify("已还原为上次读取的配置", "info");
		return;
	};

	const switchTab = (nextTab: TabId) => {
		if (nextTab === activeTab.value || !config.value) {
			return;
		}
		if (activeTab.value === "raw") {
			try {
				const parsed = JSON.parse(rawText.value);
				if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
					rawError.value = "根值必须是JSON对象";
					notify("请先修正JSON语法错误再切换分类", "danger");
					return;
				}
				config.value = parsed as Config;
				rawError.value = "";
			} catch (error) {
				rawError.value = (error as Error).message;
				notify("请先修正JSON语法错误再切换分类", "danger");
				return;
			}
		}
		if (nextTab === "raw") {
			if (Object.keys(jsonErrors.value).length > 0) {
				notify("存在格式错误的额外JSON字段，请先修正", "danger");
				return;
			}
			rawText.value = JSON.stringify(config.value, null, "\t");
			rawError.value = "";
		}
		activeTab.value = nextTab;
		const layout = document.querySelector("[data-sidebar-layout][data-sidebar-open]");
		if (layout && window.matchMedia("(max-width: 768px)").matches) {
			layout.removeAttribute("data-sidebar-open");
		}
		return;
	};

	const desc = (path: string[], fallback = "") => {
		return getSchemaDesc(schema.value, path, fallback);
	};

	const statusText = computed(() => {
		if (saving.value) {
			return "保存中...";
		}
		if (isDirty.value) {
			return "未保存更改";
		}
		if (savedFlash.value) {
			return "已保存";
		}
		return "已同步";
	});
	const statusVariant = computed(() => {
		if (saving.value) {
			return "secondary";
		}
		if (isDirty.value) {
			return "warning";
		}
		if (savedFlash.value) {
			return "success";
		}
		return "secondary";
	});

	const renderActiveTab = () => {
		if (!config.value) {
			return (
				<div class="vstack gap-4">
					<Banners globalError={globalError.value} issues={issues.value} />
					{!globalError.value ? <p class="text-light">正在读取dist/config.json...</p> : null}
				</div>
			);
		}
		const commonProps = {
			config: config.value,
			desc,
			globalError: globalError.value,
			issues: issues.value,
			updateConfig,
		};
		if (activeTab.value === "bot") {
			return <BotTab {...commonProps} />;
		}
		if (activeTab.value === "models") {
			return <ModelsTab {...commonProps} onJsonError={setJsonError} />;
		}
		if (activeTab.value === "apiKeys") {
			return <ApiKeysTab {...commonProps} />;
		}
		if (activeTab.value === "mcpServers") {
			return <McpTab {...commonProps} onJsonError={setJsonError} />;
		}
		if (activeTab.value === "brec") {
			return <BrecTab {...commonProps} />;
		}
		if (activeTab.value === "relay") {
			return <RelayTab {...commonProps} />;
		}
		if (activeTab.value === "etc") {
			return <EtcTab {...commonProps} />;
		}
		return (
			<RawTab
				rawText={rawText.value}
				rawError={rawError.value}
				globalError={globalError.value}
				issues={issues.value}
				onChange={(nextText, parsed, error) => {
					rawText.value = nextText;
					rawError.value = error;
					if (parsed) {
						config.value = parsed;
					}
					savedFlash.value = false;
					return;
				}}
			/>
		);
	};

	return (
		<div data-sidebar-layout>
			<header data-topnav>
				<button type="button" data-sidebar-toggle aria-label="切换侧边栏">
					<IconBase>
						<line x1="3" y1="6" x2="21" y2="6" />
						<line x1="3" y1="12" x2="21" y2="12" />
						<line x1="3" y1="18" x2="21" y2="18" />
					</IconBase>
				</button>
				<span class="brand-mark">A</span>
				<strong>amadeus</strong>
				<span class="badge" data-variant={statusVariant}>
					{statusText}
				</span>
				<span class="topnav-path">{configPath}</span>
				<div class="topnav-spacer" />
				<div class="hstack gap-2">
					<button
						type="button"
						class="ghost small"
						title="重新从磁盘读取"
						onClick={() => {
							if (isDirty.value && !window.confirm("有未保存的更改，确定重新读取磁盘配置吗？")) {
								return;
							}
							void loadConfig(true);
							return;
						}}
					>
						<IconBase>
							<path d="M3 12a9 9 0 0 1 15-6.7L21 8" />
							<path d="M21 3v5h-5" />
							<path d="M21 12a9 9 0 0 1-15 6.7L3 16" />
							<path d="M8 16H3v5" />
						</IconBase>
						<span>重新读取</span>
					</button>
					<button
						type="button"
						class="outline small"
						data-variant="secondary"
						disabled={!isDirty.value || saving.value}
						onClick={() => {
							resetConfig();
							return;
						}}
					>
						还原
					</button>
					<button
						type="button"
						class="small"
						disabled={!config.value || saving.value}
						onClick={() => {
							void saveConfig();
							return;
						}}
					>
						<IconBase>
							<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z" />
							<path d="M17 21v-8H7v8" />
							<path d="M7 3v5h8" />
						</IconBase>
						<span>保存配置</span>
					</button>
				</div>
			</header>

			<aside data-sidebar>
				<div data-sidebar-header>
					<span class="brand-mark">A</span>
					<strong>amadeus</strong>
				</div>
				<nav aria-label="配置分类">
					<ul>
						{TABS.map((tab) => {
							const count =
								tab.id === "models"
									? config.value?.models.length
									: tab.id === "mcpServers"
										? Object.keys(config.value?.mcpServers || {}).length
										: undefined;
							return (
								<Fragment key={tab.id}>
									{tab.sepBefore ? <li class="nav-sep" role="separator" /> : null}
									<li>
										<a
											aria-current={activeTab.value === tab.id ? "page" : undefined}
											onClick={(e) => {
												e.preventDefault();
												switchTab(tab.id);
												return;
											}}
										>
											<TabIcon id={tab.id} />
											<span>{tab.label}</span>
											{count !== undefined ? (
												<span class="badge outline sidebar-count">{count}</span>
											) : null}
										</a>
									</li>
								</Fragment>
							);
						})}
					</ul>
				</nav>
			</aside>

			<main>
				<div class="page-wrap">{renderActiveTab()}</div>
			</main>
		</div>
	);
};

const root = document.getElementById("root");
if (root) {
	render(<App />, root);
}
