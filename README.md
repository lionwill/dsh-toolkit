# dsh-toolkit

> 语言 / Language：**中文（GitHub 默认展示）** ｜ [English](./README.en.md)

DeepSeek Harness（`dsh`）的**个人工具箱 bundle**：一个仓库、一次安装、一次升级，内含**四个可以分别启用的组件**——思考强度大脑滑块、Token 看板、用量汇总、OpenCode Go 模型同步。

![浅色：思考强度滑块（Low / Max 与 provider-default）](./docs/preview-light.png)
![深色：同三种状态](./docs/preview-dark.png)

## 包含的组件

安装后在 **Plugins → DSH 工具箱 → 包含的组件** 里会看到四行，每行都有自己的开关、标题、描述和图标；关掉其中一行只停用它自己的 Host 与 Client 半边，另外三个照常工作。

| 组件（行 id） | 子包 | 界面 / 端点 |
| --- | --- | --- |
| 思考强度大脑滑块（`thinking-brain`） | `dsh-plugin-thinking-brain` | 输入框模型选择器左侧的脑子按钮 + 锚定卡片（`conversation.input.right`） |
| Token 看板（`token-board`） | `dsh-token-board` | 侧边栏账号行上方活动条（`sidebar.footer.action`）、会话行 hover 的 tok/s（`sidebar.session.row.hover`）、会话头部吞吐与历史曲线（`conversation.session.header.actions`）、完整用量面板（`main`，`/token-board/v1`） |
| 用量汇总（`usage-summary`） | `dsh-usage-summary` | 输入框下方状态栏胶囊（`conversation.composer.dock`）：DeepSeek 官方 token/花费/余额 或 OpenCode Go 套餐三窗口；`/usage-summary/v1` |
| OpenCode Go 同步（`cordis-set`） | `dsh-cordis-set` | 设置页「OpenCode Go 同步」（`settings.section`）：模型清单 / 额度核对与手动同步；`/cordis-set/v1` |

> 为什么不是「一个包里的四个子路径插件」：DSH 的 Client 半边按 package 加载（一个包只有一个 `dsh.client` / Client 模块），且子路径插件读不到 locale / 图标元数据。所以拆成四个独立子包，bundle 根包只负责把四行插进配置树。

## 安装

**本地目录（本机开发）**

```bash
# 1) 在仓库根安装一次，生成 node_modules/ 里的子包链接（必须，否则四行解析不到子包）
pnpm install
# 2) 在 DSH 的 Plugins → Add plugin 填本目录，或用 plugin_manager 的 install_bundle 指向本目录
```

DSH 用 `pnpm add <目录>` 安装，记录为 `link:`；bundle 目录直接热更新，改完文件在 Plugins 里重新开关对应组件即可。因此仓库里的 `node_modules/` 必须已由 `pnpm install` 生成（它被 `.gitignore` 忽略，不会进 git，但需要本机存在）。

**tarball（分发给别的机器）**

```bash
pnpm pack                      # 生成 dsh-toolkit-1.0.0.tgz，内含 packages/ 与已打包的 node_modules/<子包>
```

在目标机器的 Plugins → Add plugin 填该 `.tgz` 的路径即可（`bundledDependencies` 会随包带上四个子包，无需联网、无需再跑 install）。

**从 Git/GitHub**：当前布局**不能**用 `github:lionwill/dsh-toolkit` 直接安装——pnpm 安装 git 依赖时不会带上 `node_modules`，即使声明了 `bundledDependencies`，四行也会解析不到子包。可选做法：

1. 把仓库 clone 到本机，`pnpm install` 后用 `link:` 安装（推荐）；
2. 用 `pnpm pack` 生成的 tarball 安装；
3. 把四个子包发布到 npm，根包 `dependencies` 改成版本号（此时 `github:` 直装可用）。

