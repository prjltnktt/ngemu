/* Static-host worker for Ngemu.
   Paths are resolved from this file, so the same build works at
   username.github.io/ and username.github.io/repo/.
   ?coi=1 adds COOP + COEP credentialless. GitHub Pages cannot set those
   headers itself; credentialless keeps third-party scripts loadable while
   still allowing SharedArrayBuffer where the browser supports it. */
const CACHE = "ngemu-v4";
const COI = new URL(self.location.href).searchParams.get("coi") === "1";
const FILES = [
  "assets/index-Bjhx5kRu.js",
  "assets/index.esm-YFtJxZnG.js",
  "assets/jszip.min-ntJUI9q1.js",
  "assets/nostalgist-Di2Q385O.js",
  "assets/outfit-latin-400-normal-C9W5K76E.woff2",
  "assets/outfit-latin-500-normal-B4qcjdHo.woff2",
  "assets/outfit-latin-600-normal-CKIE8OL8.woff2",
  "assets/play._gameId-C2JAPi-2.js",
  "assets/rom-CAc265X_.js",
  "assets/routes-DFQNEMb1.js",
  "assets/styles-DttMKj5T.css",
  "index.html",
  "favicon.svg",
  "manifest.webmanifest",
  "404.html",
  "demo/signal.nes",
  "cores/fceumm_libretro.js",
  "cores/fceumm_libretro.wasm",
  "cores/snes9x_libretro.js",
  "cores/snes9x_libretro.wasm",
  "cores/gambatte_libretro.js",
  "cores/gambatte_libretro.wasm",
  "cores/mgba_libretro.js",
  "cores/mgba_libretro.wasm",
  "cores/pcsx_rearmed_libretro.js",
  "cores/pcsx_rearmed_libretro.wasm",
];

function fileUrl(path) {
  return new URL(path, self.location.href);
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then(async (cache) => {
        await Promise.all(
          FILES.map(async (file) => {
            try {
              const url = fileUrl(file);
              const response = await fetch(url);
              if (response.ok) await cache.put(url, response);
            } catch {
              /* a missing optional file must not block the worker */
            }
          }),
        );
      })
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith("ngemu-") && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

function isolated(response) {
  if (!COI) return response;
  const headers = new Headers(response.headers);
  headers.set("Cross-Origin-Opener-Policy", "same-origin");
  headers.set("Cross-Origin-Embedder-Policy", "credentialless");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(CACHE);
    cache.put(request, response.clone());
  }
  return response;
}

async function networkFirst(request) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE);
      cache.put(request, response.clone());
    }
    return isolated(response);
  } catch (error) {
    const cached = (await caches.match(request)) || (await caches.match(fileUrl("index.html")));
    if (cached) return isolated(cached);
    throw error;
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes("/cores/") || url.pathname.includes("/demo/") || url.pathname.includes("/assets/")) {
    event.respondWith(cacheFirst(request));
    return;
  }
  if (request.mode === "navigate") event.respondWith(networkFirst(request));
});
