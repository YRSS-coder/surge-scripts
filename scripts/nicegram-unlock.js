// Nicegram Premium v5：改写 user/info 的订阅字段为 true（本地显示层）
let body = $response.body;
try {
  let obj = JSON.parse(body);
  let u = obj && obj.data && obj.data.user;
  if (u) {
    u.subscription = true;
    u.store_subscription = true;
    u.lifetime_subscription = true;
    u.subscriptionPlus = true;
    u.showAds = false;
    body = JSON.stringify(obj);
  }
} catch (e) {}
$done({ body });
