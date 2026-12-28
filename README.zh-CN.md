# DSH 思考语言（Thinking Language）

<img src="icon.svg" width="72" align="right" alt="DSH 思考语言插件图标">

[English](README.md) | **简体中文**

一个给 **DeepSeek Harness（DSH）** 用的小插件：在输入框工具行一键切换模型的**内部思考语言**——**自由（默认）**、**简体中文** 或 **English**。选择后从下一次模型调用起生效，并跨会话、跨重启保存。

> **这里的“强制”是什么意思？** DSH 0.3.0-rc.4 没有单独的“思考语言”请求参数，所以本插件是往 system prompt 里加一条指令。它不是服务端硬开关：模型可能不遵守，也可能中途漂回别的语言。它只约束隐藏的思考过程，**不改变最终回答语言**。详见[限制与说明](#限制与说明)。
>
> **v1.1 中文档升级：** 中文模式加入了更硬的思考语言锁，以及英文工具输出后的稀疏锚点（借鉴 cot-lang-bench 的 `sparse_en_150` 思路）。仍然只是提示词级，不是解码级开关或硬保证；详见[中文模式的漂移防护](#中文模式的漂移防护)。

## 功能

- **三档切换**：自由（默认）、中文（简体中文）、English。
- **中文漂移防护（v1.1）**：中文档使用硬负向语言锁；当上一轮工具输出以英文为主时，下一步最多补一条短中文锚点。不重写历史、不增加模型调用。
- **自由 / English 不变**：锚点只注入中文档。
- **随手可点**：输入框左下工具行、记忆按钮之后，多一个地球图标按钮。
- **即时 + 持久**：下一步模型调用就用新设置；新会话、重启 DSH 后仍保留。
- **零外呼**：不联网、不遥测、不增加模型调用。
- **可访问菜单**：↑/↓/Home/End、Enter/Space、Esc/Tab、焦点返回、加载/错误/重试状态和读屏关联标签。
- **中英双语**：界面、菜单、插件元数据、README 都有中文和英文。
- **无需构建**：Host 是纯 ESM，Client 是一个小模块；已在 DSH 0.3.0-rc.4 实测。

## 安装

已在 **DSH 0.3.0-rc.4**（Windows 11 桌面版）实测，其他版本未测。

1. 克隆本仓库（或下载 ZIP 解压）：

   ```bash
   git clone https://github.com/1200073/dsh-thinking-language.git
   ```

2. 在 DSH 打开 **插件** 页面，用 **Add plugin / 添加插件** 选中克隆或解压出的目录。
3. 确认 **Thinking language / 思考语言** 已启用。打开任意会话，输入框左侧工具行、记忆按钮之后应出现地球图标。默认模式是自由。

包名是 `@local/dsh-thinking-language`；这是本地 bundle，不发布到 npm。没有构建步骤。

### 开发用：profile link

如果要从源码目录迭代，可把它链接进 DSH profile，而不是复制：

1. 在 profile 的 `package.json` 的 `dependencies` 加 `"@local/dsh-thinking-language": "link:/absolute/path/to/dsh-thinking-language"`，并在 `dsh.profile.bundles` 加 `@local/dsh-thinking-language`。
2. 让 profile 里 `node_modules/@local/dsh-thinking-language` 指向本仓库。
3. 保证 `@deepseek-ai/schemastery` 可解析（已在 `dependencies`、`peerDependencies` 中声明，DSH 自带）。改完源码后需要重启 DSH 或触发一次 profile 重载；link 目录不会在每次保存时自动生效。

若 DSH 插件安装器在 pnpm 解析已有 Git 依赖时报错，请确认运行 DSH 的进程 PATH 中有 `git`（Windows 可装 Git for Windows 后重启 DSH）。这是本机环境问题，不是本插件特有的。

## 使用

点输入框左下角的地球按钮：

| 模式 | 含义 |
|---|---|
| **自由** | 不加思考语言要求；初始自由会话不会多出该段文字。 |
| **中文** | 要求内部推理使用简体中文；v1.1 起加硬锁和稀疏锚点。 |
| **English** | 要求内部推理使用英文。 |

- 选中后菜单关闭，焦点回到按钮；模式变更在**下一次模型调用**生效，正在运行的回合也会在下一步用上新设置。
- 菜单支持 ↑ / ↓ / Home / End、Enter / Space、Esc 与 Tab。Esc 或 Tab 关闭菜单并回焦；读取失败时焦点会落在“重试”；保存中菜单不关闭，失败就留在菜单顶部显示错误。
- 中文界面显示 `思考 · 自由 / 中文 / English`，英文界面显示 `Thinking · Auto / 中文 / English`。输入框较窄时会隐藏 `思考 ·` / `Thinking ·` 前缀，只留地球、当前模式和箭头。
- **模式是 profile 级全局开关，不是每会话设置。** 多个会话并发运行时，切换模式会影响所有会话的下一步。

## 工作原理

```
输入框点击
   │  GET/POST /api/thinking-language/mode   （同源本地路由）
   ▼
Host 插件  Config.mode（volatile）  ── configEditor ──▶ profile patch 里的 mode
   │
   ├─ systemPrompt 动态段：thinking-language:policy（order 650）
   │      自由 → ""          中文 → 硬中文锁          English → 英文指令
   └─ agent/pre-step 钩子（仅中文档）
          上一步工具输出英文为主？→ 当步末尾补一条短中文锚点
```

- **Host（`index.js`）** 注册动态 `systemPrompt.section` `thinking-language:policy`。自由模式下 `text()` 返回空字符串，所以初始自由请求不会多出这段文本。切换模式时，DSH 会记录一条正常的 system prompt 更新消息；切回自由会记录一次撤回通知。这条静态策略是一次性更新；只有下面的中文锚点钩子是逐步触发。
- **中文锚点**：插件监听 DSH 的 `agent/pre-step` waterfall。只在中文档，用 `agent.session.readEvents()` 读取当前 agent 会话最近的事件，取最近一条 `assistant/message` 之后的 `tool/result` 文本；当英文洗刷检测命中时，向当前这一步的消息批次末尾追加**一条** user 角色的 `<system-reminder>` 消息。不改写历史消息，不重写前缀，也不增加模型调用。详见[中文模式的漂移防护](#中文模式的漂移防护)。
- **Client（`client.js`）** 从插件的 `./client` 导出加载，注册到 `conversation.input.left`，order 46。菜单通过 Portal 挂到 body，选项是 `menuitemradio`。
- **持久化**用插件的 `Config.mode` volatile 字段。菜单调用 Host 路由，Host 通过 `configEditor.edit` 保存。没有改 DSH 核心文件。
- **只约束隐藏推理**；中英文指令里都明确写了不要改变最终回答的语言。

## 中文模式的漂移防护

v1.1.0 只给中文档加了两层，借鉴 [cot-lang-bench](https://github.com/higekibaka/cot-lang-bench)（MIT）的 `sparse_en_150` 设计。本插件为独立实现，不打包它的基准代码。

1. **硬负向语言锁。** 中文 system prompt 明确写“严禁使用英文思维链”，点出常见滑落点（列提纲、推公式、拆代码路径、查日志、复核），要求一旦冒出英文推理句立即切回中文；同时放行代码、命令名、标识符、路径、URL、报错原文、协议名与数学符号。该规则写明适用于每一轮、每一步和每次工具调用之后。
2. **稀疏步级锚点。** 上一轮工具输出以英文为主时，下一步在当前消息批次末尾收到**最多一条**短中文提醒。它不编辑历史消息，不会因改写旧前缀而破坏前缀缓存。

锚点只在以下条件全部满足时触发：

- 当前模式是中文；
- 当前 agent 会话里，最近一条 `assistant/message` 之后至少有 1 条 `tool/result`；
- 这些工具输出合计的拉丁字母数 ≥ **150**，且 `拉丁字母 /（拉丁字母 + 汉字）` ≥ **0.60**（`sparse_en_150` 的双信号判据）；
- 当前这一步的消息批次里还没有锚点标记。

触发后，消息会以 `source.kind = "thinking-language"`、`source.form = "notice"` 记录，内容是包在 `<system-reminder>` 中的中文提醒。会话读取失败时，这一步保持原样继续。自由档和 English 档不会触发锚点。触发锚点的步骤会多出这条输入消息；不会多出模型调用。

基准报告里，20 步 agent 实验中静态中文提示会在大量英文工具输出后失去保持率，而这种稀疏步级锚点把保持率拉高了（作者报告的 DeepSeek 数值 73.7–74.9%，MiniMax 96.2%）。那是**他们的**基准结果，不是对本插件的独立测量。我们自己在 DSH 0.3.0-rc.4 上的冒烟测试确认了：新策略成功加载，英文工具结果之后锚点确实注入了；同时也看到紧随其后的那一步思考仍可能大部分是英文。请把它当漂移缓解，不是硬开关。

## 限制与说明

- **只是提示词级约束，不是硬保证。** v1.0 的一次手工四任务样本里，两份“中文档”都收到了中文指令，但思考文本的汉字字符占比分别为 75.1% 和 15.1%（后者跑了几步后基本漂回英文）。v1.1 的硬锁和锚点也仍然只是提醒：本次冒烟测试里锚点确实注入了，但紧接着的那一步思考仍以英文为主。请把它当成带漂移缓解的强偏好，不是 100% 生效的开关。
- **锚点触发会增加 token。** 每条锚点是下一次请求里多出的一条 `<system-reminder>` 消息（消息正文约 100 token，未计提示缓存影响）；未触发的步骤不加。它对总 token、耗时、准确率的影响没有在这里独立测量。
- **触发判据是字符统计启发式。** 它会有意统计最近一步全部工具输出中的拉丁字母：代码、日志、JSON、英文网页可能触发；主要是中文但夹带英文标识符的结果可能不触发。阈值常量在 `index.js` 中（`SPARSE_ANCHOR_MIN_LATIN = 150`、`SPARSE_ANCHOR_MIN_RATIO = 0.6`）。
- **没有证明省 token 或更快。** 2026-12-23 的四个近似缠论分析任务（中文 ×2、English ×1、自由 ×1），日志总 tokens 分别为 0.894M、1.461M、2.233M、2.533M，排序与步数 16、22、31、33 完全一致；唯一 English 落在两个中文样本之间。每步都会重发前文（总 tokens 的 87–92% 是 `cacheRead`），且各任务的工具调用/写文件数差别很大。本插件**不宣称**“中文省 token”或“英文更快”。
- **不是每会话独立**（见上）。
- **本版没有像素级截图/明暗实拍。** 界面通过 Windows UI Automation、无障碍树和会话日志验证；开发时用的截图接口抓不到该窗口，所以主题是核对 DSH 设计 token 而非看截图。手工验证环境为 Windows 11 + DSH 0.3.0-rc.4；其他平台/主题未验证。
- 单元测试覆盖工具结果提取、`sparse_en_150` 阈值、聚合、仅中文档触发、防重复和读取失败。仓库不含 DSH 进程内集成自动化测试；实机验证靠手工。

## 隐私与安全

- 不收集数据、不含埋点、不发起外部 HTTP、不需要凭据、不增加模型调用。
- 中文档下，Host 会读取当前 agent 的本地会话事件（`readEvents`）来判断是否要加锚点。这些数据不离开本机，只会以上述输入消息的形式进入模型请求。
- 只通过 DSH 的配置服务读写本插件自己的 `mode`；同源 Host 路由只服务于输入框控件。
- 卸载插件后 prompt 段和控件都会移除。如果曾保存过非自由模式，profile patch 里可能还留着本插件的 `mode` 覆盖；如介意可一并删掉。

## 仓库结构

```
index.js                Host：动态 system prompt 段 + 稀疏锚点钩子 + 模式路由
client.js               Client：输入框菜单
cordis.patch.yml        bundle patch：插入插件，默认 mode=free
locale/{en,zh}.json     插件管理器里显示的标题与描述
icon.svg                原创插件图标
package.json            DSH bundle / client 元数据
README.md               英文说明
README.zh-CN.md         中文说明（本文件）
CHANGELOG.md            更新记录
test/anchor.test.mjs    中文锚点检测与逐步处理器的单元测试
LICENSE                 MIT
```

## 致谢

- 中文档英文工具输出锚点的思路和 `sparse_en_150` 名称来自 [higekibaka/cot-lang-bench](https://github.com/higekibaka/cot-lang-bench)（MIT）。本插件使用自己的实现和精简的规则集；完整研究与限制见该仓库。

## 许可证

[MIT](LICENSE)。问题和 PR 欢迎提到 <https://github.com/1200073/dsh-thinking-language/issues>。
