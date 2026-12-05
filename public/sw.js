/*
 * Small service worker so the app still opens when the phone has no internet.
 * - Pages: try the network first, fall back to the last saved copy.
 * - Built files (/_next/static, fonts, icons): saved once, served from the phone.
 * - Supabase requests are never touched (the app keeps its own offline queue).
 */
const CACHE = "income-v1";
const PAGES = ["/", "/login"];
const FILES = ["/manifest.webmanifest", "/icons/192", "/icons/512"];

/** Save a page and every built file it points to, so it can open offline. */
async function savePage(cache, path) {
  const res = await fetch(path, { credentials: "same-origin" });
  if (!res.ok || res.redirected) return; // e.g. "/" while logged out → skip
  const html = await res.clone().text();
  await cache.put(path, res);
  const assets = new Set(html.match(/\/_next\/static\/[^"'\\\s)]+/g) || []);
  await Promise.allSettled([...assets].map((a) => cache.add(a)));
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((c) =>
        Promise.allSettled([
          ...PAGES.map((p) => savePage(c, p)),
          ...FILES.map((f) => c.add(f)),
        ]),
      )
      .then(() => self.skipWaiting()),
  );
});

// The app asks for a fresh copy after login, when "/" is finally reachable.
self.addEventListener("message", (event) => {
  if (event.data === "save-pages") {
    event.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(PAGES.map((p) => savePage(c, p)))));
  }
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          // Only keep real pages, not redirects to the login screen.
          if (res.ok && !res.redirected) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(url.pathname, copy));
          }
          return res;
        })
        .catch(async () => {
          const c = await caches.open(CACHE);
          return (await c.match(url.pathname)) || (await c.match("/")) || Response.error();
        }),
    );
    return;
  }

  const isStatic =
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/manifest.webmanifest" ||
    url.pathname.startsWith("/apple-icon") ||
    url.pathname.startsWith("/icon");

  if (isStatic) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
  }
});
