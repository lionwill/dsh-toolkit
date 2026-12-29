# dsh-toolkit

> Language: [中文](./README.md) ｜ **English**

A **personal toolkit bundle** for DeepSeek Harness (`dsh`): one repository, one install, one upgrade, containing **four independently toggleable components** — the thinking-effort brain slider, the token board, the usage summary, and the OpenCode Go sync.

![Light: the thinking-effort slider (Low / Max and a provider-default model)](./docs/preview-light.png)
![Dark: the same three states](./docs/preview-dark.png)

## Components

After installation, **Plugins → DSH toolkit → Included components** lists four rows, each with its own switch, title, description and icon. Turning one row off stops only that component's Host and Client halves; the other three keep working.

| Component (row id) | Sub-package | Surface / endpoint |
| --- | --- | --- |
| Thinking-effort brain slider (`thinking-brain`) | `dsh-plugin-thinking-brain` | Brain button left of the composer model selector + anchored card (`conversation.input.right`) |
| Token board (`token-board`) | `dsh-token-board` | Activity bars above the account row (`sidebar.footer.action`), per-session tok/s in the session hover card (`sidebar.session.row.hover`), session-header throughput and history chart (`conversation.session.header.actions`), full usage panel (`main`, `/token-board/v1`) |
| Usage summary (`usage-summary`) | `dsh-usage-summary` | Status-bar capsule under the composer (`conversation.composer.dock`): DeepSeek official tokens/cost/balance or the OpenCode Go plan windows; `/usage-summary/v1` |
| OpenCode Go sync (`cordis-set`) | `dsh-cordis-set` | Settings page "OpenCode Go 同步" (`settings.section`): model-list / limit reconciliation and manual sync; `/cordis-set/v1` |

> Why not four subpath plugins in one package: DSH loads the Client half per package (one package, one `dsh.client` / Client module), and subpath rows cannot read locale / icon metadata. Hence four independent sub-packages; the bundle root only inserts the four rows into the config tree.

## Install

**Local directory (development)**

```bash
# 1) Install once at the repo root; this creates the sub-package links under node_modules/ (required, or the four rows cannot resolve their packages)
pnpm install
# 2) In DSH: Plugins → Add plugin with this directory, or point plugin_manager install_bundle at it
```

DSH installs a directory with `pnpm add <dir>`, recorded as `link:`; the checkout is then live, and toggling the component in Plugins reloads edits. The repo's `node_modules/` therefore has to exist from `pnpm install` (it is git-ignored, but must be present locally).

**Tarball (move to another machine)**

```bash
pnpm pack                      # produces dsh-toolkit-1.0.0.tgz containing packages/ and the bundled node_modules/<sub-package>
```

In Plugins → Add plugin on the target machine, give the path of that `.tgz`; `bundledDependencies` ships the four sub-packages, so no network and no further install are needed.

**From Git/GitHub:** this layout **cannot** be installed with `github:lionwill/dsh-toolkit` — pnpm does not include `node_modules` in a git dependency even when `bundledDependencies` is declared, so the four rows fail to resolve their packages. Options:

1. Clone the repo locally, run `pnpm install`, install with `link:` (recommended);
2. Install the tarball produced by `pnpm pack`;
3. Publish the four sub-packages to npm and change the root `dependencies` to versions (then `github:` install works).

**Migrating from the old plugins:** remove `dsh-plugin-thinking-brain`, `dsh-token-board`, `dsh-usage-summary`, and `dsh-cordis-set` in Plugins first, then install this bundle. The four row ids are the **same** as the old plugin ids (`thinking-brain` / `token-board` / `usage-summary` / `cordis-set`), so existing override config keeps working.

## Configuration

Configuration is overridden per **row id**; there are no `cordisSet` / `tokenBoard` / `usageSummary` sections anymore. Put it in the profile's `cordis.patch.yml` (or a row's `config`):

```yaml
- id: cordis-set
  name: dsh-cordis-set
  config:
    mode: auto            # off | dry-run | auto (bundle default: dry-run)
    probe: new
    manageRoute: false
    catalogRepair: auto
    catalogCheckout: /path/to/deepseek-harness
    catalogExtras: /path/to/opencode-go.extra-models.json

- id: token-board
  name: dsh-token-board
  config: {}              # optional: apiPath / windowMs / idleTtlMs / usageIndexPath ...

- id: usage-summary
  name: dsh-usage-summary
  config: {}              # optional: apiPath / refreshMs / balanceRefreshMs / deepseekProviders ...
```

Omitted overrides fall back to each component's defaults (`cordis-set.mode` defaults to `dry-run`, which never writes configuration). Disable a single component with its switch in Plugins, or with `- id: usage-summary` + `disabled: true`.

## Layout

```
package.json            # bundle root: dsh.bundle.patch + dependencies/bundledDependencies (four file: sub-packages)
cordis.patch.yml        # inserts four rows: thinking-brain / token-board / usage-summary / cordis-set
packages/
  thinking-brain/       # dsh-plugin-thinking-brain: lib/index.js (inert Host) + lib/client.js + locale + icon
  token-board/          # dsh-token-board: lib/index.js + lib/usage.js + lib/client.js + locale + icon
  usage-summary/        # dsh-usage-summary: lib/index.js + lib/client.js + locale + icon
  cordis-set/           # dsh-cordis-set: lib/*.js (Host) + lib/client.js + locale + icon
```

**Maintenance:** each sub-package is a complete standalone plugin package. Edit `packages/<name>/lib/*` directly; there is no build step. When only a Client file changed, toggle that component in Plugins to hot-reload it. Dependencies use `file:` paths to the sub-package directories; versions live in each sub-package's `package.json` (currently all 1.0.0).

## Compatibility

- DSH `0.2.2-rc.5` and later (`engines.dsh: >=0.2.2-rc.5`, no upper cap); verified on `0.4.0-rc.1` (React 19 client runtime).
- No third-party npm dependencies: the Host uses Node built-ins only; the Client only uses `react` / `react-dom` from the shared module table.
- The four components have disjoint slots, endpoints, CSS prefixes (`tb_`, `tb-`, `us-`, `ogu-`, `dcs-`) and localStorage keys.

## DSH 0.4.0 notes

- Enabling `cordis-set` at runtime (toggling in Plugins / reloading via `plugin_manager`) no longer leaves its auto-sync timer inside an HMR transaction's AsyncLocalStorage context, so `settings.update()` does not fail with `HMR transactions cannot be nested`; the fix lives in `apply` in `packages/cordis-set/lib/index.js`, and the boot path is unchanged.
- The `cordis-set` unknown-model skip logic recognises both pi-ai error wordings: `model "X" needs an api` and `cannot serve model "X"` (used by mixed-protocol routes since 0.4.0).

## Limitations

- Direct GitHub install is unsupported (see above); a local `link:` install requires `pnpm install` to have been run in the repo.
- Each component still waits for its own Host services via `inject`: a profile without `webServer` (etc.) skips that component while the others keep working.
- If `node_modules/` is removed from the linked checkout, the four rows fail to resolve; run `pnpm install` again.

## License

MIT — see [LICENSE](./LICENSE).
