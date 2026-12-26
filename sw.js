/* Tokdash service worker (minimal PWA install support).
 * Static-demo copy of src/tokdash/static/sw.js — the runtime server substitutes
 * __TOKDASH_CACHE_NAME__; here we bake in a literal version string instead. */

const BASE_PATH = new URL(self.location.href).searchParams.get("base") || "";
// Bumped with the shell it pre-caches, and cache.addAll only ever runs on install:
// v3 moved the demo onto static/vendor/, v4 the shell that opens on Elevated style, v7 the v2.8.6 shell and recap.
const CACHE_NAME = `tokdash-demo-v7${BASE_PATH ? `-${encodeURIComponent(BASE_PATH)}` : ""}`;

function appPath(path) {
  return `${BASE_PATH || ""}${path}`;
}

function localPath(pathname) {
  return BASE_PATH && pathname.startsWith(`${BASE_PATH}/`)
    ? pathname.slice(BASE_PATH.length)
    : pathname;
}

const CORE_ASSETS = [
  appPath("/"),
  appPath("/demo/"),
  appPath("/static/recap.html"),
  appPath("/static/js/recap-data.js"),
  appPath("/static/js/recap-i18n.js"),
  appPath("/static/js/recap-personal.js"),
  appPath("/static/js/recap-share.js"),
  BASE_PATH ? `${appPath("/manifest.webmanifest")}?base=${encodeURIComponent(BASE_PATH)}` : appPath("/manifest.webmanifest"),
  appPath("/static/landing.css"),
  appPath("/static/landing/base.css"),
  appPath("/static/landing/components.css"),
  appPath("/static/landing/sections.css"),
  appPath("/static/landing/motion.css"),
  appPath("/static/landing/companion.css"),
  appPath("/static/landing/lander.css"),
  appPath("/static/landing/chrome.js"),
  appPath("/static/landing/hero.js"),
  appPath("/static/landing/ticker.js"),
  appPath("/static/landing/scroll-effects.js"),
  appPath("/static/landing/reveal.js"),
  appPath("/static/landing/i18n.js"),
  appPath("/static/landing/scramble.js"),
  appPath("/static/landing/smooth-scroll.js"),
  appPath("/static/landing/ambient.js"),
  appPath("/static/landing/split-text.js"),
  appPath("/static/landing/lander.js"),
  appPath("/static/lenis.min.js"),
  appPath("/static/anime.min.js"),
  appPath("/static/icons/icon-192.png"),
  appPath("/static/icons/icon-512.png"),
  appPath("/static/vendor/tailwindcss-3.4.17.js"),
  appPath("/static/vendor/chart-4.4.0.umd.min.js"),
  appPath("/static/vendor/three-0.160.0.min.js"),
  appPath("/static/vendor/flatpickr-4.6.13.min.css"),
  appPath("/static/vendor/flatpickr-4.6.13.min.js"),
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  const url = new URL(event.request.url);
  // Added Tokdash servers are fetched directly by the page. Never intercept,
  // cache, or rewrite a cross-origin request from the multi-server client.
  if (url.origin !== self.location.origin) return;
  const path = localPath(url.pathname);

  // Avoid caching API requests.
  if (path.startsWith("/api/") || path === "/health") return;

  // Navigation: network-first, fall back to cached app shell.
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request).catch(async () => {
        const cached = await caches.match(event.request);
        if (cached) return cached;
        if (path.startsWith("/demo")) {
          const demoCached = await caches.match(appPath("/demo/"));
          if (demoCached) return demoCached;
        }
        return caches.match(appPath("/"));
      })
    );
    return;
  }

  // Static assets: prefer fresh network content after upgrades, fall back to
  // the most recent cached copy when offline.
  if (path.startsWith("/static/")) {
    event.respondWith(
      fetch(event.request)
        .then((resp) => {
          const copy = resp.clone();
          event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)));
          return resp;
        })
        .catch(() => caches.match(event.request))
    );
  }
});
