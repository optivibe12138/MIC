/* OPTIVIBE · PWA Service Worker（联网优先 + 断网秒开兜底） */
const CACHE_NAME = "optivibe-pwa-v54";
const PRECACHE_URLS = [
  "./",
  "./index.html",
  "./styles.css?v=20270101q",
  "./pixel-art.js?v=20270101q",
  "./schema.js?v=20270101q",
  "./weather.js?v=20270101q",
  "./games.js?v=20270101q",
  "./newyear.js?v=20270101q",
  "./app.js?v=20270101q",
  "./manifest.webmanifest",
  "./assets/optivibe-mark.png",
  "./assets/optivibe-icon-192.png",
  "./assets/optivibe-icon-512.png",
  "./assets/optivibe-wordmark.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS).catch(() => {}))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // 联网优先：有网直接拉取 GitHub 最新版并刷新缓存；断网/超时自动回退缓存秒开
  event.respondWith(
    fetch(req, { cache: "no-cache" })
      .then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() =>
        caches.match(req).then((cached) => cached || caches.match("./index.html"))
      )
  );
});
