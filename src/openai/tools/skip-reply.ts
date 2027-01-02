import { defineTool } from "@nickyzj2023/ai";

export default defineTool(
	"skip_reply",
	"不回复消息，调用后不会向用户输出任何内容。你应该在什么时候调用：\n- 用户主动要求结束对话时\n- 轮到你发言，但你没被@且完全插不上话时",
	{
		reason: {
			type: "string",
			description: "拒绝回复的理由。",
			required: true,
		},
	},
	({ reason }, extraArgs) => {
		// 手动推入一条工具调用结果
		if (extraArgs?.messages) {
			const toolCallId = extraArgs.messages.at(-1)?.tool_calls?.[0]?.id;
			extraArgs.messages.push({
				role: "tool",
				tool_call_id: toolCallId,
				content: "已拒绝回复用户，下一条消息将会是用户发起的另一轮对话",
			});
		}

		// 向上抛出异常，应能被src\index.ts正确处理
		const error = new Error(`模型拒绝回复消息，理由：${reason}`);
		error.name = "ignore";
		throw error;
	},
);
