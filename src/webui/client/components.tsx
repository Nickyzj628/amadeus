/** @jsxImportSource hono/jsx/dom */
import type { FC } from "hono/jsx/dom";
import { signal } from "hono/jsx/signal";
import type { TabId, ValidationIssue } from "./types";

export const IconBase: FC<{ children: unknown; strokeWidth?: number }> = ({
	children,
	strokeWidth = 1.75,
}) => {
	return (
		<svg
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width={strokeWidth}
			stroke-linecap="round"
			stroke-linejoin="round"
		>
			{children}
		</svg>
	);
};

export const TabIcon: FC<{ id: TabId }> = ({ id }) => {
	if (id === "bot") {
		return (
			<IconBase>
				<rect x="3" y="8" width="18" height="12" rx="3" />
				<path d="M12 8V4" />
				<circle cx="12" cy="3" r="1" />
				<path d="M8 14h.01" />
				<path d="M16 14h.01" />
			</IconBase>
		);
	}
	if (id === "models") {
		return (
			<IconBase>
				<path d="M12 3 2 8l10 5 10-5-10-5Z" />
				<path d="m2 12 10 5 10-5" />
				<path d="m2 16 10 5 10-5" />
			</IconBase>
		);
	}
	if (id === "apiKeys") {
		return (
			<IconBase>
				<circle cx="7.5" cy="15.5" r="4.5" />
				<path d="m21 2-9.6 9.6" />
				<path d="m15.5 7.5 3 3L22 7l-3-3" />
			</IconBase>
		);
	}
	if (id === "mcpServers") {
		return (
			<IconBase>
				<path d="M12 22v-5" />
				<path d="M9 8V2" />
				<path d="M15 8V2" />
				<path d="M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z" />
			</IconBase>
		);
	}
	if (id === "brec") {
		return (
			<IconBase>
				<rect x="2" y="7" width="20" height="14" rx="2" />
				<path d="m8 3 4 4 4-4" />
				<circle cx="12" cy="14" r="2.5" />
			</IconBase>
		);
	}
	if (id === "relay") {
		return (
			<IconBase>
				<circle cx="12" cy="12" r="9" />
				<path d="M3 12h18" />
				<path d="M12 3a15 15 0 0 1 0 18" />
				<path d="M12 3a15 15 0 0 0 0 18" />
			</IconBase>
		);
	}
	if (id === "etc") {
		return (
			<IconBase>
				<line x1="4" y1="21" x2="4" y2="14" />
				<line x1="4" y1="10" x2="4" y2="3" />
				<line x1="12" y1="21" x2="12" y2="12" />
				<line x1="12" y1="8" x2="12" y2="3" />
				<line x1="20" y1="21" x2="20" y2="16" />
				<line x1="20" y1="12" x2="20" y2="3" />
				<line x1="1" y1="14" x2="7" y2="14" />
				<line x1="9" y1="8" x2="15" y2="8" />
				<line x1="17" y1="16" x2="23" y2="16" />
			</IconBase>
		);
	}
	return (
		<IconBase>
			<path d="M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5c0 1.1.9 2 2 2h1" />
			<path d="M16 21h1a2 2 0 0 0 2-2v-5c0-1.1.9-2 2-2a2 2 0 0 1-2-2V5a2 2 0 0 0-2-2h-1" />
		</IconBase>
	);
};

export const Field: FC<{
	label: string;
	fieldKey?: string;
	hint?: string;
	col?: 6 | 12;
	children: unknown;
}> = ({ label, fieldKey, hint, col = 12, children }) => {
	return (
		<div data-field class={`col-${col}`}>
			<label class="field-label-row">
				<span>{label}</span>
				{fieldKey ? <span class="field-key">{fieldKey}</span> : null}
			</label>
			{children}
			{hint ? <small data-hint>{hint}</small> : null}
		</div>
	);
};

export const PasswordInput: FC<{
	value: string | undefined;
	placeholder?: string;
	onInput: (value: string) => void;
}> = ({ value, placeholder, onInput }) => {
	const visible = signal(false);
	return (
		<fieldset class="group">
			<input
				class="mono"
				type={visible.value ? "text" : "password"}
				value={value ?? ""}
				placeholder={placeholder}
				onInput={(e) => {
					onInput((e.currentTarget as HTMLInputElement).value);
					return;
				}}
			/>
			<button
				type="button"
				class="outline icon"
				data-variant="secondary"
				aria-label="显示或隐藏密钥"
				title={visible.value ? "隐藏" : "显示"}
				onClick={() => {
					visible.value = !visible.value;
					return;
				}}
			>
				{visible.value ? (
					<IconBase>
						<path d="M9.9 4.24A10.9 10.9 0 0 1 12 4c6.5 0 10 8 10 8a18.5 18.5 0 0 1-2.16 3.19" />
						<path d="M6.61 6.61A13.5 13.5 0 0 0 2 12s3.5 8 10 8a10.7 10.7 0 0 0 5.39-1.61" />
						<line x1="2" y1="2" x2="22" y2="22" />
					</IconBase>
				) : (
					<IconBase>
						<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
						<circle cx="12" cy="12" r="3" />
					</IconBase>
				)}
			</button>
		</fieldset>
	);
};

