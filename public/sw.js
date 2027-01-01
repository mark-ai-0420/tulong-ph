const SHELL_CACHE = 'tulongph-offline-shell-v1';
const STATIC_CACHE = 'tulongph-offline-static-v1';
const APP_CACHE_PREFIX = 'tulongph-offline-';
const SHELL_ROUTES = ['/', '/edukasyon', '/manggagawa', '/privacy', '/install'];
const STATIC_PREFIX = '/_next/static/';
// Turbopack chunk names are base32-like hashes that may contain no '-' or '_',
// so match the hash itself (letters, digits, '-' and '_') followed by the extension.
const HASHED_ASSET = /\/[0-9a-z_-]{8,}\.[a-z0-9]+$/i;
// Favicon, app icon and manifest links carry a version query, so they are not hashed
// static assets. Precache them too, otherwise offline reloads log failed icon requests.
const PUBLIC_ICON_PATHS = ['/favicon.ico', '/icon.svg', '/apple-icon.png', '/manifest.webmanifest'];
let clearRequestedDuringInstall = false;

function isPublicIcon(url) {
  return url.origin === self.location.origin && PUBLIC_ICON_PATHS.includes(url.pathname);
}

function publicIconsFromHtml(html) {
  const icons = new Set();
  for (const match of html.matchAll(/(?:src|href)=["']([^"']+)["']/gi)) {
    try {
      const url = new URL(match[1].replace(/&amp;/g, '&'), self.location.origin);
      if (isPublicIcon(url)) icons.add(url.href);
    } catch {
      // Ignore malformed or non-URL attributes.
    }
  }
  return [...icons];
}

function isPublicHtmlResponse(response, requestedUrl) {
  if (!response.ok || response.type !== 'basic') return false;
  if (!/^text\/html(?:;|$)/i.test(response.headers.get('content-type') ?? '')) return false;
  const finalUrl = response.url ? new URL(response.url) : requestedUrl;
  if (finalUrl.origin !== self.location.origin) return false;
  const cacheControl = response.headers.get('cache-control') ?? '';
  return !/(?:^|,)\s*(?:private|no-store)(?:\s|,|$)/i.test(cacheControl);
}

function isHashedStaticAsset(url) {
  return url.origin === self.location.origin
    && url.pathname.startsWith(STATIC_PREFIX)
    && url.search === ''
    && HASHED_ASSET.test(url.pathname);
}

function staticAssetsFromHtml(html) {
  const assets = new Set();
  const attributes = /(?:src|href)=["']([^"']+)["']/gi;
  for (const match of html.matchAll(attributes)) {
    try {
      const url = new URL(match[1], self.location.origin);
      if (isHashedStaticAsset(url)) assets.add(url.href);
    } catch {
      // Ignore malformed or non-URL attributes.
    }
  }
  return [...assets];
}

async function fetchPublicShell(url) {
  return fetch(url.href, {
    method: 'GET',
    credentials: 'omit',
    cache: 'no-store',
    headers: { accept: 'text/html' },
  });
}

function staticAssetsFromScript(source) {
  const assets = new Set();
  for (const match of source.matchAll(/["']static\/(chunks|media)\/([0-9a-z_.-]+\.[a-z0-9]+)["']/gi)) {
    const url = new URL(STATIC_PREFIX + match[1] + '/' + match[2], self.location.origin);
    if (isHashedStaticAsset(url)) assets.add(url.href);
  }
  return [...assets];
}

async function fetchStaticAsset(assetUrl) {
  const url = new URL(assetUrl);
  const response = await fetch(url.href, { method: 'GET', credentials: 'omit', cache: 'no-store' });
  if (!response.ok || response.type !== 'basic' || new URL(response.url || url.href).origin !== self.location.origin) {
    throw new Error('Unable to precache a static app asset.');
  }
  return response;
}

async function precacheStaticAsset(assetUrl, cache) {
  if (clearRequestedDuringInstall) return;
  if (await cache.match(assetUrl)) return;
  const response = await fetchStaticAsset(assetUrl);
  if (!clearRequestedDuringInstall) await cache.put(assetUrl, response);
}

self.addEventListener('install', event => {
  clearRequestedDuringInstall = false;
  event.waitUntil((async () => {
    const shellCache = await caches.open(SHELL_CACHE);
    const staticCache = await caches.open(STATIC_CACHE);
    const pages = await Promise.all(SHELL_ROUTES.map(async route => {
      const url = new URL(route, self.location.origin);
      const response = await fetchPublicShell(url);
      if (!isPublicHtmlResponse(response, url)) throw new Error('Unable to precache a public app route.');
      if (!clearRequestedDuringInstall) await shellCache.put(url.href, response.clone());
      return response.text();
    }));
    const assets = new Set([...pages.flatMap(staticAssetsFromHtml), ...pages.flatMap(publicIconsFromHtml)]);
    // Tabs and PDF tools that load on demand are referenced only from other chunks
    // ("static/chunks/<hash>.js"), not from the HTML. Follow those references so the
    // offline shell can still open them.
    const pending = [...assets];
    while (pending.length > 0) {
      const assetUrl = pending.pop();
      if (!new URL(assetUrl).pathname.endsWith('.js')) continue;
      // The same successful response is cached, so a chunk is never fetched twice and a
      // failed discovery fails the install instead of activating an incomplete offline shell.
      try {
        const response = await fetchStaticAsset(assetUrl);
        if (!clearRequestedDuringInstall) await staticCache.put(assetUrl, response.clone());
        for (const referenced of staticAssetsFromScript(await response.text())) {
          if (!assets.has(referenced)) {
            assets.add(referenced);
            pending.push(referenced);
          }
        }
      } catch (error) {
        throw new Error('Unable to precache an on-demand app asset.', { cause: error });
      }
    }
    await Promise.all([...assets].map(assetUrl => precacheStaticAsset(assetUrl, staticCache)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const oldCaches = (await caches.keys()).filter(name => name.startsWith(APP_CACHE_PREFIX) && name !== SHELL_CACHE && name !== STATIC_CACHE);
    await Promise.all(oldCaches.map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data !== 'CLEAR_CACHE') return;
  if (self.registration.installing?.scriptURL === self.location.href) clearRequestedDuringInstall = true;
  const reply = event.ports[0];
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.map(name => caches.delete(name)));
    reply?.postMessage('CACHE_CLEARED');
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate' && url.search === '' && SHELL_ROUTES.includes(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(SHELL_CACHE);
      try {
        const response = await fetchPublicShell(url);
        if (isPublicHtmlResponse(response, url)) await cache.put(url.href, response.clone());
        return response;
      } catch {
        return await cache.match(url.href) ?? Response.error();
      }
    })());
    return;
  }

  if (isHashedStaticAsset(url) || isPublicIcon(url)) {
    event.respondWith((async () => {
      const cache = await caches.open(STATIC_CACHE);
      const cached = await cache.match(url.href);
      if (cached) return cached;
      const response = await fetch(url.href, { method: 'GET', credentials: 'omit', cache: 'no-store' });
      if (response.ok && response.type === 'basic') await cache.put(url.href, response.clone());
      return response;
    })());
  }
});
