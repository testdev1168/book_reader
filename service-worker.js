const CACHE_PREFIX = 'book-reader-';
const CACHE_NAME = `${CACHE_PREFIX}v6`;
const NETWORK_TIMEOUT_MS = 5000;
const OCR_NETWORK_TIMEOUT_MS = 60000;
const APP_SHELL = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './lib/book-utils.js',
  './lib/db.js',
  './lib/pdf-text.js',
  './lib/pdf.js',
  './lib/ocr-pages.js',
  './lib/pdf-ocr.js',
  './vendor/pdfjs/pdf.mjs',
  './vendor/pdfjs/pdf.worker.mjs',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    const previousCaches = keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME);
    await Promise.all(previousCaches.map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

async function fetchWithTimeout(request, timeoutMs) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(request, { signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  event.respondWith((async () => {
    let response;
    try {
      const timeoutMs = url.pathname.includes('/vendor/tesseract/') ? OCR_NETWORK_TIMEOUT_MS : NETWORK_TIMEOUT_MS;
      response = await fetchWithTimeout(request, timeoutMs);
    } catch {
      response = null;
    }

    if (response) {
      if (response.status === 200 && !request.headers.has('range')) {
        try {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        } catch {}
      }
      return response;
    }

    const cached = await caches.match(request);
    if (cached) {
      return cached;
    }
    if (request.mode === 'navigate') {
      const fallback = await caches.match('./index.html');
      if (fallback) {
        return fallback;
      }
    }
    return Response.error();
  })());
});
