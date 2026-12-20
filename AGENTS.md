# amadeus

QQ群聊机器人，TypeScript+ESM单入口`src/index.ts`，没有测试套件。命令都在仓库根目录跑。

## 目录

- `src/index.ts`：接收HTTP消息、按群加锁处理、优雅退出
- `src/onebot/`：OneBot事件生命周期（`before-llm`里的`beforeLLM`/`beforeToolCall`/`afterToolResult`、工具HTTP、消息段解析）
- `src/onebot-openai/`：OneBot消息段与OpenAI消息互转
- `src/openai/`：模型调用与工具（`tools/*`、`after-llm`压缩上下文、`utils/*`）
- `src/utils/`：`config`、`prompt`、`db`、`http-server`、`webdav`、`ffmpeg`、`image`等
- `src/schemas/`：valibot配置与协议schema
- `src/prompts/`：提示词markdown

## 依赖与构建

- `@nickyzj2023/ai`和`@nickyzj2023/utils`由`pnpm-workspace.yaml`的`overrides`指向`link:../ai`、`link:../utils`，本机必须有这两个同级仓库；`pnpm-workspace.yaml`与`pnpm-lock.yaml`被故意git ignore，别提交
- pnpm靠`allowBuilds`放行`esbuild`/`gifsicle`/`sharp`构建脚本，`sharp`/`gifsicle`是原生依赖
- `pnpm build`执行`scripts/build.ts`：先把`dist/config.json`备份到`.config.json.bak`，`tsdown`清空`dist`并拷贝`src/prompts/**/*.md`和`scripts/config.example.json`，最后还原备份、生成`dist/config.schema.json`并回写`$schema`；失败也会还原，不要在构建中途删备份
- 没有`pnpm schema`脚本，改配置字段后直接`pnpm build`重建schema；`src/schemas/config.ts`的`description`就是编辑器提示来源，同时更新`scripts/config.example.json`
- `dist`是提交分发的产物，`dist/config.json`含密钥已忽略且会被构建保留，别删也别提交

## 启动与运行

- `pnpm dev`是`tsx watch src/index.ts`，仍读`dist/config.json`，首次启动前必须先把`dist/config.example.json`改名填好；`pnpm start`和`run.bat`都是`node dist/index.mjs`
- 配置路径`resolve("dist/config.json")`、数据路径`${process.cwd()}/data/...`都按cwd解析，必须从仓库根目录启动
- 提示词在`src/prompts/*.md`，由`src/utils/prompt.ts`按模块位置定位（生产读`dist/prompts`，开发读`src/prompts`），不依赖cwd；首次使用时懒加载并常驻内存，`{bot.selfId}`这类占位符从config取值替换；新增提示词要在`src/utils/prompt.ts`加导出的getter
- 两个OneBot端口不可混用：`onebotHttpPort`用于主动请求`127.0.0.1`，`onebotHttpPostPort`用于接收协议端POST`/`；`bot.selfId`是字符串
- 群消息和用户记忆存在cwd下的`data/group/{群号}.json`、`data/user/{QQ号}.json`，`data/`已忽略；群消息常驻内存，超过`etc.maxActiveGroupCount`会释放不活跃群并落盘，进程收到SIGINT/SIGTERM时全量落盘
- 工具表`openaiTools`在`src/openai/tools/index.ts`模块加载时构建：base工具常驻，填了`apiKeys.tinyfish`启用`web-search`/`web-fetch`，填了`apiKeys.agnes`启用`generate-image`，配了`mcpServers`用top-level await加载MCP；`beforeToolCall`给`generate_image`注入群号，`afterToolResult`按`etc.maxTurnsToReply`提醒早停，新增工具要检查这两个钩子
- 处理流程：`beforeLLM`可提前返回消息段（如B站链接解析），不触发模型；否则按`group-{群号}`加锁，非@消息按`etc.replyProbabilityNotAt`概率放行；`generateContent`里模型出错会自动轮换同模态下一个模型并重试

## 代码约定

- ESM但`moduleResolution`是`bundler`：相对导入不用写`.js`后缀，目录导入也省略`/index`（`tsdown`打包、`tsx`跑dev都能解析），`@/*`别名指向`src/*`，`verbatimModuleSyntax`要求类型用`import type`
- `src/utils/http-server.ts`是手写的Hono子集，只支持精确路径和get/post/put/delete，别按完整框架去扩展
- `src/schemas/config.ts`是配置校验唯一来源：顶层及`bot`/`apiKeys`/`brec`/`etc`用`strictObject`，多写字段会启动报错；`models`和MCP服务用`looseObject`透传自定义请求体字段
- `src/utils/webdav.ts`里的WebDAV地址和本地路径是作者私有硬编码，别当通用配置改写
- 无`test`脚本，也无lint/formatter：只用`pnpm typecheck`跑`tsc --noEmit`，`pnpm build`可兜住解析和打包错误
