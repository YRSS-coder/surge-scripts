/**
 * Surge iOS Panel Script: Tailscale 重连与延迟/路径探测
 * - $trigger === "button": 先探测路径；已直连则只刷新显示、绝不重建（直连保护）；
 *   探测失败/未知也不动配置；中继才切换 listen-port (41641 <-> 41642) 重建会话，
 *   等待 3 秒后通过 /v1/policies/test 探测路径 (direct / derp) 与延迟。
 * - 非 button 触发 (auto-interval / editor / intent / 未设置): 不改配置，仅测当前路径与延迟。
 * 安全约束：仅修改 listen-port 行，其余行原样回写；绝不打印或外发任何段内容（如 auth-key）。
 */

const PANEL_TITLE = "Tailscale 重连";
const DEBOUNCE_KEY = "tailscale_retry_last_ts";
const DEBOUNCE_MS = 5000;
const REBUILD_WAIT_MS = 3000;
const TAILSCALE_PREFIX = "Tailscale ";
const PORT_PRIMARY = "41641";
const PORT_SECONDARY = "41642";

function pad2(n) {
  return n < 10 ? "0" + n : String(n);
}

function formatTime(date) {
  const d = date instanceof Date ? date : new Date();
  return pad2(d.getHours()) + ":" + pad2(d.getMinutes()) + ":" + pad2(d.getSeconds());
}

function finish(content, style) {
  if (typeof $done === "function") {
    $done({
      title: PANEL_TITLE,
      content: content,
      style: style || "info",
    });
  }
}

function extractApiError(res) {
  if (!res || typeof res !== "object") {
    return "HTTP API 返回为空";
  }
  if (typeof res.error === "string" && res.error) {
    return res.error;
  }
  if (res.error && typeof res.error === "object" && res.error.message) {
    return String(res.error.message);
  }
  if (typeof res.err === "string" && res.err) {
    return res.err;
  }
  if (typeof res.message === "string" && res.message && res.code && Number(res.code) >= 400) {
    return res.message;
  }
  if (typeof res.code === "number" && res.code >= 400) {
    return "HTTP " + res.code;
  }
  return null;
}

function isRevisionConflict(errMsg) {
  if (!errMsg) return false;
  const lower = String(errMsg).toLowerCase();
  return lower.indexOf("revision") !== -1 || lower.indexOf("conflict") !== -1;
}

function getSectionName(s) {
  if (!s || typeof s !== "object") return null;
  if (typeof s.section === "string") return s.section;
  if (typeof s.name === "string") return s.name;
  return null;
}

function findTailscaleSection(sectionsPayload) {
  const list = Array.isArray(sectionsPayload)
    ? sectionsPayload
    : sectionsPayload && Array.isArray(sectionsPayload.sections)
      ? sectionsPayload.sections
      : null;

  if (!list) {
    return { error: "❌ 无法解析配置段列表" };
  }

  const matches = list.filter((s) => {
    const secName = getSectionName(s);
    return secName !== null && secName.indexOf(TAILSCALE_PREFIX) === 0;
  });

  if (matches.length === 0) {
    return { error: "❌ 未找到 [Tailscale ...] 配置段" };
  }

  const editable = matches.find((s) => s.editable !== false);
  if (!editable) {
    return {
      error: "❌ 配置段「" + getSectionName(matches[0]) + "」不可编辑（可能来自只读模块）",
    };
  }

  return { section: editable, name: getSectionName(editable) };
}

