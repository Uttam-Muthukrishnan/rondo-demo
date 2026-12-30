// Rondo service worker: lets the app open with no signal.
// App files: straight from this device, so the app opens at once even on a slow connection. Each release has a new
// version below; its files are fetched together in the background and used from then on, never mixed with old ones.
// Everything else (tax rates, for example): network first, the saved copy when offline.
// Supabase API calls are never cached: the app's outbox handles offline saving.
// Its caches have their own names, so they never clear those of another app on the same address.
const SCOPE = self.registration.scope;
const FAMILY = "rondo-v";
const VERSION = "e904fedfe6"; // made from the contents of the files below by scripts/release.mjs
const CACHE = FAMILY + VERSION;
const SHELL = [
  "./",
  "api/v1/de/2026.json",
  "api/v1/de/2027.json",
  "api/v1/index.json",
  "api/v1/rules/de.json",
  "assets/app.ed53d00c29.css",
  "assets/app.f0fecab002.js",
  "assets/config.da94d0d33a.js",
  "assets/supabase.8596965fe9.js",
  "assets/theme.7a7de63b6e.js",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable.png",
  "icons/icon.svg",
  "icons/logo.svg",
  "index.html",
  "manifest.webmanifest",
];
const WORDS = [
  "assets/lang-ar.3e1a2ec445.json",
  "assets/lang-bn.88029a68a7.json",
  "assets/lang-es.6b2b68ca0f.json",
  "assets/lang-fa.b38ec40685.json",
  "assets/lang-fr.968a256051.json",
  "assets/lang-hi.301f549331.json",
  "assets/lang-id.afff8eabd6.json",
  "assets/lang-it.763b1229bc.json",
  "assets/lang-ja.6da9a1d114.json",
  "assets/lang-ko.a691f0bbec.json",
  "assets/lang-nl.bd38350ef5.json",
  "assets/lang-pl.5799589e00.json",
  "assets/lang-pt.302788f323.json",
  "assets/lang-ru.b2f10d7ba4.json",
  "assets/lang-sw.18f84a83f0.json",
  "assets/lang-ta.f4a8f63984.json",
  "assets/lang-te.342615d0bb.json",
  "assets/lang-th.1345469047.json",
  "assets/lang-tr.8c2f221adf.json",
  "assets/lang-uk.86d85e1273.json",
  "assets/lang-ur.fc3cff2441.json",
  "assets/lang-vi.640514dce2.json",
  "assets/lang-zh.bbfe94d3b6.json",
];
const EXTRA = [ // nice to have offline; a failure here must not stop install
  "legal.html",
];

// The texts of a language (WORDS) are only fetched when somebody uses it. A new version brings the ones used on this device
// along, so the app still opens in the same language without a connection.
const tongue = (u) => (/\/lang[/-](\w+)\./.exec("/" + u) || [])[1];
async function used() {
  const names = (await caches.keys()).filter((k) => k.startsWith(FAMILY) && k !== CACHE);
  const kept = await Promise.all(names.map(async (k) => (await (await caches.open(k)).keys()).map((r) => tongue(r.url))));
  return WORDS.filter((u) => kept.flat().includes(tongue(u)));
}

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    const fresh = (u) => new Request(u, { cache: "reload" }); // past the browser's own cache, which may be older
    await c.addAll(SHELL.map(fresh));
    await Promise.all([...EXTRA, ...(await used())].map((u) => c.add(fresh(u)).catch(() => {})));
    await self.skipWaiting();
  })());
});

// Tapping a notification brings the app to the front.
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const open = (await self.clients.matchAll({ type: "window" })).find((c) => c.url.startsWith(SCOPE));
    if (open) await open.focus(); else await self.clients.openWindow(SCOPE + "?do=money");
  })());
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith(FAMILY) && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

// Files that belong to a release. Tax rates (.json) are left out: they must be able to change between releases.
const PINNED = new Set([...[...SHELL, ...EXTRA].filter((u) => !u.endsWith(".json")), ...WORDS].map((u) => new URL(u, SCOPE).pathname));

const cacheable = (url) =>
  url.origin === self.location.origin;

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (!cacheable(url)) return; // Supabase and anything else: straight to network

  e.respondWith((async () => {
    if (PINNED.has(url.pathname)) {
      const hit = await (await caches.open(CACHE)).match(url.pathname, { ignoreSearch: true });
      if (hit) return hit;
    }
    try {
      const res = await fetch(req);
      if (res.ok || res.type === "opaque") {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
      }
      return res;
    } catch {
      const hit = await caches.match(req, { ignoreSearch: true });
      if (hit) return hit;
      if (req.mode === "navigate") return (await caches.match("index.html")) || Response.error();
      return Response.error();
    }
  })());
});
