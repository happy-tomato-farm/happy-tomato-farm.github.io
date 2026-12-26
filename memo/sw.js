/* =====================================================================
   メモ － すぐ開く・圏外でも開くための仕組み（service worker）

   役割はひとつだけ。「画面そのもの（HTML）」を端末に保存しておき、
   次からは通信を待たずに、そこから開く。
   メモの中身には触らない（中身は画面の側が localStorage に控えている）。

   公開先では memo/sw.js という名前で置く（手元の名前は memo_sw.js）。

   ★ memo.html を直したら、下の VER と memo.html の VER を両方上げること。
     上げ忘れても裏で新しいものに入れ替わるが、切り替わりが1回分遅れる
   ===================================================================== */
"use strict";

const VER = "memo-1.0";

self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const r = await fetch("./", { cache: "no-cache" });
    if (!r.ok) throw new Error("画面を保存できませんでした（番号 " + r.status + "）");
    await (await caches.open(VER)).put("./", r);
  })());
});

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    /* 片づけるのは自分の古い版だけ。
       保存場所は、同じアドレスの下にある他のアプリ（収量記録・シフトきぼう）と共通なので、
       名前が memo- で始まるものに限る */
    const furui = (await caches.keys()).filter(n => n.startsWith("memo-") && n !== VER);
    await Promise.all(furui.map(n => caches.delete(n)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", e => {
  /* 画面を開くときだけ受け持つ。保存係（Apps Script）や写真との通信には手を出さない */
  if (e.request.mode !== "navigate") return;

  e.respondWith((async () => {
    const c = await caches.open(VER), hit = await c.match("./");
    /* 裏でネットから取り直して、次に開くときに備える */
    const net = fetch("./", { cache: "no-cache" }).then(async r => { if (r.ok) await c.put("./", r.clone()); return r; });
    if (!hit) return net;
    e.waitUntil(net.catch(err => console.warn("圏外なので、保存してある画面のまま使います", err)));
    return hit;
  })());
});
