/* Gracious Pearl dashboard app. It only shows a friendly page when there is no internet.
   It does not store any dashboard data or pages, so you always see the latest version. */
var OFFLINE = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>No internet</title>' +
  '<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#08382a;color:#fff;font-family:system-ui,sans-serif;text-align:center;padding:24px}' +
  '.lg{width:84px;height:84px;border-radius:50%;margin:0 auto 16px;border:4px solid #d9a93f;display:grid;place-items:center;font-weight:800;font-size:1.5rem;background:#fff;color:#08382a}h1{font-size:1.4rem;margin:0 0 8px}p{color:#b6cfc0;margin:0 0 20px;line-height:1.5}' +
  'button{font:inherit;font-weight:700;padding:12px 22px;border:0;border-radius:99px;background:#d9a93f;color:#2a1d00}</style></head><body><div>' +
  '<div class="lg">GP</div><h1>No internet connection</h1><p>The dashboard needs the internet to show your students and enquiries.<br>Please check your data or Wi-Fi and try again.</p>' +
  '<button onclick="location.reload()">Try again</button></div></body></html>';
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener("fetch", function (e) {
  if (e.request.mode !== "navigate") return;
  e.respondWith(fetch(e.request, { cache: "no-cache" }).catch(function () { return new Response(OFFLINE, { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }); }));
});
