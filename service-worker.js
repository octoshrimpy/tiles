const cachePrefix = 'zen32-'
const cacheName = `${cachePrefix}v0.25`

const filesToCache = [
  './',
  'service-worker.js',
  'main.js',
  'install-handler.js',
  'game.js',
  'config.json',
  'icon.png',
  'manifest.json',
  'index.html',
  'root.css',
  'cove.css',
  'classic/',
  'classic/?mode=zen',
  'classic/index.html',
  'classic/game.css',
  '3x4/',
  '3x4/index.html',
  '3x4/game.css',
  'https://cdnjs.cloudflare.com/ajax/libs/jquery/3.2.1/jquery.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jqueryui/1.12.1/jquery-ui.css',
  'https://cdnjs.cloudflare.com/ajax/libs/jqueryui/1.12.1/jquery-ui.js',
  'https://cdn.jsdelivr.net/npm/jquery-ui-touch-punch@0.2.3/jquery.ui.touch-punch.min.js',
]

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(cacheName)
      .then(cache => cache.addAll(filesToCache))
      .then(() => self.skipWaiting())
  )
})

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return

  event.respondWith(
    caches.match(event.request).then(response => response || fetch(event.request))
  )
})

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keyList => Promise.all(
        keyList.map(key => {
          const isOldZen32Cache = key === 'zen32' || key.startsWith(cachePrefix)
          return !isOldZen32Cache || key === cacheName || caches.delete(key)
        })
      ))
      .then(() => self.clients.claim())
  )
})
