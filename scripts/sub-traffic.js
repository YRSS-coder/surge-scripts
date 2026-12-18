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
  const urls = String($argument || "").split("|").map(s => s.trim()).filter(s => s.indexOf("http") === 0);
  if (!urls.length) return done("先在模块参数里填订阅链接", true);
  const gb = n => (n / 1073741824).toFixed(1) + " GB";
  let pending = urls.length, alert = false;
  const lines = new Array(urls.length);
  urls.forEach((url, i) => {
    $httpClient.get({ url, timeout: 8, headers: { "User-Agent": "clash.meta" } }, (err, resp, data) => {
      try {
        if (err || !resp) { lines[i] = `订阅${i + 1}：查询失败`; alert = true; }
        else {
          const h = resp.headers || {};
          let info = "";
          for (const k in h) if (k.toLowerCase() === "subscription-userinfo") info = h[k];
          if (data && /SubscribeInfo/.test(String(data))) {
            const mm = String(data).match(/SubscribeInfo[^\n]*content=([^\n]+)/);
            if (mm) lines[i] = `订阅${i + 1}：` + mm[1].replace(/,\s*style=.*$/,"").replace(/\\n/g, " ");
            else lines[i] = `订阅${i + 1}：机场未返回流量信息`;
          } else if (!info) lines[i] = `订阅${i + 1}：机场未返回流量信息`;
          else {
            const get = k => { const mm = info.match(new RegExp(k + "=(\\d+)")); return mm ? Number(mm[1]) : 0; };
            const used = get("upload") + get("download"), total = get("total"), expire = get("expire");
            const pct = total ? Math.round(used / total * 100) : 0;
            if (pct >= 90) alert = true;
            let exp = "未知";
            if (expire) { const d = new Date(expire * 1000); exp = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
            lines[i] = `订阅${i + 1}：${gb(used)}/${gb(total)}（${pct}%）到期 ${exp}`;
          }
        }
      } catch (e) { lines[i] = `订阅${i + 1}：查询失败`; alert = true; }
      if (--pending === 0) done(lines.join("\n"), alert);
    });
  });
} catch (e) { done("查询失败", true); }
