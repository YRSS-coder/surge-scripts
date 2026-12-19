// 策略组 IP 纯净度批检 v1.3.1（Surge generic/Panel，手动触发）
// Stage1：经 /v1/policy_groups 拿组内节点 lineHash，逐节点查出口 IP（api.ipify.org）。
// Stage2：出口 IP 去重后逐个查 proxycheck.io v2 风险分（无 Key 可用；v3 批量无 Key
// 只返 1 条，2026-12-20 实测）。只读告警，永不自动切节点。
// 参数：组名::API_KEY（无 Key 填 NONE）。不接触订阅链接，零 MITM。
let finished = false;
function finish(content, color) {
  if (finished) return;
  finished = true;
  $done({ title: "IP 纯净度批检", content, icon: "shield.lefthalf.filled", "icon-color": color || "#007AFF" });
}
setTimeout(() => finish("检测超时，稍后再点一次", "#FF3B30"), 42000);

const parts = String($argument || "").split("::");
const GROUP = (parts[0] || "mitce专线").trim();
const API_KEY = (parts[1] || "NONE").trim();
const CLEAN_MAX = 35;

$httpAPI("GET", "/v1/policy_groups", null, function (groups) {
  try {
    // select 组（如 Proxy）只测当前选中的子组，不全测
    let target = GROUP;
    try {
      const decisions = ($surge.selectGroupDetails() || {}).decisions || {};
      let guard = 0;
      while (decisions[target] && groups[decisions[target]] && guard++ < 3) target = decisions[target];
    } catch (e) {}
    let members = (groups && groups[target]) || null;
    try {
      const sel = (($surge.selectGroupDetails() || {}).decisions || {})[target];
      if (sel && !groups[sel] && members) {
        const one = members.filter(m => m.name === sel);
        if (one.length) members = one;
      }
    } catch (e) {}
    if (!members) return finish("找不到策略组「" + GROUP + "」，检查模块参数组名", "#FF3B30");
    // 展开嵌套组（如 Proxy 里挂的是美区/日区等子组），按 lineHash 去重
    const seen = {}, nodes = [];
    const visited = {};
    (function expand(list, depth) {
      if (depth > 3 || nodes.length >= 60) return;
      list.forEach(m => {
        if (m.isGroup) { if (groups[m.name] && !visited[m.name]) { visited[m.name] = 1; expand(groups[m.name], depth + 1); } }
        else if (m.lineHash && m.name !== "DIRECT" && !/^REJECT/.test(m.name) && !seen[m.lineHash]) {
          seen[m.lineHash] = 1; nodes.push(m);
        }
      });
    })(members, 0);
    if (!nodes.length) return finish("组「" + GROUP + "」没有可测节点", "#FF9500");
    const results = [];
    let idx = 0, active = 0;
    function next() {
      while (active < 4 && idx < nodes.length) {
        const node = nodes[idx++];
        active++;
        const t0 = Date.now();
        $httpClient.get({ url: "https://api.ipify.org?format=json", policy: node.lineHash, timeout: 6 }, (err, resp, data) => {
          active--;
          let ip = null;
          try { ip = JSON.parse(data).ip; if (!/^(\d{1,3}\.){3}\d{1,3}$/.test(ip) && !/^[0-9a-fA-F:]+$/.test(ip)) ip = null; } catch (e) { ip = null; }
          results.push({ name: node.name, ip: err ? null : ip, rtt: Date.now() - t0 });
          if (results.length === nodes.length) stage2();
          else next();
        });
      }
    }
    function stage2() {
      const ok = results.filter(r => r.ip);
      const ips = [...new Set(ok.map(r => r.ip))];
      if (!ips.length) return finish(GROUP + "：全部节点出口查询失败", "#FF3B30");
      const scores = {};
      let done2 = 0, idx2 = 0, active2 = 0;
      function next2() {
        while (active2 < 3 && idx2 < ips.length) { active2++; queryIp(ips[idx2++]); }
      }
      function queryIp(ip) {
        scores[ip] = { risk: null, type: "", extra: "" };
        let left = 2;
        const fin = () => { if (--left === 0) { active2--; if (++done2 === ips.length) render(scores); else next2(); } };
        const q = "https://proxycheck.io/v2/" + encodeURIComponent(ip) + "?vpn=1&risk=1" +
          (API_KEY !== "NONE" ? "&key=" + encodeURIComponent(API_KEY) : "");
        $httpClient.get({ url: q, timeout: 10 }, (err, resp, data) => {
          try {
            const d = (JSON.parse(data) || {})[ip] || {};
            const rn = (typeof d.risk === "number" || (typeof d.risk === "string" && d.risk.trim() !== "")) ? Number(d.risk) : NaN;
            scores[ip].risk = (Number.isFinite(rn) && rn >= 0 && rn <= 100) ? rn : null;
            scores[ip].type = typeof d.type === "string" ? d.type.replace(/[\x00-\x1f\x7f]/g, " ").slice(0, 30) : "";
          } catch (e) {}
          fin();
        });
        $httpClient.get({ url: "http://ip-api.com/json/" + encodeURIComponent(ip) +
          "?fields=status,country,isp,proxy,hosting,mobile", timeout: 10 }, (err, resp, data) => {
          try {
            const d = JSON.parse(data) || {};
            if (d.status === "success") {
              const tags = [d.hosting ? "机房" : "非机房", d.proxy ? "代理" : "非代理"];
              if (d.mobile) tags.push("移动网");
              scores[ip].extra = tags.join("·") + " " + String(d.isp || "").replace(/[\r\n]/g, " ").slice(0, 40) + " " + String(d.country || "").replace(/[\r\n]/g, " ").slice(0, 20);
            }
          } catch (e) {}
          fin();
        });
      }
      next2();
    }
    function render(scores) {
      const lines = results.slice().sort((a, b) => {
        const sa = a.ip && scores[a.ip] && scores[a.ip].risk != null ? scores[a.ip].risk : 999;
        const sb = b.ip && scores[b.ip] && scores[b.ip].risk != null ? scores[b.ip].risk : 999;
        return sb - sa || a.rtt - b.rtt;
      }).map(r => {
        if (!r.ip) return "🔴 " + r.name + " | 出口查询失败";
        const s = scores[r.ip] || {};
        const dot = s.risk == null ? "⚪" : s.risk <= CLEAN_MAX ? "🟢" : s.risk <= 55 ? "🟠" : "🔴";
        return dot + " " + r.name + " | " + r.ip + " " + r.rtt + "ms\n" +
          "　proxycheck 风险 " + (s.risk == null ? "未知" : s.risk) + (s.type ? " " + s.type : "") +
          (s.extra ? "\n　ip-api " + s.extra : "");
      });
      const known = results.filter(r => r.ip && scores[r.ip] && scores[r.ip].risk != null);
      const worst = known.length ? Math.max(...known.map(r => scores[r.ip].risk)) : null;
      const hasFail = results.some(r => !r.ip);
      const hasUnknown = results.some(r => r.ip && (!scores[r.ip] || scores[r.ip].risk == null));
      finish((target !== GROUP ? GROUP + " → " + target : GROUP) + "（" + nodes.length + " 节点）\n" + lines.join("\n"),
        hasFail ? "#FF3B30" : (worst == null || hasUnknown || worst > CLEAN_MAX) ? (worst != null && worst > 55 ? "#FF3B30" : "#FF9500") : "#34C759");
    }
    next();
  } catch (e) { finish("检测失败：" + e, "#FF3B30"); }
});
