# Changelog

本文件记录 `dsh-toolkit` 的版本变化。格式参考 Keep a Changelog，版本号遵循 SemVer。

## [1.0.0] - 2026-12-29

首个合包版本：把四个独立插件合并为一个 bundle、一个插件行、一份 Client 模块，之后只维护/推送/升级这一个仓库。

### Merged

- `dsh-plugin-thinking-brain` 0.1.2 → 工具箱的思考强度大脑滑块（`conversation.input.right`）。
- `dsh-token-board` 0.1.0 → 工具箱的 Token 看板（`sidebar.footer.action`、`sidebar.session.row.hover`、`conversation.session.header.actions`、`main` 面板、`/token-board/v1`）。
- `dsh-usage-summary` 0.7.0 → 工具箱的用量汇总胶囊与历史索引（`conversation.composer.dock`、`/usage-summary/v1`）。
- `dsh-cordis-set` 0.2.1 → 工具箱的 OpenCode Go 模型/额度同步与设置页（`settings.section`、`/cordis-set/v1`）。

### Changed

- 一个包一个行：bundle 名 `dsh-toolkit`，行 id `toolkit`，插件标题「DSH 工具箱 / DSH toolkit」。
- 配置改为按小节覆盖：`cordisSet`（原 `dsh-cordis-set` 的 config）、`tokenBoard`、`usageSummary`；未写小节时各功能用原默认值。
- Host 半边 `lib/index.js` 按 feature 目录 import 并各自 `ctx.inject` 等待服务；Client 半边由 `lib/build-client.mjs` 把四份 `lib/features/*/client.js` 合并成 `lib/client.js`。
- 四个功能的实现代码保持原样（原文件即 `lib/features/<name>/`）；样式前缀、localStorage 键、HTTP 路径、槽位均未改动，原有数据（看板主题、用量阈值、同步缓存）继续沿用。

### Fixed（合并过程中发现的两个 0.4.0 兼容点）

- **HMR 事务嵌套**：`cordis-set` 的自动同步在运行中启用插件时，`setTimeout` 从 HMR 事务里创建并继承了 AsyncLocalStorage 标记，随后 `settings.update()` 走 `hmr.runExclusive` 报 `HMR transactions cannot be nested`。现在合并 Host 在调用每个 feature 的 `apply` 前通过 `hmr.executing.exit(...)` 退出该上下文（取不到 HMR 内部字段时退回直接调用），定时任务不再继承事务标记。
- **未知模型报错措辞**：DSH 0.4.0 的 pi-ai 对目录里没有的模型新增了 `cannot serve model "X"` 的报错（多协议路由），`missingCatalogIds()` 原先只认 `model "X" needs an api`，导致「跳过未知模型、保留其余」的逻辑失效、auto 模式整体写入失败。现在两种措辞都解析，未知模型照旧被跳过并在报告里列出。

### Verified

- Host 冒烟：三个 HTTP 前缀路由（`/token-board/v1`、`/usage-summary/v1`、`/cordis-set/v1`）全部挂载，无 feature 应用失败。
- Client 回归（React 19.3.1 + jsdom）：63 项检查全部通过，含四个功能的槽位注册与思考强度滑块的完整交互。
- 在 DSH `0.4.0-rc.1` 上安装并启用后，各槽位占用者均为 active；`/cordis-set/v1` 自动同步在 `mode: auto` 下成功写入（28 个模型，实网 42 个中排除 11 个、跳过目录未收录的 3 个：`subq-savant-1.4`、`subq-savant-1.5`、`kimi-k3.2-flash`）。
