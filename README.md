# amadeus

男生自用全新QQ群聊机器人，基于[LLBot](https://luckylillia.com/)/[SnowLuma](https://snowluma.github.io/)/[NeroNet](https://github.com/RinkaSK/NeroNet)

### 运行原理

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'primaryColor': '#f8fafc', 'primaryTextColor': '#0f172a', 'primaryBorderColor': '#cbd5e1', 'lineColor': '#64748b', 'secondaryColor': '#eff6ff', 'secondaryBorderColor': '#93c5fd', 'tertiaryColor': '#f1f5f9', 'clusterBkg': '#ffffff', 'clusterBorder': '#cbd5e1', 'edgeLabelBackground': '#ffffff'}, 'flowchart': {'curve': 'basis', 'wrappingWidth': 300, 'htmlLabels': true, 'nodeSpacing': 30, 'rankSpacing': 40}}}%%
flowchart TB
    upstream["<b>OneBot协议端</b><br/><small>LLBot/NapCat/SnowLuma/NeroNet等</small>"]
    upstream -->|"转发QQ群聊消息"| loadCtx

    subgraph project["本项目做的事（amadeus）"]
        direction TB
        loadCtx["<b>① 加载上下文</b><br/>内存里有当前群号的上下文？<br/>有→直接用<br/>无→从硬盘读<br/>并用最新角色卡刷新系统提示词"]
        loadCtx --> pre
        pre["<b>② 预处理：能否不调用模型直接回复？</b><br/>B站链接解析/以后加更多功能..."]
        pre -->|"命中"| direct["直接发送处理结果<br/>并记入上下文"]
        pre -->|"未命中"| convert

        subgraph convert["③ OneBot消息→OpenAI兼容消息数组"]
            direction TB
            subgraph rows["遍历消息段，按类型分派"]
                direction LR
                text["文本"] --> textWay["合并为文本消息"]
                at["@某人"] --> atWay["记录被@的群友"]
                image["图片"] --> imageWay["<b>模型支持图像？</b><br/>是→压缩后转base64<br/>否→另一个视觉模型<br/>转译成自然语言描述"]
                audio["音频"] --> audioWay["<b>模型支持音频？</b><br/>是→转wav后转base64<br/>否→多模态模型<br/>转译成自然语言描述"]
                video["视频"] --> videoWay["多模态模型<br/>转译成自然语言描述"]
                forward["合并转发"] --> forwardWay["展开为引用消息"]
                reply["回复"] --> replyWay["展开被回复消息"]
            end
            rows --> example["<b>最终消息content示例</b><br/>&amp;lt;message&amp;gt;<br/>　&amp;lt;user_name&amp;gt;群友&amp;lt;/user_name&amp;gt;<br/>　&amp;lt;body&amp;gt;文本内容&amp;lt;/body&amp;gt;<br/>&amp;lt;/message&amp;gt;<br/>&amp;lt;image&amp;gt;图片描述&amp;lt;/image&amp;gt;<br/>&amp;lt;video&amp;gt;视频描述&amp;lt;/video&amp;gt;<br/>&amp;lt;audio&amp;gt;音频描述&amp;lt;/audio&amp;gt;"]
        end

        convert --> atCheck{"④ @机器人？"}
        atCheck -->|"是"| active["主动回复机制<br/>最多4行，@发送人"]
        atCheck -->|"否"| passiveCheck{"被动回复？"}
        passiveCheck -->|"是，极小概率"| passive["被动回复机制<br/>最多1行，不@发送人"]
        passiveCheck -->|"否"| skip["跳过本条消息"]

        active --> injectMemory["⑤ 注入当前发言者的记忆<br/>到上下文末尾"]
        passive --> injectMemory
        injectMemory --> llm["上下文交给模型生成回复<br/>模仿真人群友分段延时发出"]
        llm --> collectMem["<b>⑥ 收尾：整理记忆</b><br/>总结前从待压缩消息中采集记忆点<br/>自动新增/更新/删除用户记忆"]
        collectMem --> tidy["整理上下文<br/>删除注入的临时记忆<br/>压缩N天前的消息<br/>通用压缩方案：<br/>· 精简工具调用结果<br/>· 精简图片/音频/视频消息"]
        tidy --> save["保存上下文到<br/>data/group/群号.json"]
    end

    classDef subtle fill:#f1f5f9,stroke:#cbd5e1,color:#0f172a
    classDef decision fill:#eff6ff,stroke:#93c5fd,color:#0f172a
    classDef done fill:#ecfdf5,stroke:#6ee7b7,color:#064e3b
    classDef muted fill:#ffffff,stroke:#cbd5e1,color:#64748b,stroke-dasharray:4 3
    class upstream subtle
    class atCheck,passiveCheck decision
    class direct,save done
    class skip muted
    style project fill:#f8fbff,stroke:#93c5fd,stroke-width:1.5px
    style convert fill:#ffffff,stroke:#cbd5e1
    style rows fill:#ffffff,stroke:#e2e8f0
```

### 安装LLBot

出门左转[LLBot快速安装](https://luckylillia.com/guide/choice_install)

使用LLBot登录机器人QQ后，在Bot配置栏目下启用OneBot 11，及其HTTP和HTTP POST服务，随意填写它们的端口号并记好

### 配置环境变量、模型、MCP、...

将dist目录下的`config.example.json`改名为`config.json`后填写配置

建议用VSCode等IDE打开配置文件，鼠标移到字段名上可以看到类型提示

### 运行:

`./run.bat`

### LLBot连不上的备用方案（SnowLuma）

出门右转[SnowLuma Windows手动部署](https://snowluma.github.io/guide/deploy/windows.html)

在[控制台](http://127.0.0.1:3080/config)里配置OneBot协议端的HTTP和HTTP POST服务

还是在[控制台](http://127.0.0.1:3080/processes)里给已登录的QQ客户端注入SnowLuma

### SnowLuma连不上的备用方案（NeroNet）

出门右转[NeroNet快速开始](https://github.com/RinkaSK/NeroNet#%E5%BF%AB%E9%80%9F%E5%BC%80%E5%A7%8B)

在[控制台](http://127.0.0.1:5099/config)里配置OneBot协议端的HTTP和HTTP POST服务

还是在[控制台](http://127.0.0.1:5099/processes)里给已登录的QQ客户端注入NeroNet
