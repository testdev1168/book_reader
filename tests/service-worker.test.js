import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../service-worker.js', import.meta.url), 'utf8');
const WORKER_URL = 'https://example.test/book_reader/service-worker.js';
const ORIGIN = 'https://example.test';

function createRequest(path, mode = 'same-origin') {
  return {
    url: new URL(path, WORKER_URL).href,
    method: 'GET',
    mode,
    headers: new Headers(),
  };
}

function createHarness({ fetchImpl, cacheKeys = [], windowUrls = [], setTimeoutImpl, clearTimeoutImpl } = {}) {
  const listeners = {};
  const store = new Map();
  const deleted = [];
  const navigated = [];
  let claimed = false;
  const keyOf = (input) => typeof input === 'string' ? new URL(input, WORKER_URL).href : input.url;
  const cache = {
    addAll: async () => {},
    put: async (input, response) => {
      store.set(keyOf(input), response);
    },
  };
  const caches = {
    open: async () => cache,
    keys: async () => [...cacheKeys],
    delete: async (key) => {
      deleted.push(key);
      return true;
    },
    match: async (input) => store.get(keyOf(input))?.clone(),
  };
  const windows = windowUrls.map((url) => ({
    url,
    navigate: async (target) => {
      navigated.push(target);
    },
  }));
  const self = {
    location: { origin: ORIGIN },
    clients: {
      claim: async () => {
        claimed = true;
      },
      matchAll: async () => windows,
    },
    addEventListener: (type, listener) => {
      listeners[type] = listener;
    },
    skipWaiting: async () => {},
  };

  vm.runInNewContext(source, {
    self,
    caches,
    fetch: fetchImpl || (async () => new Response('network', { status: 200 })),
    URL,
    Response,
    Headers,
    AbortController,
    setTimeout: setTimeoutImpl || setTimeout,
    clearTimeout: clearTimeoutImpl || clearTimeout,
  });

  return {
    listeners,
    store,
    deleted,
    navigated,
    get claimed() {
      return claimed;
    },
  };
}

async function dispatchFetch(harness, request) {
  let responsePromise;
  harness.listeners.fetch({
    request,
    respondWith: (promise) => {
      responsePromise = promise;
    },
  });
  assert.ok(responsePromise);
  return responsePromise;
}

async function dispatchActivate(harness) {
  let activatePromise;
  harness.listeners.activate({
    waitUntil: (promise) => {
      activatePromise = promise;
    },
  });
  assert.ok(activatePromise);
  await activatePromise;
}

test('fetch prefers fresh network content over an old cached script', async () => {
  const harness = createHarness({
    fetchImpl: async () => new Response('new script', { status: 200 }),
  });
  const request = createRequest('./app.js');
  harness.store.set(request.url, new Response('old script', { status: 200 }));

  const response = await dispatchFetch(harness, request);
  assert.equal(await response.text(), 'new script');
  assert.equal(await harness.store.get(request.url).text(), 'new script');
});

test('fetch falls back to cached content when offline', async () => {
  const harness = createHarness({
    fetchImpl: async () => {
      throw new Error('offline');
    },
  });
  const request = createRequest('./app.js');
  harness.store.set(request.url, new Response('cached script', { status: 200 }));

  const response = await dispatchFetch(harness, request);
  assert.equal(await response.text(), 'cached script');
});

test('navigation falls back to the cached app shell when offline', async () => {
  const harness = createHarness({
    fetchImpl: async () => {
      throw new Error('offline');
    },
  });
  const request = createRequest('./', 'navigate');
  const shellUrl = new URL('./index.html', WORKER_URL).href;
  harness.store.set(shellUrl, new Response('offline app', { status: 200 }));

  const response = await dispatchFetch(harness, request);
  assert.equal(await response.text(), 'offline app');
});

test('fetch falls back to cache when the network exceeds the timeout', async () => {
  let abortRequest;
  let timeoutMs;
  const harness = createHarness({
    setTimeoutImpl: (callback, delay) => {
      abortRequest = callback;
      timeoutMs = delay;
      return 1;
    },
    clearTimeoutImpl: () => {},
    fetchImpl: (request, options) => new Promise((resolve, reject) => {
      options.signal.addEventListener('abort', () => reject(new Error('aborted')));
      abortRequest();
    }),
  });
  const request = createRequest('./', 'navigate');
  harness.store.set(request.url, new Response('cached after timeout', { status: 200 }));

  const response = await dispatchFetch(harness, request);
  assert.equal(await response.text(), 'cached after timeout');
  assert.equal(timeoutMs, 5000);
});

test('OCR runtime requests use the longer network timeout', async () => {
  let abortRequest;
  let timeoutMs;
  const harness = createHarness({
    setTimeoutImpl: (callback, delay) => {
      abortRequest = callback;
      timeoutMs = delay;
      return 1;
    },
    clearTimeoutImpl: () => {},
    fetchImpl: (request, options) => new Promise((resolve, reject) => {
      options.signal.addEventListener('abort', () => reject(new Error('aborted')));
      abortRequest();
    }),
  });
  const request = createRequest('./vendor/tesseract/worker.min.js');
  harness.store.set(request.url, new Response('cached OCR worker', { status: 200 }));

  const response = await dispatchFetch(harness, request);
  assert.equal(await response.text(), 'cached OCR worker');
  assert.equal(timeoutMs, 60000);
});

test('activation removes only old app caches without reloading open windows', async () => {
  const url = 'https://example.test/book_reader/';
  const harness = createHarness({
    cacheKeys: ['book-reader-v4', 'another-app-v1', 'book-reader-v5'],
    windowUrls: [url],
  });

  await dispatchActivate(harness);
  assert.deepEqual(harness.deleted, ['book-reader-v4']);
  assert.equal(harness.claimed, true);
  assert.deepEqual(harness.navigated, []);
});

test('first activation does not reload windows or delete unrelated caches', async () => {
  const harness = createHarness({
    cacheKeys: ['another-app-v1', 'book-reader-v5'],
    windowUrls: ['https://example.test/book_reader/'],
  });

  await dispatchActivate(harness);
  assert.deepEqual(harness.deleted, []);
  assert.deepEqual(harness.navigated, []);
  assert.equal(harness.claimed, true);
});
