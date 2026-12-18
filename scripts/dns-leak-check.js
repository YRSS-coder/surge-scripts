// DNS 泄漏自检面板脚本（Surge generic/Panel）
// 原理：向 bash.ws 的唯一子域名发起请求，触发 Surge DNS 解析，
// 再拉取 bash.ws 记录到的解析服务器列表，判断 DNS 出口是否泄漏。
// 外联域名：*.bash.ws（仅随机 ID 子域名，不含任何个人信息）
const done = (title, content, style) => $done({ title, content, style, icon: "network", "icon-color": style === "alert" ? "#D93025" : "#1A73E8" });
const id = Math.random().toString(36).slice(2, 12);
let pending = 6;
const finish = () => {
  if (--pending > 0) return;
  setTimeout(() => {
    $httpClient.get({ url: `https://bash.ws/dnsleak/test/${id}.json`, timeout: 10 }, (err, resp, data) => {
      if (err || !data) return done("DNS 泄漏自检", "检测失败：拉不到结果，稍后再点一次", "alert");
      let rows;
      try { rows = JSON.parse(data); } catch (e) { return done("DNS 泄漏自检", "检测失败：结果解析异常", "alert"); }
      const dns = rows.filter(r => r.type === "dns");
      const ip = rows.find(r => r.type === "ip");
      if (!dns.length) return done("DNS 泄漏自检", "未记录到 DNS 服务器，稍后再试", "alert");
      const lines = dns.map(r => `${r.ip} ${r.country_name || ""} ${r.asn || ""}`.trim());
      const cn = dns.some(r => (r.country || "") === "CN");
      const head = ip ? `出口 IP：${ip.ip} ${ip.country_name || ""}\n` : "";
      done("DNS 泄漏自检", head + "DNS 服务器：\n" + lines.join("\n") + (cn ? "\n⚠️ 有国内 DNS，可能泄漏" : "\n✅ 无国内 DNS"), cn ? "alert" : "good");
    });
  }, 1500);
};
for (let i = 0; i < 6; i++) {
  $httpClient.get({ url: `https://${i}.${id}.bash.ws/`, timeout: 5 }, finish);
}
