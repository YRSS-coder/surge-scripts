# Surge 配置模板导入说明

这是一份脱敏模板：不含订阅、节点、MITM CA 和任何密钥。
规则、策略组结构和 General 设置可以直接用，剩下的填你自己的。

## 导入

Surge → 配置 → 导入 → 从 URL 导入，粘贴：

```
https://raw.githubusercontent.com/YRSS-coder/surge-scripts/main/template/MCP-template.conf
```

也可以在浏览器下载这个文件后用 Surge 打开。

## 导入后必做

1. **填订阅**：编辑配置的 `[Proxy]` 段，按注释提示加你自己的订阅
   `#!include` 或节点。没这步策略组是空的，代理用不了。
2. **检查策略组装桶**：美区 / 日区 / OT区 是靠关键词匹配节点名的
   （`policy-regex-filter`）。打开每个组确认装到了节点；你机场节点
   命名不一样的话，改对应组的关键词。
3. **Google Agent**：默认走整个日区（smart）。想固定某几个日本节点，
   把这一行里的 日区/美区/OT区 换成你订阅里的确切节点名。
4. **生成 MITM CA**：Surge → MITM → 生成证书 → 安装描述文件 →
   系统设置里信任。模板里没有现成 CA，必须用你自己的；
   不用 MITM 类模块的话这步可以跳过。

## 可选

- **模块**：模板不含模块。需要的按仓库根目录 README 的链接逐个装
  （Spotify、Nicegram、IP 质检等）；IP 质检参数 `Proxy` 默认
  `DIRECT`，想走代理检测就改成 `Proxy`。
- **http-api / MCP**：默认关闭（`[General]` 里注释掉了）。要用就
  取消注释并换成你自己的密钥；同时建议启用 `[Rule]` 顶部注释掉的
  6171 来源限制两条，把占位 IP 换成允许访问的真实 IP。
- **Tailscale**：模板已移除。用 Tailscale 的话在 Surge 里重新添加，
  并按需启用 `[Rule]` 里注释掉的 tailnet 域名直连那条。

## 注意

- 规则是按原作者的使用习惯写的（广告拦截、Google 全走 Google Agent、
  AI 服务走 AI区等），不合习惯的段落直接删改。
- 不要把填好订阅和 CA 的完整配置分享出去——那里面有你的节点凭据
  和私钥。分享只分享这个模板链接。

## 两个版本区别

- `MCP-template.conf`：原版（2026-12-17 前），广告拦截 AWAvenue + blackmatrix7 AdvertisingLite。
- `MCP2-template.conf`：2026-12-18 AI 规则批次版，删已归档的 blackmatrix7、LAN 加 no-resolve、AI 区补全缺口、国内 AI 显式直连。两份并存，互不替换，按需选用。
