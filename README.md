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
| DNS 自检 | `https://raw.githubusercontent.com/YRSS-coder/surge-scripts/main/modules/dns-leak-check.sgmodule` |
| 订阅流量 | `https://raw.githubusercontent.com/YRSS-coder/surge-scripts/main/modules/sub-traffic.sgmodule` |
| IP 纯净度批检 | `https://raw.githubusercontent.com/YRSS-coder/surge-scripts/main/modules/ip-group-purity.sgmodule` |

### 第三方模块（audited pinned copies）

| Module | Install URL |
|---|---|
| Spotify Premium | `https://raw.githubusercontent.com/YRSS-coder/surge-scripts/main/modules/spotify-premium.sgmodule` |
| Network Info Panel-CN | `https://raw.githubusercontent.com/YRSS-coder/surge-scripts/main/modules/network-info.sgmodule` |
| 流媒体与 AI 解锁 | `https://raw.githubusercontent.com/YRSS-coder/surge-scripts/main/modules/media-ai-unlock.sgmodule` |
| IP 质检 | `https://raw.githubusercontent.com/YRSS-coder/surge-scripts/main/modules/ipcheck.sgmodule` |
| Google全服务重定向 | `https://raw.githubusercontent.com/YRSS-coder/surge-scripts/main/modules/google-redirect.sgmodule` |

Note: IP 质检 parameter `Proxy` defaults to `DIRECT`; set it to your
proxy group (e.g. `Proxy`) if you want checks routed through it.

## 通用配置 surge-YR

`templates/surge-YR.conf` 是脱敏通用版 Surge 配置（美区/日区/OT区 smart 装桶、AI区、Google Agent、广告拦截规则集），不含任何订阅、密钥与个人信息。

使用步骤：

1. 下载 `templates/surge-YR.conf`，在 Surge 里导入为新配置并选中启用。
2. 把你的机场订阅先在 Surge 里生成托管配置，然后编辑本配置 `[Proxy]` 段，取消注释并填入：`#!include <你的托管配置名>.conf`。
3. 策略组按节点名关键词自动装桶（美国/日本/新加坡等中英文关键词）。导入后检查美区/日区/OT区是否有节点；某组为空说明你的机场节点命名不含对应关键词，改该组 `policy-regex-filter` 加上你的命名关键词即可。机场没有某地区节点时，该组为空属正常，不要选它走流量。
4. Google Agent 默认在日区/美区/OT区之间手动选；想固定出口 IP，可把成员换成你订阅里具体的日本节点名（手动 select，不自动切换）。
5. MITM 段只留了 hostname 白名单、没有 CA：需要 MITM 的模块时，在 Surge 里自己生成 CA 并安装信任。
6. http-api/MCP 默认关闭（注释状态）。需要远程管理时取消 `[General]` 里两行注释、换成你自己的密钥，并按配置内注释在 `[Rule]` 头部加来源 IP 限制。
7. 换机场时：新订阅生成托管配置后，改 `[Proxy]` 的 include 行指向新配置即可，规则与策略组不用动；节点命名不同的话同步调整装桶关键词。

注意：Surge 直连订阅只能识别部分协议（如机场的 VLESS 节点可能不显示），这是 Surge 订阅格式限制，不是配置问题；需要全节点时用 Sub-Store 等工具转换后以 policy-path 引用。

## Layout

- `modules/` — .sgmodule files, script paths point at this repo
- `templates/surge-YR.conf` — sanitized universal Surge profile
- `rules/custom-reject.list` — personal ad-blocking supplements
- `rules/china-surge.list` — China 国内域名直连集（blackmatrix7 China 托管版，约 3700 条，审计后同步）

国内域名直连集用法（放在 FINAL 前）：

`RULE-SET,https://raw.githubusercontent.com/YRSS-coder/surge-scripts/main/rules/china-surge.list,DIRECT,extended-matching,no-resolve`

避免国内 App 域名落兜底走代理。
- `rules/adblock-surge.list` — 广告拦截集（合并 AWAvenue，去重去冗余约 3090 条）
- `scripts/` — pinned script copies (paths are stable; do not rename,
  installed modules reference them)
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

All third-party scripts belong to their original authors; this repo
only mirrors audited snapshots.
