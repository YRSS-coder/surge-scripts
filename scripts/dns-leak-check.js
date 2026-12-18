// DNS 泄漏自检面板脚本（Surge generic/Panel）
// 原理：向 bash.ws 唯一子域名发起请求触发 Surge DNS 解析，拉回解析服务器列表。
// 注意：bash.ws 走主配置分流，测的是当前分流路径的 DNS 出口。
// 外联域名：*.bash.ws（仅随机 ID 子域名，不含个人信息）
let finished = false;
const title = (() => {
  try {
    const m = String($argument || "").match(/(?:^|&)title=([^&]*)/);
    return m ? decodeURIComponent(m[1]) : "DNS 泄漏自检";
  } catch (e) { return "DNS 泄漏自检"; }
})();
const done = (content, alert) => {
  if (finished) return;
  finished = true;
  $done({ title, content, icon: "network", "icon-color": alert ? "#D93025" : "#1A73E8" });
};
setTimeout(() => done("检测超时，稍后再点一次", true), 16000);
try {
  const id = Math.random().toString(36).slice(2, 12);
  let pending = 6;
  const finish = () => {
    if (--pending > 0) return;
    setTimeout(() => {
      $httpClient.get({ url: `https://bash.ws/dnsleak/test/${id}.json`, timeout: 10 }, (err, resp, data) => {
        try {
          if (err || !resp || resp.status < 200 || resp.status >= 300 || !data)
            return done("检测失败：拉不到结果，稍后再点一次", true);
          const rows = JSON.parse(data);
          if (!Array.isArray(rows)) return done("检测失败：结果格式异常", true);
          const dns = rows.filter(r => r.type === "dns");
          const ip = rows.find(r => r.type === "ip");
          if (!dns.length) return done("未记录到 DNS 服务器，稍后再试", true);
          const lines = dns.map(r => `${r.ip} ${r.country_name || ""} ${r.asn || ""}`.trim());
          const cn = dns.some(r => (r.country || "") === "CN");
          const head = ip ? `出口 IP：${ip.ip} ${ip.country_name || ""}\n` : "";
          done(head + "DNS 服务器：\n" + lines.join("\n") + (cn ? "\n⚠️ 有国内 DNS，可能泄漏" : "\n✅ 无国内 DNS"), cn);
        } catch (e) { done("检测失败：" + e.message, true); }
      });
    }, 1500);
  };
  for (let i = 0; i < 6; i++) $httpClient.get({ url: `https://${i}.${id}.bash.ws/`, timeout: 5 }, finish);
} catch (e) { done("检测失败：" + e.message, true); }
