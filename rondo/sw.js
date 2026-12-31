// Rondo service worker: lets the app open with no signal.
// App files: straight from this device, so the app opens at once even on a slow connection. Each release has a new
// version below; its files are fetched together in the background and used from then on, never mixed with old ones.
// Everything else (tax rates, for example): network first, the saved copy when offline.
// Supabase API calls are never cached: the app's outbox handles offline saving.
// Its caches have their own names, so they never clear those of another app on the same address.
const SCOPE = self.registration.scope;
const FAMILY = "rondo-v";
const VERSION = "9311a04d95"; // made from the contents of the files below by scripts/release.mjs
const CACHE = FAMILY + VERSION;
const SHELL = [
  "./",
  "api/v1/de/2026.json",
  "api/v1/de/2027.json",
  "api/v1/index.json",
  "api/v1/rules/de.json",
  "assets/app.5f4fcaa2ae.js",
  "assets/app.89dc9e8780.css",
  "assets/config.da94d0d33a.js",
  "assets/supabase.8596965fe9.js",
  "assets/theme.0c9c933b92.js",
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
  "assets/lang-ar.5fafb113da.json",
  "assets/lang-bn.d42143dd07.json",
  "assets/lang-es.93db90106e.json",
  "assets/lang-fa.9a5acc34fb.json",
  "assets/lang-fr.0ae33067d4.json",
  "assets/lang-hi.9e100b99da.json",
  "assets/lang-id.b1a766c266.json",
  "assets/lang-it.62a1f58595.json",
  "assets/lang-ja.24ab94ce68.json",
  "assets/lang-ko.941f40f372.json",
  "assets/lang-nl.2f4313a59e.json",
  "assets/lang-pl.9a3c89f7e1.json",
  "assets/lang-pt.c1f206c743.json",
  "assets/lang-ru.66115944db.json",
  "assets/lang-sw.52eb71b39b.json",
  "assets/lang-ta.edcd67219c.json",
  "assets/lang-te.936cc39958.json",
  "assets/lang-th.07b8485c31.json",
  "assets/lang-tr.db4d0c0164.json",
  "assets/lang-uk.9f5b135c27.json",
  "assets/lang-ur.bebd74c310.json",
  "assets/lang-vi.8d608d21d6.json",
  "assets/lang-zh.f92486d54f.json",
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
