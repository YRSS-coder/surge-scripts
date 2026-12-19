// 订阅流量面板脚本 v2.1.1（Surge generic/Panel + 可选 cron 告警）
// 解析优先级：响应头 subscription-userinfo > 正文 SubscribeInfo（强制 total-(up+down) 校算，
// 防原版 V2Board Surge.php 把已用写进「剩余流量」字段）。无流量信息的按量订阅优雅降级。
// 参数格式：每槽「名称::订阅链接」或纯链接，槽间用 | 分隔。链接只存本机，不外传不打日志。
let finished = false;
const isCron = typeof $cronexp !== "undefined";
const COLORS = { crit: "#FF3B30", warn: "#FF9500", ok: "#34C759", info: "#007AFF" };
function finish(content, level) {
  if (finished) return;
  finished = true;
  if (isCron) return $done();
  $done({ title: "订阅流量", content, icon: "gauge.with.dots.needle.50percent", "icon-color": COLORS[level] || COLORS.info });
}
setTimeout(() => finish("查询超时，稍后再点一次", "crit"), 16000);

const gb = n => n < 1073741824 ? (n / 1048576).toFixed(1) + "MB" : (n / 1073741824).toFixed(n >= 107374182400 ? 0 : 2) + "GB";
function fmtExpire(v) {
  if (!v) return "长期有效";
  let ms = v < 1e12 ? v * 1000 : v;
  const d = new Date(ms);
  if (isNaN(d)) return "未知";
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function parseHeader(info) {
  const get = k => {
    const m = info.match(new RegExp(k + "\\s*=\\s*([0-9.eE+-]+)"));
    return m ? Number(m[1]) : 0;
  };
  const up = get("upload"), down = get("download"), total = get("total"), expire = get("expire");
  if (!total && !up && !down) return null;
  return { used: up + down, total, expire };
}
function parseBody(data) {
  const s = String(data || "");
  const m = s.match(/SubscribeInfo[^\n]*content=([^\n]+)/);
  if (!m) return null;
  const text = m[1].replace(/,\s*style=.*$/, "").replace(/\\n/g, "\n");
  const num = label => {
    const mm = text.match(new RegExp(label + "[：:]\\s*([0-9.]+)\\s*(TB|GB|MB|KB)?", "i"));
    if (!mm) return null;
    const mult = { TB: 1099511627776, GB: 1073741824, MB: 1048576, KB: 1024 }[(mm[2] || "GB").toUpperCase()];
    return Number(mm[1]) * mult;
  };
  const up = num("上传流量"), down = num("下载流量"), total = num("套餐流量");
  const expM = text.match(/到期时间[：:]\s*([0-9]{4}-[0-9]{2}-[0-9]{2}|长期有效)/);
  if (total == null || up == null || down == null) return { raw: text.replace(/\n/g, " ").slice(0, 100) };
  // 交叉校算：剩余 = 套餐 - (上传+下载)，不信任正文「剩余流量」字段
  return { used: up + down, total, expireText: expM ? expM[1] : "未知" };
}
function render(name, r) {
  if (!r) return { line: "⚪ " + name + " | 按量/无流量信息，节点正常", level: "info" };
  if (r.raw) return { line: "🟢 " + name + " | " + r.raw, level: "ok" };
  const remain = Math.max(0, r.total - r.used);
  const pct = r.total ? Math.round(r.used / r.total * 100) : 0;
  const exp = r.expireText || fmtExpire(r.expire);
  let level = "ok", dot = "🟢";
  if (r.total && (remain / r.total < 0.10 || remain < 5368709120)) { level = "crit"; dot = "🔴"; }
  else if (r.total && remain / r.total < 0.25) { level = "warn"; dot = "🟠"; }
  return { line: dot + " " + name + " | 剩余 " + gb(remain) + " / " + gb(r.total) + "（已用 " + pct + "%）到期 " + exp, level };
}

// mitce 按量消耗：/v1/traffic 只有本次 Surge 会话计数，用 persistentStore 累加差分，
// 计数回退（Surge 重启）时以当前值为增量。统计口径=本机经 mitce 节点的流量。
function mitceUsage(cb) {
  $httpAPI("GET", "/v1/traffic", null, function (r) {
    try {
      const conn = (r && r.connector) || {};
      const store = JSON.parse($persistentStore.read("mitce-usage") || "{}");
      let session = 0, total = 0;
      for (const name in conn) {
        if (!/^(JP|US)-\d+$/.test(name)) continue;
        const cur = (conn[name].in || 0) + (conn[name].out || 0);
        session += cur;
        const prev = store[name] || { total: 0, last: 0 };
        const delta = cur >= prev.last ? cur - prev.last : cur;
        store[name] = { total: prev.total + delta, last: cur };
        total += store[name].total;
      }
      $persistentStore.write(JSON.stringify(store), "mitce-usage");
      cb({ session, total });
    } catch (e) { cb(null); }
  });
}

try {
  const slots = String($argument || "").split("|").map(s => s.trim()).filter(s => s && s !== "留空" && s !== "NONE");
  const subs = slots.map((s, i) => {
    const idx = s.indexOf("::");
    if (idx > 0) return { name: s.slice(0, idx).trim(), url: s.slice(idx + 2).trim() };
    return { name: "订阅" + (i + 1), url: s };
  }).filter(s => /^https?:\/\//i.test(s.url));
  if (!subs.length) finish("先在模块参数里填订阅链接（名称::链接）", "crit");
  else {
    const results = new Array(subs.length);
    let pending = subs.length;
    subs.forEach((sub, i) => {
      $httpClient.get({ url: sub.url, timeout: 8, headers: { "User-Agent": "Surge" } }, (err, resp, data) => {
        try {
          if (err || !resp || resp.status < 200 || resp.status >= 300) results[i] = { line: "🔴 " + sub.name + " | 查询失败" + (resp && resp.status ? " HTTP " + resp.status : ""), level: "crit" };
          else if (false) results[i] = { line: "🔴 " + sub.name + " | 查询失败", level: "crit" };
          else {
            let info = "";
            const h = resp.headers || {};
            for (const k in h) if (k.toLowerCase() === "subscription-userinfo") info = h[k];
            const r = (info && parseHeader(info)) || parseBody(data);
            results[i] = render(sub.name, r);
          }
        } catch (e) { results[i] = { line: "🔴 " + sub.name + " | 查询失败", level: "crit" }; }
        if (--pending === 0) {
          const rank = { crit: 3, warn: 2, ok: 1, info: 0 };
          const worst = results.reduce((a, b) => rank[b.level] > rank[a.level] ? b : a, results[0]);
          let content = results.map(r => r.line).join("\n");
          const needUsage = results.some(r => r.level === "info");
          const emit = () => {
          if (isCron && (worst.level === "crit" || worst.level === "warn")) {
            const key = "subtraffic-alert";
            const last = Number($persistentStore.read(key) || 0);
            if (Date.now() - last > 72000000) {
              $persistentStore.write(String(Date.now()), key);
              $notification.post("订阅流量提醒", "", content);
            }
          }
          finish(content, worst.level === "info" ? "info" : worst.level);
          };
          if (needUsage) mitceUsage(u => {
            if (u) content += "\nmitce 本机累计消耗 " + gb(u.total) + "（本次会话 " + gb(u.session) + "，约 $" + (u.total / 1073741824 * 0.02).toFixed(3) + "）";
            emit();
          }); else emit();
        }
      });
    });
  }
} catch (e) { finish("查询失败", "crit"); }