**从旧插件迁移**：先在 Plugins 里移除旧包 `dsh-plugin-thinking-brain`、`dsh-token-board`、`dsh-usage-summary`、`dsh-cordis-set`，再装本 bundle。四个组件的行 id 与旧插件**同名**（`thinking-brain` / `token-board` / `usage-summary` / `cordis-set`），旧的覆盖配置可以原样保留。

## 配置

配置直接按**行 id** 覆盖，不再有 `cordisSet` / `tokenBoard` / `usageSummary` 小节。写在 profile 的 `cordis.patch.yml`（或插件行的 `config`）：

```yaml
- id: cordis-set
  name: dsh-cordis-set
  config:
    mode: auto            # off | dry-run | auto（bundle 默认 dry-run）
    probe: new
    manageRoute: false
    catalogRepair: auto
    catalogCheckout: /path/to/deepseek-harness
    catalogExtras: /path/to/opencode-go.extra-models.json

- id: token-board
  name: dsh-token-board
  config: {}              # 可选：apiPath / windowMs / idleTtlMs / usageIndexPath ...

- id: usage-summary
  name: dsh-usage-summary
  config: {}              # 可选：apiPath / refreshMs / balanceRefreshMs / deepseekProviders ...
```

不写覆盖时各组件用各自默认值（`cordis-set.mode` 默认 `dry-run`，不会写配置）。单独停用某个组件请在 Plugins 里关它的开关，或写 `- id: usage-summary` + `disabled: true`。

## 结构

```
package.json            # bundle 根包：dsh.bundle.patch + dependencies/bundledDependencies（四个 file: 子包）
cordis.patch.yml        # 插入四行：thinking-brain / token-board / usage-summary / cordis-set
packages/
  thinking-brain/       # dsh-plugin-thinking-brain：lib/index.js（空 Host）+ lib/client.js + locale + icon
  token-board/          # dsh-token-board：lib/index.js + lib/usage.js + lib/client.js + locale + icon
  usage-summary/        # dsh-usage-summary：lib/index.js + lib/client.js + locale + icon
  cordis-set/           # dsh-cordis-set：lib/*.js（Host）+ lib/client.js + locale + icon
```

**维护**：每个子包都是完整独立的插件包，改哪个就改 `packages/<name>/lib/*`，无需构建步骤；只改了 Client 文件时在 Plugins 里重新开关对应组件即可热加载。依赖用 `file:` 指向子包目录，版本在子包 `package.json` 里各自维护（当前统一 1.0.0）。

## 兼容性

- DSH `0.2.2-rc.5` 起（`engines.dsh: >=0.2.2-rc.5`，不设上限）；已在 `0.4.0-rc.1` 上验证（React 19 客户端）。
- 零第三方 npm 依赖：Host 只用 Node 内置模块，Client 只用模块表里的 `react` / `react-dom`。
- 四个组件的槽位 / 端点 / CSS 前缀（`tb_`、`tb-`、`us-`、`ogu-`、`dcs-`）/ localStorage 键互不冲突。

## 0.4.0 兼容说明

- `cordis-set` 在运行中启用时（Plugins 里开关 / `plugin_manager` 重载），自动同步的定时器不再继承 HMR 事务的 AsyncLocalStorage 标记，`settings.update()` 不会报 `HMR transactions cannot be nested`；修复在 `packages/cordis-set/lib/index.js` 的 `apply` 里，开机启动路径不受影响。
- `cordis-set` 的未知模型跳过逻辑同时识别 `model "X" needs an api` 与 `cannot serve model "X"` 两种 pi-ai 报错措辞（0.4.0 起多协议路由使用后者）。

## 限制

- GitHub 直装不受支持（见上）；本地 `link:` 安装要求仓库里已跑过 `pnpm install`。
- 每个组件仍按自己的 `inject` 等待 Host 服务：缺 `webServer` 等服务的 profile 里对应组件不会启动（其余组件不受影响）。
- 本地目录安装时如果删掉了仓库的 `node_modules/`，四行会解析失败，重新 `pnpm install` 即可。

## 许可

MIT，见 [LICENSE](./LICENSE)。
