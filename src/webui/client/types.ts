import type { Config } from "../../schemas/config";

export type Modality = "text" | "image" | "audio" | "video";
export type ModelItem = Config["models"][number];
export type McpServerItem = Config["mcpServers"][string];
export type TabId = "bot" | "models" | "apiKeys" | "mcpServers" | "brec" | "relay" | "etc" | "raw";

export interface JsonSchemaNode {
	description?: string;
	items?: JsonSchemaNode;
	properties?: Record<string, JsonSchemaNode>;
	additionalProperties?: JsonSchemaNode | boolean;
}

export interface ValidationIssue {
	path: string;
	message: string;
}

export type ConfigUpdater = (updater: (draft: Config) => Config) => void;
export type DescGetter = (path: string[], fallback?: string) => string;

export interface TabCommonProps {
	config: Config;
	desc: DescGetter;
	globalError: string;
	issues: ValidationIssue[];
	updateConfig: ConfigUpdater;
}

export interface OatGlobal {
	toast: (
		message: string,
		title?: string,
		options?: { variant?: "info" | "success" | "warning" | "danger"; placement?: string },
	) => void;
}

declare global {
	interface Window {
		ot?: OatGlobal;
	}
}