export const SwitchRow: FC<{
	label: string;
	hint?: string;
	checked: boolean;
	onChange: (checked: boolean) => void;
}> = ({ label, hint, checked, onChange }) => {
	return (
		<div class="switch-row">
			<div>
				<div class="switch-title">{label}</div>
				{hint ? <small class="text-light">{hint}</small> : null}
			</div>
			<input
				type="checkbox"
				role="switch"
				checked={checked}
				onChange={(e) => {
					onChange((e.currentTarget as HTMLInputElement).checked);
					return;
				}}
			/>
		</div>
	);
};

export const NumberInput: FC<{
	value: number | undefined;
	min?: number;
	max?: number;
	step?: string;
	float?: boolean;
	optional?: boolean;
	placeholder?: string;
	onValue: (value: number | undefined) => void;
}> = ({ value, min, max, step, float, optional, placeholder, onValue }) => {
	return (
		<input
			type="number"
			min={min}
			max={max}
			step={step}
			value={value === undefined || Number.isNaN(value) ? "" : String(value)}
			placeholder={placeholder}
			onInput={(e) => {
				const raw = (e.currentTarget as HTMLInputElement).value.trim();
				if (!raw) {
					onValue(optional ? undefined : ("" as unknown as number));
					return;
				}
				onValue(float ? Number.parseFloat(raw) : Number.parseInt(raw, 10));
				return;
			}}
		/>
	);
};

export const Banners: FC<{ globalError: string; issues: ValidationIssue[] }> = ({
	globalError,
	issues,
}) => {
	return (
		<>
			{globalError ? (
				<div role="alert" data-variant="error">
					<div class="alert-body">{globalError}</div>
				</div>
			) : null}
			{issues.length > 0 ? (
				<div role="alert" data-variant="error">
					<div class="alert-body">
						<strong>配置校验未通过：</strong>
						<ul>
							{issues.map((issue, idx) => {
								return (
									<li key={`${issue.path}-${idx}`}>
										<strong>{issue.path}</strong>：{issue.message}
									</li>
								);
							})}
						</ul>
					</div>
				</div>
			) : null}
		</>
	);
};

export const JsonExtraEditor: FC<{
	value: Record<string, unknown>;
	summary: string;
	label: string;
	hint?: string;
	placeholder?: string;
	errorKey: string;
	onValidJson: (obj: Record<string, unknown>) => void;
	onJsonError: (key: string, message: string | null) => void;
}> = ({ value, summary, label, hint, placeholder, errorKey, onValidJson, onJsonError }) => {
	const initialCount = Object.keys(value).length;
	const text = signal(initialCount > 0 ? JSON.stringify(value, null, 2) : "");
	const localError = signal("");

	return (
		<details class="extra-details" open={initialCount > 0}>
			<summary>
				<span>
					{summary}
					{initialCount > 0 ? ` · ${initialCount}项` : ""}
				</span>
			</summary>
			<div data-field aria-invalid={localError.value ? "true" : undefined}>
				<label>{label}</label>
				<textarea
					class="mono"
					value={text.value}
					placeholder={placeholder || "{ }"}
					aria-invalid={localError.value ? "true" : undefined}
					onInput={(e) => {
						const raw = (e.currentTarget as HTMLTextAreaElement).value;
						text.value = raw;
						const trimmed = raw.trim();
						if (!trimmed) {
							localError.value = "";
							onJsonError(errorKey, null);
							onValidJson({});
							return;
						}
						try {
							const parsed = JSON.parse(trimmed);
							if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
								throw new Error("必须是JSON对象");
							}
							localError.value = "";
							onJsonError(errorKey, null);
							onValidJson(parsed as Record<string, unknown>);
						} catch (error) {
							const msg = (error as Error).message;
							localError.value = msg;
							onJsonError(errorKey, `${summary}：${msg}`);
						}
						return;
					}}
				/>
				{hint ? <small data-hint>{hint}</small> : null}
				<span class="error">JSON格式错误：{localError.value}</span>
			</div>
		</details>
	);
};
