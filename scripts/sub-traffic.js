// 订阅流量面板脚本（Surge generic/Panel）
// $argument 整体即订阅链接（避免 & 截断），请求响应头 subscription-userinfo 显示用量/到期。
// 订阅链接只存在用户手机模块参数里，脚本不外传、不记录、不打日志。
let finished = false;
const done = (content, alert) => {
  if (finished) return;
  finished = true;
  $done({ title: "订阅流量", content, icon: "gauge.with.dots.needle.50percent", "icon-color": alert ? "#D93025" : "#1A73E8" });
};
setTimeout(() => done("查询超时，稍后再点一次", true), 12000);
try {
  const url = String($argument || "").trim();
  if (url.indexOf("http") !== 0) return done("先在模块参数里填订阅链接", true);
  $httpClient.get({ url, timeout: 8, headers: { "User-Agent": "Surge" } }, (err, resp, data) => {
    try {
      if (err || !resp) return done("查询失败，检查订阅链接", true);
      const h = resp.headers || {};
      let info = "";
      for (const k in h) if (k.toLowerCase() === "subscription-userinfo") info = h[k];
      if (!info) return done("机场未返回流量信息", true);
      const get = k => { const mm = info.match(new RegExp(k + "=(\\d+)")); return mm ? Number(mm[1]) : 0; };
      const used = get("upload") + get("download"), total = get("total"), expire = get("expire");
      const gb = n => (n / 1073741824).toFixed(1) + " GB";
      const pct = total ? Math.round(used / total * 100) : 0;
      let exp = "未知";
      if (expire) { const d = new Date(expire * 1000); exp = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
      done(`已用 ${gb(used)} / ${gb(total)}（${pct}%）\n到期 ${exp}`, pct >= 90);
    } catch (e) { done("查询失败", true); }
  });
} catch (e) { done("查询失败", true); }