function toggleListenPort(rawContent) {
  const content = typeof rawContent === "string" ? rawContent : "";
  const eol = content.indexOf("\r\n") !== -1 ? "\r\n" : "\n";
  const lines = content.length === 0 ? [] : content.split(/\r?\n/);
  const portLineRe = /^(\s*listen-port\s*=\s*)(\d+)(\s*(?:#.*)?)$/i;

  let foundIndex = -1;
  let nextPort = PORT_PRIMARY;

  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(portLineRe);
    if (m) {
      foundIndex = i;
      nextPort = m[2] === PORT_PRIMARY ? PORT_SECONDARY : PORT_PRIMARY;
      lines[i] = m[1] + nextPort + m[3];
      break;
    }
  }

  if (foundIndex === -1) {
    nextPort = PORT_PRIMARY;
    const newLine = "listen-port=" + nextPort;
    if (lines.length === 0) {
      lines.push(newLine);
    } else if (lines[lines.length - 1] === "") {
      lines.splice(lines.length - 1, 0, newLine);
    } else {
      lines.push(newLine);
    }
  }

  return {
    content: lines.join(eol),
    nextPort: nextPort,
  };
}

function findTailscalePolicyName(policiesPayload) {
  if (!policiesPayload || typeof policiesPayload !== "object") {
    return null;
  }
  const proxies = policiesPayload.proxies;
  if (!proxies) {
    return null;
  }

  let names = [];
  if (Array.isArray(proxies)) {
    names = proxies
      .map((item) => {
        if (typeof item === "string") return item;
        if (item && typeof item.name === "string") return item.name;
        return null;
      })
      .filter(Boolean);
  } else if (typeof proxies === "object") {
    names = Object.keys(proxies);
  }

  const exactMatch = names.find((n) => n.toLowerCase() === "tailscale");
  return exactMatch || null;
}

function extractPeerShortName(peer) {
  if (typeof peer !== "string" || !peer) return null;
  const dotIdx = peer.indexOf(".");
  return dotIdx > 0 ? peer.slice(0, dotIdx) : peer;
}

function formatProbeLines(probe) {
  if (!probe || typeof probe !== "object") {
    return [];
  }

  const lines = [];
  const pathVal = typeof probe.path === "string" ? probe.path : "";
  const pathLower = pathVal.toLowerCase();

  let pathText = pathVal || "未知";
  if (pathLower === "direct") {
    pathText = "直连 ✅";
  } else if (pathLower === "derp") {
    const region = probe["derp-region-code"] ? String(probe["derp-region-code"]) : "";
    pathText = region ? "中继 DERP (" + region + ")" : "中继 DERP";
  }

  const latencyText =
    typeof probe.receive === "number" && Number.isFinite(probe.receive)
      ? probe.receive + " ms"
      : "未知";

  lines.push("路径: " + pathText + " · " + latencyText);

  const shortPeer = extractPeerShortName(probe.peer);
  if (shortPeer) {
    lines.push("节点: " + shortPeer);
  }

  return lines;
}

function callHttpApi(method, path, body, onSuccess, onError) {
  try {
    $httpAPI(method, path, body, function (res) {
      try {
        const errMsg = extractApiError(res);
        if (errMsg) {
          onError(errMsg);
          return;
        }
        onSuccess(res);
      } catch (e) {
        onError(e && e.message ? e.message : String(e));
      }
    });
  } catch (e) {
    onError(e && e.message ? e.message : String(e));
  }
}

function measureTailscaleLatency(onDone) {
  callHttpApi(
    "GET",
    "/v1/policies",
    null,
    function (policiesRes) {
      const policyName = findTailscalePolicyName(policiesRes);
      if (!policyName) {
        onDone({ skipped: true, reason: "未找到 tailscale 策略" });
        return;
      }

      callHttpApi(
        "POST",
        "/v1/policies/test",
        { policy_names: [policyName] },
        function (testRes) {
          const probe = testRes && testRes[policyName];
          if (!probe || typeof probe !== "object") {
            onDone({ error: "测速返回格式异常" });
            return;
          }
          onDone({ policyName: policyName, probe: probe });
        },
        function (testErr) {
          onDone({ error: testErr });
        }
      );
    },
    function (policiesErr) {
      onDone({ error: policiesErr });
    }
  );
}

function handleProbeOnly() {
  measureTailscaleLatency(function (result) {
    const timeStr = formatTime(new Date());
    if (result.skipped) {
      finish("⚠️ 未找到 tailscale 策略，跳过延迟测量\n时间: " + timeStr, "info");
      return;
    }
    if (result.error) {
      finish("❌ 延迟测量失败：" + result.error + "\n时间: " + timeStr, "error");
      return;
    }

    const lines = formatProbeLines(result.probe);
    lines.push("时间: " + timeStr);
    const isDirect =
      result.probe &&
      typeof result.probe.path === "string" &&
      result.probe.path.toLowerCase() === "direct";
    finish(lines.join("\n"), isDirect ? "good" : "info");
  });
}

function doReconnect() {
  const now = Date.now();
  if (
    typeof $persistentStore !== "undefined" &&
    $persistentStore &&
    typeof $persistentStore.read === "function"
  ) {
    const rawLast = $persistentStore.read(DEBOUNCE_KEY);
    const lastTs = rawLast ? Number(rawLast) : 0;
    if (Number.isFinite(lastTs) && lastTs > 0 && now - lastTs < DEBOUNCE_MS) {
      finish("⏳ 操作过于频繁，请 5 秒后再试", "info");
      return;
    }
    if (typeof $persistentStore.write === "function") {
      $persistentStore.write(String(now), DEBOUNCE_KEY);
    }
  }

  callHttpApi(
    "GET",
    "/v1/profiles/sections",
    null,
    function (sectionsRes) {
      const found = findTailscaleSection(sectionsRes);
      if (found.error) {
        finish(found.error, "error");
        return;
      }

      const targetName = found.name;
      const sectionPath = "/v1/profiles/section?name=" + encodeURIComponent(targetName);

      callHttpApi(
        "GET",
        sectionPath,
        null,
        function (sectionRes) {
          if (
            typeof sectionRes.content !== "string" ||
            sectionRes.revision === undefined ||
            sectionRes.revision === null
          ) {
            finish("❌ 读取配置段内容或 revision 失败", "error");
            return;
          }

          const toggled = toggleListenPort(sectionRes.content);
          const payload = {
            name: targetName,
            content: toggled.content,
            revision: sectionRes.revision,
          };

          callHttpApi(
            "POST",
            "/v1/profiles/section",
            payload,
            function () {
              setTimeout(function () {
                try {
                  measureTailscaleLatency(function (probeRes) {
                    const timeStr = formatTime(new Date());
                    if (probeRes.skipped) {
                      finish(
                        "✅ 已重连 (" +
                          targetName +
                          ")\n新端口: " +
                          toggled.nextPort +
                          "\n未找到 tailscale 策略，跳过延迟测量\n时间: " +
                          timeStr,
                        "good"
                      );
                      return;
                    }
                    if (probeRes.error) {
                      finish(
                        "✅ 已重连，延迟测量失败 (" +
                          probeRes.error +
                          ")\n新端口: " +
                          toggled.nextPort +
                          "\n时间: " +
                          timeStr,
                        "good"
                      );
                      return;
                    }

                    const lines = ["✅ 已重连 (" + targetName + ")"];
                    const probeLines = formatProbeLines(probeRes.probe);
                    for (let i = 0; i < probeLines.length; i++) {
                      lines.push(probeLines[i]);
                    }
                    lines.push("新端口: " + toggled.nextPort);
                    lines.push("时间: " + timeStr);
                    finish(lines.join("\n"), "good");
                  });
                } catch (e) {
                  const timeStr = formatTime(new Date());
                  finish(
                    "✅ 已重连，延迟测量失败\n新端口: " +
                      toggled.nextPort +
                      "\n时间: " +
                      timeStr,
                    "good"
                  );
                }
              }, REBUILD_WAIT_MS);
            },
            function (postErr) {
              if (isRevisionConflict(postErr)) {
                finish("❌ 配置版本冲突（revision 不匹配），请重试", "error");
                return;
              }
              finish("❌ 写回配置失败：" + postErr, "error");
            }
          );
        },
        function (getErr) {
          finish("❌ 读取配置段失败：" + getErr, "error");
        }
      );
    },
    function (listErr) {
      finish("❌ 获取配置段列表失败：" + listErr, "error");
    }
  );
}

function handleButtonReconnect() {
  measureTailscaleLatency(function (result) {
    const timeStr = formatTime(new Date());
    if (result.skipped || result.error) {
      finish(
        "⚠️ 路径探测失败，未重连（保护现有连接）\n" +
          (result.skipped ? result.reason : result.error) +
          "\n时间: " + timeStr,
        "info"
      );
      return;
    }
    const path =
      result.probe && typeof result.probe.path === "string"
        ? result.probe.path.toLowerCase()
        : "";
    if (path === "direct") {
      const lines = ["🛡️ 已直连，未重连"];
      const probeLines = formatProbeLines(result.probe);
      for (let i = 0; i < probeLines.length; i++) lines.push(probeLines[i]);
      lines.push("时间: " + timeStr);
      finish(lines.join("\n"), "good");
      return;
    }
    if (path !== "derp") {
      finish("⚠️ 路径未知（" + (path || "空") + "），未重连\n时间: " + timeStr, "info");
      return;
    }
    doReconnect();
  });
}

function run() {
  try {
    if (typeof $httpAPI !== "function") {
      finish("❌ 当前 Surge 版本不支持 $httpAPI", "error");
      return;
    }

    if (typeof $trigger !== "undefined" && $trigger === "button") {
      handleButtonReconnect();
      return;
    }

    handleProbeOnly();
  } catch (e) {
    finish("❌ 脚本异常：" + (e && e.message ? e.message : String(e)), "error");
  }
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    run: run,
    toggleListenPort: toggleListenPort,
    findTailscaleSection: findTailscaleSection,
    findTailscalePolicyName: findTailscalePolicyName,
    extractPeerShortName: extractPeerShortName,
    formatProbeLines: formatProbeLines,
    getSectionName: getSectionName,
    isRevisionConflict: isRevisionConflict,
    formatTime: formatTime,
  };
}

if (typeof $httpAPI !== "undefined" && typeof $done === "function" && typeof module === "undefined") {
  run();
}
