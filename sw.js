/* Service Worker: запуск без сети и обновление версии.
   v39.2. Файлы сайта — один набор одной версии. При установке новой версии service worker скачивает ВСЕ файлы сразу, проверяет, что index.html и app.js именно этой версии, и только потом включается.
   Страница открывается из этого набора сразу, сеть при запуске не ждём. Раньше было «сначала сеть»: при слабой связи index.html мог прийти новый, а app.js — старый
   (красная плашка «Файлы сайта разных версий»), или app.js не приходил вовсе, и экран оставался пустым, хотя файлы лежали на телефоне.
   Новая версия: браузер сверяет этот файл при каждом запуске; набор докачался — приложению уходит сообщение { ver }, и оно перезапускается само, если ничего не начато (app.js, verNow).
   Поэтому при выпуске C, <meta name="ver"> и VER меняются ВМЕСТЕ: не совпали — новая версия не установится, у всех останется прежняя.
   Фото товаров (папка img/) — в отдельном кэше IMG без версии в имени: выпуск его не стирает. Фото отдаётся из кэша сразу, в фоне обновляется (v36.3).
   Кэш фото при выпуске чистится от полноразмерных оригиналов: показываются лёгкие копии img/t/ и img/z/ (WebP). */
const C = 'ab-v39-2', IMG = 'ab-img', V = C.slice(4).replace('-', '.');
const A = ['./', 'index.html', 'styles.css', 'app.js', 'logo.jpg', 'favicon.ico', 'favicon-32.png', 'manifest.webmanifest',
  'fonts/onest-cyrillic.woff2', 'fonts/onest-latin.woff2', 'fonts/onest-latin-ext.woff2', 'fonts/onest-cyrillic-ext.woff2'];   // иконки установки (icon-*.png) в кэш не кладём: нужны только при установке на экран, их берёт сам браузер
const ROOT = new URL('./', self.location.href).pathname, SHELL = new Set(A.map(u => new URL(u, self.location.href).pathname));
async function fill() {   // скачать весь набор, проверить версию и только потом записать: не сошлось или не докачалось — прежний набор остаётся как был
  const L = await Promise.all(A.map(async u => { const x = await fetch(new Request(u, { cache: 'reload' })); if (!x.ok) throw new Error(u + ': ' + x.status); return [u, x] }));
  const t = u => L.find(x => x[0] == u)[1].clone().text(), [h, j] = [await t('index.html'), await t('app.js')];
  if (!h.includes('<meta name="ver" content="' + V + '">') || !j.includes("const VER = '" + V + "'")) throw new Error('файлы сайта другой версии: ждали ' + V);
  const c = await caches.open(C); await Promise.all(L.map(([u, x]) => c.put(u, x)));
}
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(fill()) });
self.addEventListener('activate', e => e.waitUntil((async () => {   // удаляем кэши старых версий сайта; кэш фото оставляем, но убираем из него старые полноразмерные оригиналы
  try { await Promise.all((await caches.keys()).filter(k => k != C && k != IMG).map(k => caches.delete(k)));
    const c = await caches.open(IMG); await Promise.all((await c.keys()).filter(r => /\/img\/[^/]+\.(jpe?g|png)$/i.test(new URL(r.url).pathname)).map(r => c.delete(r))) } catch (_) {}
  await self.clients.claim(); (await self.clients.matchAll({ type: 'window' })).forEach(w => w.postMessage({ ver: V }));
})()));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method != 'GET' || u.origin != self.location.origin) return;   // чужие домены (Google) не трогаем
  if (/\/img\//.test(u.pathname)) {                                    // фото: из кэша сразу, обновление в фоне
    e.respondWith(caches.open(IMG).then(c => c.match(r).then(m => {
      const net = fetch(r).then(x => { if (x.ok) { const k = x.clone(); e.waitUntil(c.put(r, k)) } return x });
      if (m) { e.waitUntil(net.catch(() => {})); return m }
      return net.catch(() => Response.error());
    })));
    return;
  }
  const page = r.mode == 'navigate' && (u.pathname == ROOT || u.pathname == ROOT + 'index.html'), key = page ? 'index.html' : SHELL.has(u.pathname) ? u.pathname : '';
  if (key) return e.respondWith(caches.open(C).then(c => c.match(key)).then(m => {   // файл сайта: из набора этой версии
    if (m) return m; if (page) e.waitUntil(fill().catch(() => {}));                    // набор стёрт системой — берём из сети и собираем его заново
    return fetch(r).catch(() => Response.error()) }));
  e.respondWith(fetch(r).catch(() => (r.mode == 'navigate' ? caches.open(C).then(c => c.match('index.html')) : Promise.resolve(null)).then(m => m || Response.error())));   // остальное (diag.js, иконки) — сеть
});
