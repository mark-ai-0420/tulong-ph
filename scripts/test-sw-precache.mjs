// Service worker precache checks. Runs public/sw.js in a VM with mocked fetch and caches.
// Usage: node scripts/test-sw-precache.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = fs.readFileSync(path.join(root, 'public/sw.js'), 'utf8');
const ORIGIN = 'https://tulongph.test';
const ENTRY = '/_next/static/chunks/entryaaaa.js';
const LAZY = '/_next/static/chunks/lazybbbbb.js';
const CSS = '/_next/static/chunks/stylecccc.css';

function makeResponse(body, { status = 200, type = 'basic', contentType = 'text/html', url = '' } = {}) {
  const res = {
    ok: status >= 200 && status < 300,
    status,
    type,
    url,
    headers: { get: (name) => (name.toLowerCase() === 'content-type' ? contentType : null) },
    clone: () => makeResponse(body, { status, type, contentType, url }),
    text: async () => body,
  };
  return res;
}

function createHarness({ failFirstEntryFetch = false } = {}) {
  const listeners = {};
  const stores = new Map();
  const fetchCounts = new Map();
  let skipped = false;
  const keyOf = (req) => new URL(typeof req === 'string' ? req : req.url, ORIGIN).href;
  const caches = {
    open: async (name) => {
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name);
      return {
        put: async (req, res) => { store.set(keyOf(req), res); },
        match: async (req) => store.get(keyOf(req)),
        keys: async () => [...store.keys()].map((url) => ({ url })),
      };
    },
    keys: async () => [...stores.keys()],
    delete: async (name) => stores.delete(name),
  };
  const html = '<html><head><link rel="stylesheet" href="' + CSS + '"><link rel="icon" href="/icon.svg?icon.abc.svg"></head>'
    + '<body><script src="' + ENTRY + '"></script></body></html>';
  const fetchMock = async (input) => {
    const url = new URL(typeof input === 'string' ? input : input.url, ORIGIN);
    const count = (fetchCounts.get(url.pathname) || 0) + 1;
    fetchCounts.set(url.pathname, count);
    if (url.pathname === ENTRY) {
      if (failFirstEntryFetch && count === 1) return makeResponse('unavailable', { status: 503, url: url.href, contentType: 'text/plain' });
      return makeResponse('Promise.all(["static/chunks/lazybbbbb.js"].map(load))', { url: url.href, contentType: 'application/javascript' });
    }
    if (url.pathname === LAZY) return makeResponse('// lazy tab chunk', { url: url.href, contentType: 'application/javascript' });
    if (url.pathname === CSS) return makeResponse('body{}', { url: url.href, contentType: 'text/css' });
    if (url.pathname === '/icon.svg') return makeResponse('<svg/>', { url: url.href, contentType: 'image/svg+xml' });
    return makeResponse(html, { url: url.href });
  };
  const self = {
    location: new URL(ORIGIN + '/sw.js'),
    addEventListener: (type, handler) => { listeners[type] = handler; },
    skipWaiting: async () => { skipped = true; },
    clients: { claim: async () => {} },
  };
  vm.runInNewContext(source, { self, caches, fetch: fetchMock, URL, Response, console, Error });
  const install = async () => {
    let pending;
    listeners.install({ waitUntil: (p) => { pending = p; } });
    await pending;
  };
  const staticPaths = () => [...(stores.get('tulongph-offline-static-v1') || new Map()).keys()].map((u) => new URL(u).pathname + new URL(u).search);
  return { install, staticPaths, fetchCounts, skipped: () => skipped };
}

// 1. Normal install precaches entry chunks, their on-demand dependencies, CSS and icons.
{
  const h = createHarness();
  await h.install();
  const cached = h.staticPaths();
  assert.ok(h.skipped(), 'worker activates after a complete precache');
  for (const asset of [ENTRY, LAZY, CSS, '/icon.svg?icon.abc.svg']) {
    assert.ok(cached.includes(asset), 'precached ' + asset + ' (got ' + cached.join(', ') + ')');
  }
  assert.equal(h.fetchCounts.get(ENTRY), 1, 'entry chunk is fetched once and reused for caching');
  console.log('PASS: install precaches entry chunks, on-demand dependencies, CSS and icons, fetching each chunk once');
}

// 2. A transient failure while discovering dependencies must fail the install,
//    even if a later request for the same chunk would succeed.
{
  const h = createHarness({ failFirstEntryFetch: true });
  await assert.rejects(h.install(), /Unable to precache/, 'install rejects when dependency discovery fails');
  assert.equal(h.skipped(), false, 'worker does not activate after a failed discovery');
  assert.ok(!h.staticPaths().includes(ENTRY) || h.staticPaths().includes(LAZY), 'no entry chunk cached without its on-demand dependency');
  console.log('PASS: a failed discovery fetch rejects the install instead of activating an incomplete offline shell');
}
