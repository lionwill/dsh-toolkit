# Changelog

本文件记录 `dsh-toolkit` 的版本变化。格式参考 Keep a Changelog，版本号遵循 SemVer。

## [1.0.0] - 2026-12-29

首个版本：把四个独立插件收进一个 bundle 仓库，同时保留四个可分别启用的组件。

### Added

- `packages/thinking-brain`（`dsh-plugin-thinking-brain` 1.0.0）：思考强度大脑滑块（`conversation.input.right`）。
- `packages/token-board`（`dsh-token-board` 1.0.0）：Token 看板（`sidebar.footer.action`、`sidebar.session.row.hover`、`conversation.session.header.actions`、`main` 面板、`/token-board/v1`）。
- `packages/usage-summary`（`dsh-usage-summary` 1.0.0）：用量汇总胶囊与历史索引（`conversation.composer.dock`、`/usage-summary/v1`）。
- `packages/cordis-set`（`dsh-cordis-set` 1.0.0）：OpenCode Go 模型/额度同步与设置页（`settings.section`、`/cordis-set/v1`）。
- 根包 `dsh-toolkit` 1.0.0：bundle 根，`cordis.patch.yml` 插入四行（`thinking-brain`、`token-board`、`usage-summary`、`cordis-set`）；`dependencies` 用 `file:./packages/<name>`，`bundledDependencies` 让 `pnpm pack` 的 tarball 自带四个子包。
- 每个子包带自己的 `dsh.client`、`locale/{zh,en}.json` 和 `icon.svg`，在 Plugins 详情页「包含的组件」里各占一行、各自有独立开关与标题/图标。

### Changed

- 与旧四个独立插件相比：行 id 保持 `thinking-brain` / `token-board` / `usage-summary` / `cordis-set` 不变，原 profile 覆盖配置可直接沿用；标题/描述/图标/槽位/HTTP 路径/CSS 前缀/localStorage 键均未改动，原有数据继续沿用。
- 一个 bundle 根包 + 四个独立子包（而非一个包内四个子路径插件）：DSH 的 Client 半边按 package 加载，子路径行无法各自拥有 Client 模块与 locale/图标元数据。
- 安装：本地目录用 `link:`（需在仓库根先跑 `pnpm install` 生成子包链接）；跨机器用 `pnpm pack` 的 tarball；`github:` 直装暂不支持（pnpm 对 git 依赖不携带 `node_modules`）。

### Fixed（0.4.0 兼容点）

- **HMR 事务嵌套**：`cordis-set` 在运行中启用时（Plugins 开关 / `plugin_manager` 重载），自动同步的定时器原先从 HMR 事务里创建并继承 AsyncLocalStorage 标记，随后 `settings.update()` 走 `hmr.runExclusive` 报 `HMR transactions cannot be nested`。现在 `packages/cordis-set/lib/index.js` 的 `apply` 在创建定时器前用 `hmr.executing.exit(...)` 退出该上下文（取不到 HMR 内部字段时退回直接调用）；开机启动路径不受影响。
- **未知模型报错措辞**：DSH 0.4.0 的 pi-ai 对目录里没有的模型新增 `cannot serve model "X"` 报错（多协议路由），`missingCatalogIds()` 原先只认 `model "X" needs an api`，导致「跳过未知模型、保留其余」失效、auto 模式整体写入失败。现在两种措辞都解析，未知模型照旧跳过并在报告里列出。

### Verified

- 在 DSH `0.4.0-rc.1` 上安装并启用：bundle「包含的组件」显示四行（`thinking-brain`、`token-board`、`usage-summary`、`cordis-set`）；四个组件的 7 个槽位占用者均为 active；三个 HTTP 前缀路由返回 401（已挂载、需登录态）。
- 单独停用 `usage-summary` / `thinking-brain` 只移除它们自己的界面，重新启用后恢复；其余组件不受影响。
- `cordis-set` 在运行中重新启用后自动同步仍能写配置：`mode: auto` 成功写入（28 个模型，实网 42 个中排除 11 个、跳过目录未收录的 3 个：`subq-savant-1.4`、`subq-savant-1.5`、`kimi-k3.2-flash`）。
- 子包元数据：从 bundle 解析时四个子包的标题（zh/en）与图标全部可读；清理 profile 里旧插件的残留链接后，从 profile 基址解析也回落到 bundle 内的子包。
- Client 回归（React 19.3.1 + jsdom）：`thinking-brain` 回归 56/56 通过（含思考强度滑块完整交互）；四个子包独立加载和槽位注册冒烟 23/23 通过。
- 分发的 tarball（`pnpm pack`，83 个条目）内含 `node_modules/<四个子包>`，解包后四个子包均可解析。
