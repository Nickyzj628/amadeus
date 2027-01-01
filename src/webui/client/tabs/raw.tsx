/** @jsxImportSource hono/jsx/dom */
import type { FC } from "hono/jsx/dom";
import type { Config } from "../../../schemas/config";
import { Banners } from "../components";
import type { ValidationIssue } from "../types";

interface RawTabProps {
	rawText: string;
	rawError: string;
	globalError: string;
	issues: ValidationIssue[];
	onChange: (nextText: string, parsed: Config | null, error: string) => void;
}

export const RawTab: FC<RawTabProps> = ({ rawText, rawError, globalError, issues, onChange }) => {
	const parseAndEmit = (text: string, format: boolean) => {
		try {
			const parsed = JSON.parse(text);
			if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
				onChange(text, null, "根值必须是JSON对象");
				return;
			}
			const nextText = format ? JSON.stringify(parsed, null, "\t") : text;
			onChange(nextText, parsed as Config, "");
		} catch (error) {
			onChange(text, null, (error as Error).message);
		}
	};

	return (
		<div class="vstack gap-4">
			<div class="flex items-center justify-between gap-4">
				<div>
					<h1 class="section-title">原始JSON</h1>
					<p class="section-desc">直接编辑完整配置对象，切换回表单或保存时自动校验结构</p>
				</div>
				<button
					type="button"
					class="outline small"
					data-variant="secondary"
					onClick={() => {
						parseAndEmit(rawText, true);
						return;
					}}
				>
					格式化JSON
				</button>
			</div>
			<Banners globalError={globalError} issues={issues} />
			{rawError ? (
				<div role="alert" data-variant="error">
					JSON语法错误：{rawError}
				</div>
			) : null}
			<div class="card card-flush">
				<textarea
					class="raw-editor"
					style="border:0;margin:0;border-radius:var(--radius-medium);"
					spellcheck={false}
					value={rawText}
					aria-invalid={rawError ? "true" : undefined}
					onInput={(e) => {
						parseAndEmit((e.currentTarget as HTMLTextAreaElement).value, false);
						return;
					}}
				/>
			</div>
		</div>
	);
};
