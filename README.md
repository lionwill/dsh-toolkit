# dsh-toolkit

> 语言 / Language：**中文（GitHub 默认展示）** ｜ [English](./README.en.md)

DeepSeek Harness（`dsh`）的**个人工具箱合包**：把原先四个独立插件合并成一个包、一个插件行、一份 Client 模块。以后只维护、推送、升级这一个仓库。

![浅色：思考强度滑块（Low / Max 与 provider-default）](./docs/preview-light.png)
![深色：同三种状态](./docs/preview-dark.png)

## 包含的功能

| 功能 | 原来来自 | 界面 / 端点 |
| --- | --- | --- |
| 思考强度大脑滑块 | `dsh-plugin-thinking-brain` | 输入框模型选择器左侧的脑子按钮 + 锚定卡片（`conversation.input.right`） |
| Token 看板 | `dsh-token-board` | 侧边栏账号行上方活动条（`sidebar.footer.action`）、会话行 hover 的 tok/s（`sidebar.session.row.hover`）、会话头部吞吐与历史曲线（`conversation.session.header.actions`）、完整用量面板（`main`，`/token-board/v1`） |
| 用量汇总 | `dsh-usage-summary` | 输入框下方状态栏胶囊（`conversation.composer.dock`）：DeepSeek 官方 token/花费/余额 或 OpenCode Go 套餐三窗口；`/usage-summary/v1` |
| OpenCode Go 同步 | `dsh-cordis-set` | 设置页「OpenCode Go 同步」（`settings.section`）：模型清单 / 额度核对与手动同步；`/cordis-set/v1` |

## 安装

- **从 Git**：Plugins → Add plugin 填 `github:lionwill/dsh-toolkit`
- **本地开发**：`plugin_manager` 的 `install_bundle` 指向本目录（链接安装）；改完文件在 Plugins 里重新启用一行热更新
- **从旧插件迁移**：先在 Plugins 里移除 `dsh-plugin-thinking-brain`、`dsh-token-board`、`dsh-usage-summary`、`dsh-cordis-set` 四个包，再装本包；然后把原来的 `cordis-set` 配置搬到 `toolkit` 行的 `cordisSet` 小节（见下）

## 配置

配置按功能分小节，写在 profile 的 `cordis.patch.yml`（或插件行的 `config`）：

```yaml
- id: toolkit
  name: dsh-toolkit
  config:
    cordisSet:            # 原 dsh-cordis-set 的 config
      mode: auto          # off | dry-run | auto（默认 dry-run）
      probe: new
      manageRoute: false
      catalogRepair: auto
      catalogCheckout: /path/to/deepseek-harness
      catalogExtras: /path/to/opencode-go.extra-models.json
    tokenBoard: {}        # 可选：apiPath / windowMs / idleTtlMs / usageIndexPath ...
    usageSummary: {}      # 可选：apiPath / refreshMs / balanceRefreshMs / deepseekProviders ...
```

不写的小节用各自默认值（`cordisSet.mode` 默认 `dry-run`，不会写配置）。

## 结构

```
lib/
  index.js              # Host 合并入口：按 feature 的 inject 等待服务并 apply
  client.js             # Client 合并产物（由 build-client.mjs 生成）
  build-client.mjs      # 把四个 feature 的 client.js 合并成 lib/client.js
  features/
    cordis-set/         # 原 dsh-cordis-set 的 Host 模块 + client.js
    token-board/        # 原 dsh-token-board 的 Host 模块 + usage.js + client.js
    usage-summary/      # 原 dsh-usage-summary 的 Host 模块 + client.js
    thinking-brain/     # 原 dsh-plugin-thinking-brain 的 client.js（Host 为空）
```

**维护**：要改某个功能，直接改 `lib/features/<name>/client.js`（或 Host 模块），然后 `node lib/build-client.mjs` 重新生成 `lib/client.js`；Host 侧不用构建。`lib/features/*/client.js` 就是原插件的 client 文件，仅在最外层包了一层。

## 兼容性

- DSH `0.2.2-rc.5` 起（`engines.dsh: >=0.2.2-rc.5`，不设上限）；已在 `0.4.0-rc.1` 上验证（React 19 客户端）。
- 零 npm 依赖：Host 只用 Node 内置模块，Client 只用模块表里的 `react` / `react-dom`。
- 四个功能的槽位 / 端点 / CSS 前缀（`tb_`、`tb-`、`us-`、`ogu-`、`dcs-`）/ localStorage 键互不冲突。

## 合并自

- `dsh-plugin-thinking-brain`（本仓库 `docs/preview-*.png` 即其浅/深色预览）
- `dsh-token-board`
- `dsh-usage-summary`
- `dsh-cordis-set`

原仓库保留作历史；新功能与修复合入本仓库。

## 0.4.0 兼容说明

- 合并 Host 在运行中启用时（`Plugins` 里重开这一行 / `plugin_manager` 重载）不会让 `cordis-set` 的定时同步踩到 HMR 事务上下文；开机启动路径不受影响。
- `cordis-set` 的未知模型跳过逻辑同时识别 `model "X" needs an api` 与 `cannot serve model "X"` 两种 pi-ai 报错措辞（0.4.0 起多协议路由使用后者）。

## 限制

- 一个插件行开关：关闭 `toolkit` 会同时关掉四个功能；只想停 OpenCode Go 同步可把 `cordisSet.mode` 设为 `off`。
- 每个功能的 Host 依赖仍按原样等待：缺 `webServer` 等服务的 profile 里对应功能不会启动（其余功能不受影响）。

## 许可

MIT，见 [LICENSE](./LICENSE)。
