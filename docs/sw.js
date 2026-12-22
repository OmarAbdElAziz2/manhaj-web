/* منهاج — service worker: تخزين الموارد الأساسية + أوفلاين للصفحات المصرّح بيها */
const VERSION = "manhaj-v2-17b0ecb";
const SCOPE = self.registration.scope; // .../manhaj-web/
const SHELL = ["./", "./offline/", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(VERSION).then((cache) => cache.addAll(SHELL).catch(() => undefined)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

function isApi(url) {
  return url.hostname.endsWith("vercel.app") || url.pathname.includes("/api/v1/");
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // الـAPI: الشبكة الأول، ولو النت قطع نرجّع آخر نسخة محفوظة (قراءة فقط)
  if (isApi(url)) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copy)).catch(() => undefined);
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || new Response(JSON.stringify({ ok: false, error: "OFFLINE" }), { status: 503, headers: { "content-type": "application/json" } }))),
    );
    return;
  }

  // صفحات وملفات: الكاش الأول مع تحديث في الخلفية
  if (url.origin === location.origin) {
    event.respondWith(
      caches.match(req).then((hit) => {
        const network = fetch(req)
          .then((res) => {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copy)).catch(() => undefined);
            return res;
          })
          .catch(() => hit || caches.match("./offline/"));
        return hit || network;
      }),
    );
  }
});
