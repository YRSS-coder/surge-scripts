# surge-scripts

Pinned, audited copies of Surge module scripts for personal use.
Upstream updates are reviewed (diff audit) before being synced here —
nothing auto-updates into this repo.

## Modules

Install in Surge via Modules → + → paste the raw URL.
Delete any existing module with the same name first.

### 自建模块（self-written）

| Module | Install URL |
|---|---|
| Nicegram Premium | `https://raw.githubusercontent.com/YRSS-coder/surge-scripts/main/modules/nicegram-premium.sgmodule` |
| Tailscale 重连 | `https://raw.githubusercontent.com/YRSS-coder/surge-scripts/main/modules/tailscale-retry.sgmodule` |

### 第三方模块（audited pinned copies）

| Module | Install URL |
|---|---|
| Spotify Premium | `https://raw.githubusercontent.com/YRSS-coder/surge-scripts/main/modules/spotify-premium.sgmodule` |
| Network Info Panel-CN | `https://raw.githubusercontent.com/YRSS-coder/surge-scripts/main/modules/network-info.sgmodule` |
| 流媒体与 AI 解锁 | `https://raw.githubusercontent.com/YRSS-coder/surge-scripts/main/modules/media-ai-unlock.sgmodule` |
| IP 质检 | `https://raw.githubusercontent.com/YRSS-coder/surge-scripts/main/modules/ipcheck.sgmodule` |
| Google全服务重定向 | `https://raw.githubusercontent.com/YRSS-coder/surge-scripts/main/modules/google-redirect.sgmodule` |
| B站 Sparkle | `https://raw.githubusercontent.com/YRSS-coder/surge-scripts/main/modules/bilibili-sparkle.sgmodule` |
| YouTube 增强 | `https://raw.githubusercontent.com/YRSS-coder/surge-scripts/main/modules/youtube-enhance.sgmodule` |
| 网页弹窗拦截 | `https://raw.githubusercontent.com/YRSS-coder/surge-scripts/main/modules/web-popups.sgmodule` |
| 京东去广告 | `https://raw.githubusercontent.com/YRSS-coder/surge-scripts/main/modules/jd.sgmodule` |
| 高德精简（仅托管） | `https://raw.githubusercontent.com/YRSS-coder/surge-scripts/main/modules/gaode.sgmodule` |
| 菜鸟/高德去开屏（已卸载，留档） | `modules/cainiao.sgmodule` / `modules/gaode-splash.sgmodule` |
| Siri 大模型（千问换 Gemini 等） | `https://raw.githubusercontent.com/YRSS-coder/surge-scripts/main/modules/siri-llm.sgmodule` |

Note: IP 质检 parameter `Proxy` defaults to `DIRECT`; set it to your
proxy group (e.g. `Proxy`) if you want checks routed through it.

## Layout

- `modules/` — .sgmodule files, script paths point at this repo
- `rules/custom-reject.list` — personal ad-blocking supplements
- `scripts/` — pinned script copies (paths are stable; do not rename,
  installed modules reference them)
- `template/MCP-template.conf` — sanitized profile template (no subscription, CA, or keys); see [template/README.md](template/README.md) for import steps
- `manifest.json` — source URL + sha256 for every pinned file

## Sources

| File | Upstream |
|---|---|
| scripts/spotify-*.js | [mickeu/surge](https://github.com/mickeu/surge) |
| scripts/net-info-panel.js | [getsomecat/GetSomeCats](https://github.com/getsomecat/GetSomeCats) |
| scripts/media-ai-unlock.js | [vfelix7/rule_module_script](https://github.com/vfelix7/rule_module_script) |
| scripts/ipcheck.js, scripts/IPCheck.list | [Likhixang/Egerny](https://github.com/Likhixang/Egerny) |
| scripts/nicegram-unlock.js | self-written |
| scripts/tailscale-retry.js | self-written |
| scripts/bilibili*.js, scripts/webpage.bilibili.js, scripts/bili-suit-diy.js | kokoryh/Sparkle + kokoryh/Script |
| scripts/youtube-*.js | gholts/surge |
| scripts/web-popups-inject.js | justyura/surge-modules |
| scripts/jingdong.js, scripts/cainiao*.js | fmz200/wool_scripts |
| scripts/gaode-ad.js | yisaings/surge |
| scripts/SiriLLM.*.js | githubdulong/Script (BabyBackup/siri-llm, now SirilLM/siri-llm) |

All third-party scripts belong to their original authors; this repo
only mirrors audited snapshots.
