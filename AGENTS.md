# amadeus

QQ群聊机器人，TypeScript+ESM单入口`src/index.ts`，没有测试套件。命令都在仓库根目录跑。

## 依赖与构建

- `@nickyzj2023/ai`和`@nickyzj2023/utils`由`pnpm-workspace.yaml`的`overrides`指向`link:../ai`、`link:../utils`，本机必须有这两个同级仓库；`pnpm-workspace.yaml`与`pnpm-lock.yaml`被故意git ignore，别提交
- pnpm靠`allowBuilds`放行`esbuild`/`sharp`构建脚本，`sharp`是原生依赖
- `pnpm build`执行`scripts/build.ts`：先把`dist/config.json`备份到`.config.json.bak`，`tsdown`清空`dist`后还原，最后生成schema；失败也会还原，不要在构建中途删备份
- 改配置字段后跑`pnpm schema`重建`dist/config.schema.json`；`ConfigSchema`里的`description`就是编辑器提示的来源，同时更新`scripts/config.example.json`
- `dist`是提交分发的产物，`dist/config.json`含密钥已忽略且会被构建保留，别删也别提交

## 启动与运行

- `pnpm dev`是`tsx watch src/index.ts`，仍读`dist/config.json`，首次启动前必须先把`dist/config.example.json`改名填好；`pnpm start`和`run.bat`都是`node dist/index.mjs`
- 配置路径`resolve("dist/config.json")`、提示词路径`resolve("src/openai/prompts")`都按cwd解析，必须从仓库根目录启动；`dist/openai/prompts`那份副本运行时不会被读
- 两个OneBot端口不可混用：`onebotHttpPort`用于主动请求`127.0.0.1`，`onebotHttpPostPort`用于接收协议端POST`/`；`bot.selfId`是字符串
- 群消息和用户记忆存在cwd下的`data/group/{群号}.json`、`data/user/{QQ号}.json`，`data/`已忽略；进程收到SIGINT/SIGTERM时全量落盘
- 提示词是`src/openai/prompts/*.md`，`{bot.selfId}`这类占位符由`src/openai/utils/constants.ts`从config替换，新增提示词必须同时在这里加载，且启动时同步读文件
- 工具表`openaiTools`在模块加载时构建：填了对应apiKey才启用联网搜索/生图，配了`mcpServers`才加载MCP；`generate_image`依赖`beforeToolCall`注入群号，新增工具要检查这两个钩子

## 代码约定

- ESM但`moduleResolution`是`bundler`：相对导入不用写`.js`后缀，目录导入也省略`/index`（`tsdown`打包、`tsx`跑dev都能解析），`@/*`别名指向`src/*`，`verbatimModuleSyntax`要求类型用`import type`
- `src/common/http-server.ts`是手写的Hono子集，只支持精确路径和get/post/put/delete，别按完整框架去扩展
- `src/config-schema.ts`是配置校验唯一来源：顶层及`bot`/`etc`/`apiKeys`用`strictObject`，多写字段会启动报错；`models`和MCP服务用`looseObject`透传自定义请求体字段
- `src/common/webdav.ts`里的WebDAV地址和本地路径是作者私有硬编码，别当通用配置改写
- 无`test`脚本，也无lint/formatter：只用`pnpm typecheck`跑`tsc --noEmit`，`pnpm build`可兜住解析和打包错误
