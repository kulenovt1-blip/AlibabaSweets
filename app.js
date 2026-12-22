/* ============ 1. НАСТРОЙКИ (меняйте только здесь) ============ */
const CFG = {
  SHEET_CSV: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQGyNVUyAyeZVoafaazZmZEQbtmmcyqXV5AJBYxhq1_4SELUbFuujtEr9XHfp9XCLktXud9Sc2Czmf_/pub?gid=928244906&single=true&output=csv',                 // ← ссылка на опубликованный CSV Google Таблицы (см. README.md)
  OPERATOR: '77474331973',       // запасной номер WhatsApp (если лист «Получатели» пуст): код страны + номер, без + и пробелов
  CITIES: ['Петропавловск', 'Астана', 'Костанай'],
  PRICE_MODE: 'vat',             // режим цен по умолчанию: 'vat' — с НДС, 'net' — без НДС
  SHOW_VAT_LABEL: true,          // пометка «(с НДС)» / «(без НДС)» в последней строке заявки; false — убрать
  API_URL: 'https://script.google.com/macros/s/AKfycbzXofkvdmGY2lXE5ZeBuU0GLGrXcBDRx1L_UPLA3VAFO5o1qG2cy3WwjEQQQGGm49OV/exec',                   // ссылка на веб-приложение Apps Script (см. README); пусто = без общей базы
  UNDO_HOURS: 24,                // сколько часов удалённую заявку можно вернуть
  EDIT_HOURS: 24                 // сколько часов после создания заявку можно изменить
};   // общего ключа здесь больше нет: доступ к базе — по личному входу (профиль и пароль), см. README.md
// Тестовая среда. Если приложение открыто с этого же компьютера (localhost), оно работает с КОПИЕЙ таблицы и отдельным развёртыванием Apps Script,
// а не с рабочими. На опубликованном сайте действуют только адреса из CFG выше.
const TEST_ENV = /^(localhost|127\.0\.0\.1)$/.test(String(location.hostname || '')) ? { SHEET_CSV: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vTIyYRGjBceUKexFyQT_w4lRQh1VfavdDR1pkNM0HMyZSqWTDxdufYS6lVdHodTf3f6QFgqNQMojm2O/pub?gid=928244906&single=true&output=csv', API_URL: 'https://script.google.com/macros/s/AKfycbwjrrtzTb9DpRo7fTGUmvLigV3tGj8RTU2ufwtJ3DhxV74xZQmGNRQOJ_5dC_qRKV9Y/exec' } : null;
if (TEST_ENV) Object.assign(CFG, TEST_ENV);
// Колонки таблицы: категория | название | граммовка | цена без НДС | цена с НДС | единица (шт/кг/кор) | фото
const DEMO = [['Финики','Финики FINDI caramel','150г','1704','1976','шт',''],['Мармелад','Кубик Манго','200г','500','600','шт',''],
  ['Орехи','Грецкий орех','1кг','4200','4872','кг','']];

/* ============ 2. ХЕЛПЕРЫ И СОСТОЯНИЕ ============ */
/* Версия сборки: должна совпадать с <meta name="ver"> в index.html. Если файлы на хостинге разных версий — покажем красную плашку. */
const VER = '40.0';
const NEED = 36;   // нужная версия Code.gs на сервере
{ const m = document.querySelector('meta[name=ver]');
  if (!m || m.content != VER) document.body.insertAdjacentHTML('afterbegin', '<div style="background:#C82B27;color:#fff;padding:12px;font-weight:800">Файлы сайта разных версий. Загрузите ВСЕ файлы из архива заново (index.html, styles.css, app.js, sw.js) и обновите страницу дважды.</div>') }
const IC = { folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  sliders: '<path d="M4 6h8M18 6h2M4 12h2M12 12h8M4 18h10M20 18h0"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>', search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  cart: '<path d="M3 4h2l2.4 11h10.2L20 8H6.2"/><circle cx="9" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/>', send: '<path d="M21 3L10 14M21 3l-7 18-4-7-7-4z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>', save: '<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v6h7V3M8 21v-7h8v7"/>',
  check: '<path d="M5 12l5 5 9-10"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', back: '<path d="M15 6l-6 6 6 6"/>', chev: '<path d="M9 6l6 6-6 6"/>', arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', lock: '<path d="M6 11h12v10H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3"/>', down2: '<path d="M6 9l6 6 6-6"/>', up2: '<path d="M6 15l6-6 6 6"/>', nav: '<path d="M3 11l18-8-8 18-2-8-8-2z"/>', cal: '<path d="M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM4 10h16M8 3v4M16 3v4"/>', tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="7.5" r="1"/>', list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>', bag: '<path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>', plus: '<path d="M12 5v14M5 12h14"/>', undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  store: '<path d="M4 9l1.5-5h13L20 9M4 9v11h16V9M4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0A2.7 2.7 0 0 0 20 9M9.5 20v-5h5v5"/>', star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.8 6.8 19.6l1-5.8L3.5 9.7l5.9-.9z"/>',
  down: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', up: '<path d="M12 16V5M7 9l5-5 5 5M5 20h14"/>', phone: '<path d="M6 3h4l2 5-2.5 1.5a11 11 0 0 0 5 5L16 12l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 4 6a2 2 0 0 1 2-3z"/>',
  pin: '<path d="M12 21s-7-6.1-7-11a7 7 0 0 1 14 0c0 4.9-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>', grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', eyeoff: '<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3 3.9M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/>' };
const ico = (n, s = 18) => `<svg class="i" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;   // линейные иконки вместо эмодзи
{ const q = (k, h) => { const e = document.querySelector(k); if (e) e.innerHTML = h };
  q('#ic-route', ico('pin', 24)); q('#ic-main', ico('bag', 24)); q('#ic-hist', ico('clock', 24)); q('#drbi', ico('user', 24)); q('#clr', ico('trash', 20)); q('.si', ico('search', 18)) }
const ghost = new Proxy(function () {}, { get: (t, k) => k == Symbol.toPrimitive ? () => '' : ghost, set: () => true, apply: () => ghost });   // заглушка вместо отсутствующего элемента — страница не падает целиком
const $ = s => document.querySelector(s) || ghost;
/* v39.2. Приложение открыто дважды (значок и вкладка): память телефона у окон общая, а очередь отправки каждое окно держит у себя — и одно стирало неотправленные заявки другого.
   Работает только окно, открытое последним: его номер лежит в ключе win. Остальные ничего не записывают и не отправляют и предлагают «Продолжить здесь» (перезапуск) */
const WIN = Date.now().toString(36) + Math.random().toString(36).slice(2, 8); let winOff = false, winChk = true;
if (document.prerendering === true) { winOff = true; document.addEventListener('prerenderingchange', () => location.reload(), { once: true }) }   // Chrome готовит страницу заранее, её ещё никто не видит: рабочее место у открытого окна не забираем
else try { localStorage.setItem('win', WIN) } catch (_) { winChk = false }
function winOk() { // это окно рабочее?
  if (winOff) return false; if (!winChk || localStorage.getItem('win') === WIN) return true;
  winOff = true; winShow(); return false }
function winShow() { const d = document.createElement('div'); d.id = 'winx'; if (d.setAttribute) d.setAttribute('role', 'alertdialog');
  d.innerHTML = '<div class="winb"><b>Приложение открыто в другом окне</b><p>Здесь оно остановлено, чтобы заявки не потерялись. Работайте в том окне или продолжите здесь.</p><button class="send" data-a="winre">Продолжить здесь</button></div>'; document.body.appendChild(d) }
const LSrm = k => { if (winOk()) localStorage.removeItem(k) };
const LS = (k, v) => { if (v !== undefined) return winOk() ? localStorage.setItem(k, JSON.stringify(v)) : undefined; try { return JSON.parse(localStorage.getItem(k) || 'null') } catch (e) { return null } };   // битые сохранённые данные не должны ронять приложение
const esc = s => String(s == null ? '' : s).replace(/[&<>"'`]/g, c => '&#' + c.charCodeAt(0) + ';');   // для текста и для значений атрибутов в кавычках (включая одинарные)
const mk = n => { try { if (!performance.getEntriesByName(n).length) performance.mark(n) } catch (_) {} };   // v36.5: метки времени запуска для диагностики (первая отметка каждого имени; почти бесплатно)
const nz = v => { const x = typeof v == 'number' ? v : parseFloat(v); return Number.isFinite(x) ? x : 0 };   // число для вывода и расчётов: всё, что числом не является, становится 0 и в разметку не попадает
const cleanCart = c => { const o = {}; if (c && typeof c == 'object' && !Array.isArray(c)) Object.keys(c).forEach(k => { const x = c[k]; if (x && typeof x == 'object' && nz(x.q) > 0) { o[k] = { q: nz(x.q) }; if (x.p != null) o[k].p = nz(x.p) } }); return o };
function safeO(x) { // заявка из хранилища, файла или с сервера: числа — числами, строки — строками. Данным не доверяем, откуда бы они ни пришли
  if (!x || typeof x != 'object' || Array.isArray(x)) return null;
  const t = v => v == null ? '' : String(v), h = x.h && typeof x.h == 'object' ? x.h : {}, rc = x.rc && typeof x.rc == 'object' ? x.rc : null;
  const o = { ...x, id: t(x.id), ts: nz(x.ts), ed: nz(x.ed), del: nz(x.del), dby: t(x.dby), trader: t(x.trader), sum: nz(x.sum), disc: nz(x.disc), m: x.m == 'vat' || x.m == 'net' ? x.m : '', text: t(x.text),
    h: { d: t(h.d), c: t(h.c), s: t(h.s), a: t(h.a), sid: t(h.sid) }, cart: cleanCart(x.cart), rc: rc ? { n: t(rc.n), p: t(rc.p) } : null };
  if (Array.isArray(x.items)) o.items = x.items.filter(i => i && typeof i == 'object').map(i => ({ n: t(i.n), g: t(i.g), u: t(i.u), q: nz(i.q), p: nz(i.p), o: nz(i.o == null ? i.p : i.o), ...(i.nr ? { nr: 1 } : {}) })); else delete o.items;
  if (o.m == 'vat' && x.rt) o.rt = 1; else delete o.rt;   // v38: ретро — только с НДС
  return o;
}
const safeL = l => (Array.isArray(l) ? l : []).map(safeO).filter(Boolean);
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const num = v => parseFloat(String(v).replace(/[^\d.,-]/g, '').replace(',', '.')) || 0; // «1 500 ₸» → 1500
const qf = n => String(+nz(n).toFixed(2)).replace('.', ',');   // v38.3: количество показываем с запятой («2,5кг»), ввод запятой и точки понимает num()
// Суммы на экране — с разделителем разрядов (48 210 ₸). Только для показа: текст заявки в WhatsApp и CSV остаются без разделителей (строгий формат для оператора)
const fm = n => { const x = nz(n), [i, d] = String(Math.abs(x)).split('.'); return (x < 0 ? '−' : '') + i.replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0') + (d ? ',' + d : '') };
const tg = n => fm(n) + '\u00A0₸';
const fd = d => d ? +d.slice(8) + '.' + +d.slice(5, 7) : '';
const wdOf = (d, f) => d ? new Date(d + 'T12:00:00').toLocaleDateString('ru', { weekday: f || 'short' }) : '';   // день недели даты «2026-10-16»
const fdw = d => d ? d.split('-').reverse().join('.') + ', ' + wdOf(d, 'long') : '';   // 2026-10-15 → 15.10.2026, четверг           // 2026-10-09 → 9.10
// Дата поставки: по умолчанию ближайшая пятница ПОСЛЕ времени заявки (фирма возит по пятницам; заявка в пятницу — на следующую). v34: от времени заявки, а не от сегодня
const locIso = t => { const d = new Date(t), z = k => String(k).padStart(2, '0'); return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) };   // местная дата «2026-10-16»
const nextFri = (t = Date.now()) => { const d = new Date(t); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + ((5 - d.getDay() + 7) % 7 || 7)); return locIso(d.getTime()) };   // вт 06.10 → пт 09.10; пт 09.10 → пт 16.10
const ordT = () => H.t > 0 && H.t <= Date.now() ? H.t : Date.now();   // время заявки: указанное вручную («Время заявки») или «сейчас»
const minD = () => locIso(Date.now() - 60 * 864e5);                     // вручную дату поставки можно выбрать не раньше 60 дней назад
const fixDate = () => { if (!H.d || !H.dm) { H.d = nextFri(ordT()); H.dm = 0 } };   // dm=1 — дату выбрали вручную (её не трогаем, даже если прошла: спросим при отправке)
/* v39.2. Время, дата поставки и «от имени» относятся только к одной заявке. Правка, черновик и очистка сбрасывают их вместе с товарами:
   раньше они оставались, и следующая, новая заявка молча получала чужую дату, время и торгового */
const endOrd = () => { eo = ''; eob = null; H.as = ''; asOpen = false; H.t = 0; H.dm = 0; fixDate() };
// v39.2: приложение могли не закрывать со вчерашнего дня. Автоматическую дату поставки пересчитываем при возврате и перед отправкой (первая заявка в пятницу уходила «на сегодня»). true — дата сменилась
function dayRoll() { if (eo || H.dm) return false; const d0 = H.d; fixDate(); if (H.d == d0) return false; save(); fill(); bar(); if (view == 'cart') cartView(); return true }
function pickD(v) { // v34: ручной выбор даты поставки. Пусто — снова автоматически; раньше 60 дней или раньше дня заявки — не принимаем, прежняя дата остаётся
  if (!v) { H.dm = 0; fixDate(); return }
  if (v < minD() && !eo) return say('Дату поставки можно выбрать не раньше чем за 60 дней до сегодня.');
  if (v < locIso(ordT())) return say('Поставка не может быть раньше дня заявки (' + fd(locIso(ordT())) + '). Если заявку приняли раньше — сначала укажите «Время заявки».');
  H.d = v; H.dm = 1 }
let P = [], cart = LS('cart') || {}, disc = LS('disc') || 0, H = LS('hdr') || { d: today() },
    S = LS('set') || { op: CFG.OPERATOR, cities: CFG.CITIES }, cat = 'Все', Q = '', view = '';
S.mode = S.mode || CFG.PRICE_MODE;
if (!Array.isArray(S.cities) || !S.cities.length) S.cities = CFG.CITIES; S.op = S.op || CFG.OPERATOR;   // защита от данных старых версий
if (typeof H != 'object' || Array.isArray(H)) H = { d: today() }; fixDate(); if (typeof cart != 'object' || Array.isArray(cart)) cart = {};
let hfC = !!H.s;   // v33: магазин выбран — шапка заявки свёрнута в карточку «Магазин · адрес · поставка» с кнопкой «Сменить»
let me = String(LS('me') || ''), trs = LS('trs') || [], rcp = LS('rcp') || [], fav = LS('fav') || [], eo = LS('eo') || '', eob = typeof LS('eob') == 'number' ? LS('eob') : null, visq = LS('visq') || [], base = LS('base') || [], shist = LS('shist') || [], outbox = LS('outbox') || [], drafts = LS('drafts') || [], msw = LS('msw'), shopq = LS('shopq') || [], delq = LS('delq') || [], delok = LS('delok') || [];   // delok — удаления, принятые сервером, но ещё не подтверждённые выгрузкой
if (msw != 'vat' && msw != 'net' && msw != 'vatr') msw = '';   // msw — режим цен, который был, когда его переключили при товарах в корзине ('' — не переключали или вернули как было)
cart = cleanCart(cart); disc = Math.min(100, Math.max(0, nz(disc))); shist = safeL(shist); drafts = (Array.isArray(drafts) ? drafts : []).filter(x => x && typeof x == 'object' && x.H && typeof x.H == 'object');
[outbox, shopq, visq, delq, delok] = [outbox, shopq, visq, delq, delok].map(q => Array.isArray(q) ? q.filter(x => x && typeof x == 'object') : []);
// Вход: tok — токен, выданный сервером после входа по паролю. Хранится только на этом устройстве; в адрес запроса, резервную копию и экспорт не попадает
let tok = LS('tok'), role = LS('role') == 'admin' ? 'admin' : 'trader', authNeed = false, auMode = 'login', auBusy = false, adm = null, admCode = null, admOw = null, admRec = null;
if (typeof tok != 'string') tok = '';
const qN = () => outbox.length + shopq.length + delq.length + visq.length;   // сколько операций ждут отправки (все они записаны от имени профиля me)
// Миграция: заявки из старых версий без номера (id) получают его, иначе их нельзя удалить или повторить
(() => { const h = LS('hist'); if (!Array.isArray(h)) return; let ch = false;
  h.forEach((x, i) => { if (x && !x.id) { x.id = 'old' + (x.ts || 0).toString(36) + i + Math.random().toString(36).slice(2, 5); ch = true } }); if (ch) LS('hist', h) })();
// История: histDay — начало выбранного периода (0 — текущий); dayC — заявки за периоды старше загруженного окна, подгруженные по запросу (только в памяти)
const dayMs = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime() };
const isoDay = ms => { const d = new Date(ms), z = k => String(k).padStart(2, '0'); return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) };
let histDay = dayMs(Date.now()), dayC = {}, dayBusy = 0, dayErr = 0;
const winFrom = mine => dayMs(Date.now() - (mine ? 29 : 6) * 864e5);   // с какого дня заявки уже загружены: свои — 30 дней, чужие — 7 дней
// v35: needDay / loadDay заменены на needP / loadRange (период целиком) — в блоке «История»
const pl3 = (n, a, b, c) => n % 10 == 1 && n % 100 != 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? b : c;   // 1 точка / 2 точки / 5 точек
const plZ = n => n % 10 == 1 && n % 100 != 11 ? 'заявка' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'заявки' : 'заявок';
const setDel = (id, ts) => Object.values(dayC).forEach(c => c.hist.forEach(x => { if (x.id == id) x.del = ts }));   // пометка удаления и в подгруженных днях
// История: серверная версия главнее копии на устройстве (v34). Копия показывается, пока заявка не отправлена (outbox) или если её нет в загруженном с сервера
const allHist = () => { // у каждой заявки есть del (время удаления, 0 — не удалена)
  const sm = new Map(shist.map(x => [x.id, x])), key = x => x.id || x.sum + x.h.s + x.h.d, pend = new Set(outbox.map(o => o.id)), sv = new Map(), m = new Map();
  [...Object.values(dayC).flatMap(c => c.hist), ...shist].forEach(x => sv.set(key(x), x));   // серверные: подгруженные дни и окно init (оно свежее — побеждает)
  safeL(LS('hist')).forEach(x => { const k = key(x);
    if (pend.has(x.id)) return m.set(k, x);                                          // ещё не отправлена — показываем то, что ввели
    if (CFG.API_URL && x.trader && x.trader != me) return;                            // копия другого профиля на этом устройстве (после смены профиля) — не показываем
    if (!sv.has(k)) m.set(k, x) });                                                  // на сервере в загруженном окне её нет — показываем копию
  sv.forEach((x, k) => { if (!m.has(k)) m.set(k, x) });
  return [...m.values()].map(x => { const q = [...delq].reverse().find(o => o.id == x.id) || delok.find(o => o.id == x.id), v = sm.get(x.id);
    return { ...x, del: q ? q.del : v ? (v.del || 0) : (x.del || 0) } }).sort((a, b) => (b.ts || 0) - (a.ts || 0));
};
let hTr = '';   // фильтр «Все заявки» по торговому ('' — все)
const canEdit = x => !x.del && (CFG.API_URL && role == 'admin' ? !!x.trader : isMine(x) && Date.now() - (x.rg || x.ts || 0) < CFG.EDIT_HOURS * 36e5);   // свою заявку — в течение суток после записи (rg; дату оформления ts можно менять); администратор — любую заявку с торговым, без срока
let histTab = LS('htab') || 'mine';   // вкладка истории: 'mine' — мои, 'all' — все торговые
const trOf = x => x.as || x.trader, trLbl = x => esc(trOf(x) || 'без торгового') + (x.as ? ' (оформил ' + esc(me) + ')' : x.by && x.by != trOf(x) ? ' (оформил ' + esc(x.by) + ')' : '');   // v36: администратор оформил «от имени»: as — пока не отправлена, by — с сервера
const isMine = x => CFG.API_URL ? !!me && trOf(x) == me : !x.trader || x.trader == me;   // заявка без торгового (из старых версий) — ничья: её можно посмотреть и повторить, но не изменить
const canDel = x => isMine(x) || !!(CFG.API_URL && role == 'admin' && x.trader);   // v34: администратор удаляет и возвращает любую заявку с торговым (владелец не меняется)
const delByMe = x => x.dby == me || delq.some(o => o.id == x.id && o.del) || delok.some(o => o.id == x.id && o.del);   // удаление сделано этим профилем (сервер отдаёт dby) или ещё в пути с этого устройства
const histById = id => allHist().find(x => x.id == id);
function delOrder(id, ts) { // ts — время удаления; 0 — вернуть заявку
  const h = LS('hist') || []; h.forEach(x => { if (x.id == id) x.del = ts }); LS('hist', h); setDel(id, ts);
  if (CFG.API_URL) { delq = delq.filter(o => o.id != id); delq.push({ id, del: ts, trader: me, at: Date.now() }); LS('delq', delq); sync() }   // at — когда нажали: по нему сервер считает срок возврата, даже если запрос дойдёт позже
}
// Позиция в корзине: cart[id] = { q: количество, p: ручная цена (необязательно) }
const pid = p => p.n + '|' + p.g + '|' + p.u;
const kgU = p => /^кг$/i.test(String(p.u || '').trim());   // v38.3: весовая единица «кг»
const step = p => kgU(p) ? .5 : 1;   // v38.3: «кг» — шаг 0,5 (решение владельца 02.12.2026, заменяет шаг 1 из 37.9); прочие единицы — 1
const fine = p => /^(г|гр|л)$/i.test(String(p.u || '').trim());   // v36.3: мелкие весовые единицы — дробное количество без сетки шага
const frac = p => fine(p) || kgU(p);   // v38.3: дробное разрешено для «г», «гр», «л» (свободно) и «кг» (по сетке 0,5); «шт» и прочие — целые
const QMAX = 1e5, DMAX = 50, DASK = 20;   // v36.3: границы как у сервера (количество ≤ 100 000); скидка до 50 %, выше 20 % — переспросить при отправке
const qty = p => cart[pid(p)]?.q || 0;
const price = p => cart[pid(p)]?.p ?? p.pr;
/* v38.4: товара больше нет в прайсе (снят, переименован, сменилась граммовка или единица — изменился ключ).
   В правке заявки он остаётся позицией по цене самой заявки (ghosts): раньше позиция молча пропадала вместе с суммой.
   В новой заявке, повторе и черновике цены у такого товара нет: в заявку он не входит, но приложение говорит об этом (lost) */
let eit = LS('eit');   // позиции заявки, которую сейчас правят: { id, m, rt, items }
const ghosts = () => { if (!eo || !eit || eit.id != eo || !Array.isArray(eit.items)) return []; const have = new Set(P.map(pid));
  return eit.items.filter(x => x && x.n && !have.has(pid({ n: x.n, g: x.g || '', u: x.u || '' }))).map(x => { const g = { c: '', n: x.n, g: x.g || '', u: x.u || '', f: '', pn: 0, pv: 0, pt: 0, hot: false, pm: false, gone: true }, b = nz(x.o ?? x.p);
    if (eit.m != 'vat') g.pn = b; else if (eit.rt && !x.nr) g.pt = b; else g.pv = b;   // цена известна только в том режиме, в котором заявку оформили
    g.pr = S.mode == 'vat' ? (g.pt > 0 && (rtOn() || !retroOK()) ? g.pt : g.pv) : g.pn; return g }) };
const find = id => P.find(p => pid(p) == id) || ghosts().find(p => pid(p) == id);
const lines = () => [...P, ...ghosts()].filter(p => qty(p) > 0);
const lost = () => P.length ? Object.keys(cart).filter(k => nz(cart[k]?.q) > 0 && !find(k)) : [];   // прайс ещё не загружен — судить рано
const lostT = L => L.map(k => { const [n, g] = k.split('|'); return n + (g ? ' (' + g + ')' : '') + ' × ' + qf(cart[k].q) }).join(', ');
const lostSay = () => { const L = lost(); if (L.length) say('Нет в прайсе: ' + lostT(L) + '\nВ заявку ' + (L.length > 1 ? 'эти товары не войдут' : 'этот товар не войдёт') + '. Если название изменилось, добавьте товар заново из каталога.') };
const total = () => Math.round(lines().reduce((s, p) => s + price(p) * qty(p), 0));
const final = () => Math.round(total() * (1 - disc / 100));
const save = () => { if (!Object.keys(cart).length) { msw = ''; if (pcm) { pcm = ''; LS('pcm', pcm) } } if (!eo) eob = null; LS('cart', cart); LS('disc', disc); LS('hdr', H); LS('eo', eo); LS('eob', eob); LS('msw', msw) };   // корзина пуста — отметка «режим переключали» больше не нужна

/* ============ 3. ПРАЙС ИЗ GOOGLE ТАБЛИЦЫ ============ */
function parseCSV(t) { // разбор CSV с кавычками
  const rows = []; let w = [], c = '', q = 0;
  for (let i = 0; i < t.length; i++) { const h = t[i];
    if (q) { if (h == '"') { if (t[i+1] == '"') { c += '"'; i++ } else q = 0 } else c += h }
    else if (h == '"') q = 1; else if (h == ',') { w.push(c); c = '' }
    else if (h == '\n') { w.push(c); rows.push(w); w = []; c = '' } else if (h != '\r') c += h }
  w.push(c); rows.push(w); return rows;
}
function photo(u) { // ссылка Google Drive → прямая картинка
  u = (u || '').trim(); if (!u) return '';
  if (!/^https?:/i.test(u)) return 'img/' + u.replace(/^\/+/, '');   // просто имя файла (например, finiki1.jpg) → папка img/ на сайте; работает офлайн
  const m = u.match(/\/d\/([\w-]+)|[?&]id=([\w-]+)/);
  return u.includes('drive.google') && m ? `https://drive.google.com/thumbnail?id=${m[1] || m[2]}&sz=w600` : u;
}
// v36.4: лёгкие копии фото в WebP — плитка img/t/ (400 px) и просмотр img/z/ (1100 px). Оригинал (img/имя.jpeg) остаётся: на него ссылается прайс и он — запасной вариант
function picU(u, k) { const m = /^img\/([^/?#]+)\.(?:jpe?g|png)$/i.exec(String(u || '')); return m ? 'img/' + k + '/' + m[1] + '.webp' : u }
function imgFb(i) { if (!i.dataset.f && i.dataset.o && i.getAttribute('src') != i.dataset.o) { i.dataset.f = '1'; i.src = i.dataset.o } else { i.onerror = null; i.src = 'logo.jpg' } }   // не открылась лёгкая копия — оригинал, не открылся и он — логотип
// Колонки ищутся по заголовкам первой строки: Категория, Название, Граммовка, Цена (без НДС) / Цена, Цена (с НДС), Единица, Фото.
// Порядок колонок не важен. Если заголовки не распознаны — берётся порядок: категория, название, граммовка, цена без НДС, цена с НДС, единица, фото.
let hasVat = true;
function colMap(rows) {
  const h = (rows[0] || []).map(x => String(x).toLowerCase()), f = re => h.findIndex(x => re.test(x));
  const m = { c: f(/катег/), n: f(/назв/), g: f(/грам|фасов/), u: f(/един/), f: f(/фото/), o: f(/^\s*снят/), h: f(/продвиг|ходов/), pn: -1, pv: -1, pt: -1 };   // v31: колонка «Продвигать» (старое название «Ходовой» тоже принимается)
  h.forEach((x, i) => { if (/ретро/.test(x)) m.pt = i; else if (/ндс/.test(x)) { if (/без/.test(x)) m.pn = i; else m.pv = i } else if (/^цена/.test(x) && m.pn < 0) m.pn = i });   // v38: «Ретро-цена» — цена с НДС по ретро-условиям; заголовок без «НДС» и не с «Цена…», иначе старые версии примут её за обычную цену
  return m.n < 0 || (m.pn < 0 && m.pv < 0) ? { c: 0, n: 1, g: 2, pn: 3, pv: 4, u: 5, f: 6, pt: -1 } : m;
}
let dupL = [];   // v39.2: товары, у которых в прайсе больше одной строки в продаже
let offRaw = [], hasRt = false;   // v39: offRaw — строки прайса с отметкой в колонке «Снят»; hasRt — в прайсе есть колонка «Ретро-цена»
const toProducts = rows => { const m = colMap(rows), v = (r, i) => i >= 0 ? String(r[i] || '') : ''; hasVat = m.pv >= 0; hasRt = m.pt >= 0; const isOff = r => !/^(|нет|no|0|-|false|ложь)$/i.test(v(r, m.o).trim()), all = rows.slice(1).filter(r => v(r, m.n).trim() && (num(v(r, m.pn)) > 0 || num(v(r, m.pv)) > 0)).map(r =>
    ({ c: v(r, m.c).trim() || 'Прочее', n: v(r, m.n).trim(), g: v(r, m.g).trim(), pn: num(v(r, m.pn)), pv: num(v(r, m.pv)), pt: num(v(r, m.pt)), pr: 0, u: v(r, m.u).trim() || 'шт', f: photo(v(r, m.f)), pc: /^(да|yes|y|1|\+|x|true)$/i.test(v(r, m.h).trim()), hot: false, pm: false, off: isOff(r) }));
  offRaw = all.filter(p => p.off); const seen = new Set(), on = []; dupL = [];
  all.forEach(p => { if (p.off) return; const k = pid(p); if (seen.has(k)) dupL.push(p); else { seen.add(k); on.push(p) } });   // v39.2: две одинаковые строки — один товар (первая): раньше он входил в заявку дважды, и сумма удваивалась
  return on };
/* v39. Правки прайса, сделанные с этого телефона: Google обновляет опубликованный CSV с задержкой, поэтому до его обновления показываем то, что подтвердил сервер.
   px — [{ k, p — товар целиком, off, at }]. Правка забывается, когда свежий CSV с ней совпал или прошло 30 минут (дальше прав прайс) */
let offL = [], px = Array.isArray(LS('px')) ? LS('px').filter(x => x && x.k && x.p) : [];
function pxMix(on, off, fresh) { const has = (L, k) => L.find(p => pid(p) == k);
  if (fresh && px.length) { px = px.filter(x => { const a = has(on, x.k), o = has(off, x.k), c = x.off ? !a && o : a; return !(c && c.pn == x.p.pn && c.pv == x.p.pv && c.pt == x.p.pt) && Date.now() - x.at < 18e5 }); LS('px', px) }
  on = [...on]; off = [...off]; px.forEach(x => { const i = on.findIndex(p => pid(p) == x.k), p = { ...x.p, off: !!x.off }; off = off.filter(q => pid(q) != x.k);
    if (x.off) { on = on.filter(q => pid(q) != x.k); off.push(p) } else if (i >= 0) on[i] = p; else on.push(p) });
  offL = off; return on }
const mkP = (rows, fresh) => { const L = toProducts(rows); return pxMix(L, offRaw, fresh) };
const RTV = 38;   // v38: ретро нужен Code.gs 38: старый сервер отбросил бы флаг, и в таблице заявка выглядела бы обычной
const retroOK = () => P.some(p => p.pt > 0) && (!CFG.API_URL || srvV >= RTV);   // в прайсе есть ретро-цены и сервер их понимает
const rtOn = () => S.mode == 'vat' && !!S.rt && retroOK();   // ретро бывает только с НДС
const cm = () => rtOn() ? 'vatr' : S.mode;   // режим цен одним ключом: vat / vatr (с НДС, ретро) / net
const noRt = p => rtOn() && !(p.pt > 0);   // ретро включено, а ретро-цены у товара нет: берётся обычная цена с НДС, в заявке пометка «без ретро»
let rtAp = false;   // с каким состоянием ретро последний раз считались цены
let rkAp = null;   // 38.1: была ли кнопка «Ретро» в шапке при последней прорисовке (прайс и версия сервера приходят позже первой прорисовки)
const segSync = () => { if (retroOK() !== rkAp) drawSeg() };
const applyMode = () => { rtAp = rtOn(); P.forEach(p => p.pr = S.mode == 'vat' ? (rtOn() && p.pt > 0 ? p.pt : p.pv) : p.pn); segSync() };   // pr — актуальная цена в выбранном режиме (0 = не указана)
const PR_MS = 2e4, PR_OLD = 9e5; let prP = null, prAt = 0, prTry = 0;   // v39.2: ждём прайс не дольше 20 с; старше 15 минут — перечитываем (при возврате в приложение и после отправки), но не чаще раза в минуту. prAt — последняя удача, prTry — попытка
function load(bg) { return prP || (prP = load0(bg).finally(() => { prP = null })) }
// v39.2: цены в начатой заявке. pcm — что изменилось; показываем плашкой в оформлении, пока не нажмут «Понятно» или заявка не уйдёт
let pcm = typeof LS('pcm') == 'string' ? LS('pcm') : '';
const cartP = () => ({ sum: total(), m: Object.fromEntries(lines().map(p => [pid(p), price(p)])) });
function priceMoved(z, why) { const L = lines().filter(p => z.m[pid(p)] !== undefined && z.m[pid(p)] != price(p)); if (!L.length) return;
  pcm = why + ': ' + L.slice(0, 3).map(p => p.n + (p.g ? ' ' + p.g : '') + ' ' + fm(z.m[pid(p)]) + ' → ' + tg(price(p))).join('; ') + (L.length > 3 ? ' и ещё ' + (L.length - 3) : '') + '. Сумма была ' + tg(z.sum) + ', стала ' + tg(total()) + '.'; LS('pcm', pcm);
  toast('Цены в заявке изменились: было ' + tg(z.sum) + ', стало ' + tg(total())); if (view == 'cart') cartView() }
async function load0(bg) {   // bg — обновление в фоне: если не вышло, молчим и работаем с прежним прайсом
  let rows, err = ''; prTry = Date.now();
  const cached = LS('prod2'); let early = false;
  if (CFG.SHEET_CSV && !P.length && Array.isArray(cached)) { const e0 = toProducts(cached); if (e0.length) { P = pxMix(e0, offRaw); applyMode(); applyFlags(); drawChips(); drawList(); mk('ab-list'); bar(); early = true } }   // v36.6: прайс уже сохранён на телефоне — каталог показываем сразу, не дожидаясь сети; свежий прайс догрузится ниже
  if (CFG.SHEET_CSV) {
    try {
      mk('ab-csv0'); const ac = typeof AbortController == 'function' ? new AbortController() : null; let tm = 0;
      const get = async () => { const r = await fetch(CFG.SHEET_CSV, ac ? { cache: 'no-store', signal: ac.signal } : { cache: 'no-store' }); return [r, await r.text()] };
      const [r, t] = await Promise.race([get(), new Promise((_, no) => { tm = setTimeout(() => { no(new Error('Google не ответил за ' + PR_MS / 1000 + ' секунд')); if (ac) ac.abort() }, PR_MS); if (tm && tm.unref) tm.unref() })]).finally(() => clearTimeout(tm)); mk('ab-csv1');
      if (!r.ok || /<html|<!doctype/i.test(t.slice(0, 300))) throw new Error('ссылка ведёт не на CSV. Нужна ссылка из «Опубликовать в интернете» → формат CSV');
      rows = parseCSV(t);
      if (!toProducts(rows).length) throw new Error('в таблице нет строк с названием и ценой (проверьте порядок колонок и заголовок в 1-й строке)');
      LS('prod2', rows); prAt = Date.now();
    } catch (e) { if (bg && P.length) return e.message || 'ошибка'; err = e.message == 'Failed to fetch' ? (location.protocol == 'file:' ? 'страница открыта как файл (file://) — браузер блокирует запросы к Google. Откройте сайт по ссылке с хостинга (https://)' : 'браузер не смог загрузить таблицу (адрес страницы: ' + location.origin + '). Возможна блокировка расширением, VPN или встроенным браузером мессенджера — откройте ссылку в Chrome') : e.message; rows = LS('prod2'); }
  }
  if (!((early || (bg && P.length)) && !px.length && JSON.stringify(rows) === JSON.stringify(cached))) { const z = P.length ? cartP() : null; P = mkP(rows || LS('prod2') || [[], ...DEMO], !err && !!CFG.SHEET_CSV); applyMode(); applyFlags(); drawChips(); drawList(); mk('ab-list'); bar(); if (z && !err) priceMoved(z, 'Прайс обновился') }   // v36.6: прайс не изменился — список не перерисовываем (не сбиваем прокрутку и ввод количества)
  note(err, !CFG.SHEET_CSV, P.filter(p => !p.pn || !p.pv).map(p => p.n));
  return err;   // v33: загрузочный экран узнаёт, загрузился ли прайс
}
function note(err, demo, miss = []) { // плашка статуса прайса
  let n = $('#note'); if (!n) { n = document.createElement('div'); n.id = 'note'; $('#list').before(n) }
  const msg = err ? 'Прайс не загружен: ' + err : demo ? 'Показаны демо-товары: в app.js не указана ссылка на таблицу'
    : !hasVat ? 'В таблице нет колонки «Цена (с НДС)»: режим «С НДС» не работает. Добавьте колонку и нажмите «Настройки» → «Обновить прайс»'
    : miss.length ? `Не заполнена цена (с НДС или без) у ${miss.length} тов.: ${miss.slice(0, 3).join(', ')}${miss.length > 3 ? '…' : ''}`
    : dupL.length && role == 'admin' ? 'В прайсе две одинаковые строки: ' + dupL.slice(0, 3).map(p => p.n + (p.g ? ' ' + p.g : '')).join(', ') + (dupL.length > 3 ? '…' : '') + '. Работает первая, лишнюю уберите в таблице.' : '';
  n.hidden = !msg; n.className = 'note ' + (err ? 'er' : 'wa'); n.textContent = msg;   // цвета — в styles.css (светлая и тёмная тема)
}

/* ============ 4. КАТАЛОГ ============ */
const FAV = '★ Мои', HOT = 'Ходовые', PRV = 'Брал раньше', PRM = 'Продвигать', isFav = p => fav.includes(pid(p));
/* v31. «Ходовые» — с сервера (чаще всего в заявках за 60 дней); «Продвигать» — отметки администратора (лист «Продвигать») или колонка прайса;
   «Брал раньше» — товары из последних заявок выбранного магазина, с прошлым количеством и датой. Вкладка видна, только если в ней что-то есть */
let hotL = Array.isArray(LS('hot')) ? LS('hot').filter(x => x && typeof x.k == 'string') : [], promoL = Array.isArray(LS('promo')) ? LS('promo').map(String) : [], RSN = Array.isArray(LS('rsn')) ? LS('rsn').map(String) : [], prevC = {}, prevBusy = '';
function applyFlags() { const h = new Set(hotL.map(x => x.k)), pr = new Set(promoL); P.forEach(p => { p.hot = h.has(pid(p)); p.pm = !!p.pc || pr.has(pid(p)) }) }
const prevMap = () => { const c = H.sid && prevC[H.sid]; return new Map(c ? c.items.map(x => [x.k, x]) : []) };
async function loadPrev(sid) { // «Брал раньше» для магазина: с сервера, запоминается на 10 минут
  const c = prevC[sid]; if (!sid || prevBusy == sid || (c && Date.now() - c.at < 6e5) || !CFG.API_URL || !tok || !navigator.onLine || srvV < 31) return;
  prevBusy = sid; try { const r = await call({ q: 'prev', sid }); prevC[sid] = { at: Date.now(), items: (Array.isArray(r.items) ? r.items : []).filter(x => x && typeof x.k == 'string').map(x => ({ k: x.k, q: nz(x.q), ts: nz(x.ts), c: nz(x.c) })) } } catch (e) { prevC[sid] = { at: Date.now() - 54e4, items: [] } } finally { prevBusy = '' }   // v33: ошибка — повтор не раньше чем через минуту (раньше перерисовка сразу запрашивала снова — запросы и мигание каталога по кругу)
  if (H.sid == sid) { drawChips(); if (!view) drawList() } }
function drawChips() {
  if (H.sid) loadPrev(H.sid);
  const sp = [FAV, ...(prevMap().size ? [PRV] : []), ...(P.some(p => p.hot) ? [HOT] : []), ...(P.some(p => p.pm) ? [PRM] : [])];   // особые вкладки — первыми; пустые не показываются
  if ([PRV, HOT, PRM].includes(cat) && !sp.includes(cat)) cat = 'Все';
  $('#chips').innerHTML = ['Все', ...sp, ...new Set(P.map(p => p.c))].map(c =>
    `<button class="chip${c == cat ? ' on' : ''}${sp.includes(c) ? ' sp' : ''}" data-a="cat" data-v="${esc(c)}">${esc(c)}</button>`).join('');
}
const ctl = p => { const id = esc(pid(p)), q = qty(p); if (!p.pr) return `<button class="add" disabled>Нет цены ${S.mode == 'vat' ? 'с НДС' : 'без НДС'}</button>`;   // кнопка «В заявку» или степпер
  return q ? `<div class="st"><button data-a="m" data-id="${id}">−</button><input data-q="${id}" inputmode="${frac(p) ? 'decimal' : 'numeric'}" value="${qf(q)}"><button data-a="p" data-id="${id}">+</button></div>`
           : `<button class="add" data-a="p" data-id="${id}">${ico('plus', 18)} В заявку</button>`; };
function drawCv() { const b = $('#cvb'), l = UI.cv == 'list'; b.innerHTML = ico(l ? 'grid' : 'menu', 20) + '<span>' + (l ? 'Плитка' : 'Список') + '</span>'; if (b.setAttribute) b.setAttribute('aria-label', l ? 'Показать каталог плиткой' : 'Показать каталог списком') }   // кнопка показывает, на что переключит
// v39.2: поиск по названию, граммовке, единице и категории; слова — в любом порядке, «ё» и «е» не различаются, лишние пробелы не мешают
const hit = (p, q) => { if (!q) return true; const t = norm(p.n + ' ' + p.g + ' ' + p.u + ' ' + p.c); return q.split(' ').every(w => t.includes(w)) };
function drawList() {
  const pv = prevMap(), q = norm(Q), el = $('#list'); let l = P.filter(p => (cat == 'Все' || (cat == FAV ? isFav(p) : cat == HOT ? p.hot : cat == PRM ? p.pm : cat == PRV ? pv.has(pid(p)) : p.c == cat)) && hit(p, q)), wide = false;
  if (q && !l.length && cat != 'Все') { l = P.filter(p => hit(p, q)); wide = l.length > 0 }   // v39.2: в выбранной вкладке ничего нет — показываем найденное во всём каталоге
  if (cat == PRV && !wide) l.sort((a, b) => pv.get(pid(b)).ts - pv.get(pid(a)).ts);   // «Брал раньше» — сначала то, что брали последним
  const bdg = p => p.hot || p.pm ? `<span class="pbg">${p.pm ? '<span class="pmb">Продвигаем</span>' : ''}${p.hot ? '<span class="hb">Ходовой</span>' : ''}</span>` : '';
  const pvl = p => { const x = pv.get(pid(p)); return x ? `<span class="pvl">в прошлый раз: ${qf(x.q)} ${esc(p.u)}, ${fd(isoDay(x.ts))}</span>` : '' };
  el.className = UI.cv == 'list' ? 'lst' : 'grid';   // v30: каталог плиткой (2 в ряд, крупное фото) или списком (одна строка на товар, кнопки 56 px)
  const adm9 = canP();   // v39: администратор меняет товар прямо в каталоге
  el.innerHTML = (adm9 ? `<button class="ghost padd" data-a="pnew">${ico('plus', 20)} Добавить товар</button>` : '') + (wide ? `<p class="m lwide">Во вкладке «${esc(cat)}» не найдено. Показаны все категории.</p>` : '') + (l.map((p, i) => `<article class="pc" style="--i:${Math.min(i, 8)}"><button class="fv${isFav(p) ? ' on' : ''}" data-a="fav" data-id="${esc(pid(p))}" aria-label="В избранное">${ico('star', 18)}</button><button class="ph" data-a="zoom" data-src="${esc(picU(p.f, 'z') || 'logo.jpg')}" data-o="${esc(p.f || 'logo.jpg')}" aria-label="Увеличить фото"><img src="${esc(picU(p.f, 't') || 'logo.jpg')}" data-o="${esc(p.f || 'logo.jpg')}" onerror="imgFb(this)" loading="lazy" decoding="async" alt="">${p.g ? `<span class="tag">${esc(p.g)}</span>` : ''}${bdg(p)}</button><div class="pb"><b>${esc(p.n)}</b>${p.g || p.hot || p.pm ? `<span class="gl">${esc([p.g, p.pm ? 'Продвигаем' : '', p.hot ? 'Ходовой' : ''].filter(Boolean).join(' · '))}</span>` : ''}<span class="pr">${p.pr ? tg(p.pr) : '—'} <small>/ ${esc(p.u)}</small>${noRt(p) && p.pr ? ' <small class="nrt">без ретро</small>' : ''}</span>${pvl(p)}<div class="ctl" data-c="${esc(pid(p))}">${ctl(p)}</div>${adm9 ? `<button class="lnk ped" data-a="pe" data-id="${esc(pid(p))}">Изменить</button>` : ''}</div></article>`).join('') || `<p class="empty">${cat == FAV ? 'Нажмите ★ на карточке товара — он появится здесь' : 'Ничего не найдено'}</p>`);
  el.classList.remove('swap'); void el.offsetWidth; el.classList.add('swap'); // перезапуск анимации
}
const nxQ = (p, d) => { const q = qty(p), s = step(p); return fine(p) ? q + d * s : d > 0 ? Math.floor(q / s + 1e-9) * s + s : Math.ceil(q / s - 1e-9) * s - s };   // v38.3: «+»/«−» ведут на сетку шага («кг» — 0,5, «шт» — целые); 2,3 кг → 2,5 / 2; «г», «гр», «л» — как раньше
function setQ(p, v) {
  const k = pid(p), old = qty(p), prev = cart[k]; v = Math.max(0, Math.round(v * 100) / 100) || 0;
  if (!v) delete cart[k]; else cart[k] = { ...cart[k], q: v };
  if (!v && old) toast('Изменено: «' + p.n + '» убран', () => { cart[k] = prev; save(); bar(); drawList(); if (view == 'cart') cartView() });
  save(); bar(v > old);
  document.querySelectorAll(`[data-c="${CSS.escape(k)}"]`).forEach(e => { e.innerHTML = ctl(p); e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop') });
  if (view == 'cart') cartView();
}
function bar(bump) {
  const n = lines().length, ls = lost().length; $('#clr').hidden = !n && !ls; $('#bar').classList.toggle('off', !n && !ls || view != '' && view != undefined && document.body.classList.contains('sh'));
  $('#bn').innerHTML = ico('bag', 24) + `<span class="bt"><small>${n} ${pl3(n, 'позиция', 'позиции', 'позиций')}${ls ? ' · нет в прайсе: ' + ls : ''}</small><b>${tg(final())}</b></span>`; $('#bs').innerHTML = '<span>' + (eo ? 'К правке' : 'Оформить') + '</span>' + ico('chev', 18);   // v33: полоса заявки — сумма крупно, «Оформить» жёлтой кнопкой
  if (bump) { const b = $('#bar'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump') }
}

/* ============ 5. ТЕКСТ ЗАЯВКИ (строгий формат) ============ */
function text() {
  const ul = String((curShop() || {}).ul || '').replace(/\s+/g, ' ').trim();   // v37.12: ИП / ТОО точки из карточки магазина — отдельной строкой под шапкой; пусто — строки нет
  let t = `Заявка на ${fd(H.d)}${H.c ? ` (${H.c})` : ''} магазин ${H.s || ''}${H.a ? `, ${H.a}` : ''}\n${ul ? ul + '\n' : ''}`;   // v36.3: без «()» и висящей запятой, когда города или адреса нет
  lines().forEach(p => { const n = price(p);
    t += `${p.n}${p.g ? `(${p.g})` : ''} - ${qf(qty(p))}${p.u}${n != p.pr ? ` по ${n} (было ${p.pr})` : ''}${noRt(p) ? ' (без ретро)' : ''};\n`;   // v38: у позиции нет ретро-цены — взята обычная цена с НДС, оператор это видит
  });
  const label = rtOn() ? ' (с НДС, ретро)' : CFG.SHOW_VAT_LABEL ? (S.mode == 'vat' ? ' (с НДС)' : ' (без НДС)') : '';   // v38: пометка «ретро» стоит всегда, даже если подпись НДС выключена
  return t + (disc > 0 ? `Сумма.${total()}\nИтого со скидкой.${final()}${label}` : `Итого.${total()}${label}`);
}

/* ============ 5б. ОТМЕНА ПОСЛЕДНЕГО ДЕЙСТВИЯ (всплывающее «Изменено» + «Отменить») ============ */
let selMode = false, selSet = new Set(), selSup = 0, toastGen = 0;   // v37: selMode — выбор точек в маршруте (долгое нажатие); selSup — до какого момента гасим нажатие после долгого; toastGen — номер показа плашки
let toastT = 0, toastFn = null, toastM = '', toastS = 0, leaving = false, lastBack = 0; const TOAST_U = 5;   // v37: «Отменить» в сообщении висит 5 с (v36.5 — 10, раньше — 7); плашку можно смахнуть в сторону   // leaving — намеренный уход (WhatsApp, перезагрузка): защиту не включаем
function toast(msg, undo) { // обратимые действия не переспрашиваем, а даём несколько секунд на отмену
  toastGen++; { const e0 = document.getElementById('toast'); if (e0 && e0.style) { e0.style.transition = ''; e0.style.transform = ''; e0.style.opacity = '' } }   // v37: после смахивания следующая плашка показывается как обычно
  let el = document.getElementById('toast'); if (!el) { el = document.createElement('div'); el.id = 'toast'; swipeToast(el); document.body.appendChild(el) }
  if (!undo && toastFn) { el.innerHTML = `<span>${esc(toastM)}<small class="t2">${esc(msg)}</small></span><button data-a="undo">Отменить</button><span class="tp" style="animation-duration:${TOAST_U}s;animation-delay:-${((Date.now() - toastS) / 1000).toFixed(2)}s"></span>`; return }   // v36.5: другое сообщение не стирает «Отменить»: оно идёт второй строкой, а время на отмену не продлевается и не сбрасывается
  toastFn = undo || null; toastM = undo ? msg : ''; toastS = Date.now(); el.innerHTML = `<span>${esc(msg)}</span>${undo ? `<button data-a="undo">Отменить</button><span class="tp" style="animation-duration:${TOAST_U}s"></span>` : ''}`; el.className = 'on';
  clearTimeout(toastT); toastT = setTimeout(() => { el.className = ''; toastFn = null; toastM = '' }, undo ? TOAST_U * 1000 : 3000);
}
function swipeToast(el) { // v37: плашку можно смахнуть в сторону — она исчезает, действие остаётся, «Отменить» пропадает
  let sx = 0, sy = 0, dx = 0, id = -1, mv = false;
  const reset = () => { el.style.transition = ''; el.style.transform = ''; el.style.opacity = ''; id = -1; mv = false };
  el.addEventListener('pointerdown', e => { if (!el.classList.contains('on') || (e.target && e.target.closest && e.target.closest('button'))) return; id = e.pointerId; sx = e.clientX; sy = e.clientY; dx = 0; mv = false });
  el.addEventListener('pointermove', e => { if (e.pointerId !== id) return; dx = e.clientX - sx; const dy = e.clientY - sy;
    if (!mv) { if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)) { reset(); return } if (Math.abs(dx) < 8) return; mv = true; try { el.setPointerCapture(id) } catch (_) {} el.style.transition = 'none' }
    el.style.transform = 'translateX(' + dx + 'px)'; el.style.opacity = String(Math.max(.25, 1 - Math.abs(dx) / (el.offsetWidth || 320))) });
  const end = e => { if (e.pointerId !== id) return; const w = el.offsetWidth || 320;
    if (mv && Math.abs(dx) > Math.min(90, w * .3)) { const g = toastGen; el.style.transition = 'transform .18s,opacity .18s'; el.style.transform = 'translateX(' + (dx > 0 ? w : -w) + 'px)'; el.style.opacity = '0'; clearTimeout(toastT); toastFn = null; toastM = ''; id = -1; mv = false;
      setTimeout(() => { if (g === toastGen) { el.className = ''; reset() } }, 190) }
    else reset() };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', e => { if (e.pointerId === id) reset() });
}
/* ============ 5в. ОКНА: сообщение и вопрос в стиле приложения (вместо системных alert / confirm / prompt) ============
   say(текст) — сообщение с кнопкой «Понятно»; ask(текст, «Да»-надпись, «Нет»-надпись, опасно) — вопрос, ответ true/false; askText(вопрос) — строка или ''.
   Окна идут по очереди: второе появится, когда закроют первое. «Назад» на телефоне закрывает окно как «Отмена» */
let dlgQ = Promise.resolve(), dlgDone = null, dlgBk = 0;   // dlgBk — что вернуть на «назад» телефона (обычно 0 = «Отмена»)
function dlgShow(msg, btns, input, bk) {
  const run = () => new Promise(res => { const el = $('#dlg'); dlgBk = bk == null ? 0 : bk;
    dlgDone = i => { dlgDone = null; const t = input ? String(($('#dlgi').value || '')).trim() : ''; el.hidden = true; el.innerHTML = ''; document.body.classList.remove('dlgon'); res(input ? (i > 0 ? t : '') : i) };
    const nl = msg.indexOf('\n'), t1 = nl < 0 ? msg : msg.slice(0, nl), t2 = nl < 0 ? '' : msg.slice(nl + 1).trim();   // v33: первая строка — заголовок, остальные — подписью ниже
    el.innerHTML = `<div class="dlb" role="alertdialog" aria-modal="true" aria-labelledby="dlgt"><p id="dlgt">${esc(t1)}</p>${t2 ? `<p class="dls">${esc(t2)}</p>` : ''}${input ? `<input id="dlgi" maxlength="60" placeholder="${esc(input)}">` : ''}<div class="dla">${btns.map((b, i) => `<button data-a="dlg" data-v="${i}" class="${b.c || ''}">${b.i ? ico(b.i, 20) : ''}${esc(b.t)}</button>`).join('')}</div></div>`;
    el.hidden = false; document.body.classList.add('dlgon'); const f = document.getElementById(input ? 'dlgi' : 'dlgt'); if (f && f.focus) try { f.focus() } catch (_) {} });
  const p = dlgQ.then(run); dlgQ = p.catch(() => {}); return p;
}
function say(m) { return dlgShow(String(m), [{ t: 'Понятно', c: 'ok' }]) }
function ask(m, yes, no, danger) { return dlgShow(String(m), [{ t: no || 'Отмена', c: 'no' }, { t: yes || 'Да', c: danger ? 'ok bad' : 'ok' }]).then(i => i == 1) }
function askVat(m, send, sw) { return dlgShow(String(m), [{ t: sw, c: 'no' }, { t: send, c: 'ok acc', i: 'send' }, { t: 'Вернуться к заявке', c: 'q' }], '', -1).then(i => i == 1 ? 'send' : i == 0 ? 'switch' : 'back') }   // вопрос о режиме цен: «Отправить …» / «Переключить на …» / «Вернуться к заявке» (v33, DECISIONS п. 50; то же, что «назад» телефона) — ничего не меняя
function askText(m, ph) { return dlgShow(String(m), [{ t: 'Отмена', c: 'no' }, { t: 'Добавить', c: 'ok' }], ph || ' ') }
const snap = () => ({ cart: JSON.stringify(cart), disc, eo, eob, eit, msw, H: JSON.stringify(H) });   // снимок заявки для отмены
function unsnap(z) { cart = JSON.parse(z.cart); disc = z.disc; eo = z.eo; eob = z.eob == null ? null : z.eob; eit = z.eit || null; LS('eit', eit); msw = z.msw || ''; H = JSON.parse(z.H); save(); fill(); bar(); drawList(); if (view == 'cart') cartView() }

/* ============ 6. ШТОРКА: корзина, история, настройки ============ */
/* Разделы (нижняя панель): Маршрут / Заявка / История / Профиль (v33: бывшее «Ещё»). Страница раздела открывается поверх каталога; кнопка «Назад» ведёт на уровень выше */
const TAB = { shops: 'route', rplan: 'route', rall: 'route', shopc: 'route', shop: 'route', shopn: 'route', hist: 'hist', hd: 'hist', hx: 'hist', more: 'more', set: 'more', adm: 'more', dr: 'more', cart: 'main', prods: 'more', prod: 'more' };
const OPEN = new Set();   // v37.8: раскрытые блоки-<details> в списках («Отказались…», «Стоит заехать», «Недавно удалённые») — перерисовка (конец синхронизации, возврат из карточки) не должна их сворачивать
const dOpen = k => OPEN.has(k) ? ' open' : '';
document.addEventListener('toggle', e => { const d = e.target, k = d && d.dataset && d.dataset.o; if (!k) return; if (d.open) OPEN.add(k); else OPEN.delete(k) }, true);   // toggle не всплывает — ловим на перехвате
let RET = null;   // v37.7: откуда открыли карточку магазина — экран и положение списка, чтобы «Назад» вернул на то же место
function cardBack() { const r = RET; RET = null; const y = r ? r.y : 0, fix = () => { const sh = document.getElementById('sheet'); if (sh && y) sh.scrollTop = y };
  if (r && r.v == 'rall') return rgView(false, y); if (r && r.v == 'rplan') { planView(); return fix() } shopsView(); fix() }
const BACK = { shopc: () => cardBack(), shop: () => shopCard(skey(eSh)), shopn: () => shopsView(), rplan: () => { rtAdd = false; shopsView() }, rall: () => shopsView(), pick: () => pkBack(), hd: () => histView(), hx: () => histView(),
  set: () => moreView(), prods: () => moreView(), prod: () => prodBack(), dr: () => moreView(), adm: () => moreView(), cart: () => { closeSheet(); drawList() } };
function navSync() { const t = view ? TAB[view] || '' : 'main';
  document.querySelectorAll('.bn button').forEach(b => b.classList.toggle('on', b.dataset.t == t));
  document.body.classList.toggle('lock', (view == 'auth' && needLogin()) || view == 'pend') }   // вход и вопрос «Отправлено?» — без панели разделов
function openSheet(v, title) { view = v; selMode = false; selSet = new Set(); $('#st').textContent = title; const sh0 = document.getElementById('sheet'); if (sh0) { sh0.classList.remove('hero'); sh0.classList.remove('tl0'); sh0.classList.remove('pfsh') } const k = $('#sbk'); k.hidden = !BACK[v]; k.innerHTML = ico('back', 20) + '<span>' + (v == 'cart' ? 'К каталогу' : 'Назад') + '</span>';
  document.body.classList.add('sh'); const sh = document.getElementById('sheet'); if (sh) sh.scrollTop = 0; navSync(); bar() }
function goHome() { if (needLogin()) return authView(); shMode = 'route'; rtDay = -1; rtAdd = false; rvK = ''; shopsView() }   // стартовая страница — маршрут на сегодня
function todayInfo() { // v33: «Сегодня» в профиле — точки маршрута и свои заявки за сегодня
  try { const cur = base.filter(b => inToday(b)), t0 = dayMs(Date.now()), L = allHist().filter(x => !x.del && isMine(x) && dayMs(x.ts || 0) == t0);
    return { done: cur.filter(b => doneToday(b)).length, all: cur.length, n: L.length, sum: L.reduce((a, x) => a + nz(x.sum), 0) } } catch (e) { return null } }
function moreView() { openSheet('more', 'Профиль'); const shp = document.getElementById('sheet'); if (shp) shp.classList.add('pfsh');   // v37.3: логотип и версия — внизу окна   // v33: макет «Профиль» — карточка с именем и «Сегодня», плитки, вид, блок администратора, «Выйти»
  const tile = (a, ic, t, sub, cls) => `<button class="mtl${cls ? ' ' + cls : ''}" data-a="${a}"><span class="mti">${ico(ic, 22)}</span><span class="mtt"><b>${t}</b><span class="m">${sub}</span></span></button>`;
  const d = todayInfo(), adm2 = CFG.API_URL && tok && role == 'admin';
  const nq = qN(), card = !CFG.API_URL ? '' : tok && me ? `<div class="pfc"><span class="pfh"><span class="pfa">${esc(me.slice(0, 1).toUpperCase())}</span><span class="pft"><b>${esc(me)}</b><span>${role == 'admin' ? 'Администратор' : 'Торговый'}</span></span><button class="pfx" data-a="out">Выйти</button></span>${d ? `<span class="pfd">Сегодня: <b>${d.done} из ${d.all}</b> ${pl3(d.all, 'точки', 'точек', 'точек')} · <b>${d.n}</b> ${plZ(d.n)} · <em>${tg(d.sum)}</em></span>` : ''}${nq ? `<span class="pfd pfq">Ждут отправки: <b>${nq}</b>. Выйти можно после отправки: эти данные записаны от имени «${esc(me)}».</span>` : ''}</div>`   // v36: «Выйти» — в карточке; отдельного экрана «Профиль» больше нет
    : `<div class="pfc"><span class="pfh"><span class="pfa">${ico('user', 22)}</span><span class="pft"><b>Вход не выполнен</b><span>${qN() ? 'ждут отправки: ' + qN() : 'войдите, чтобы отправлять заявки'}</span></span></span><button class="send acc" data-a="auth">Войти</button></div>`;
  $('#sb').innerHTML = card + `<div class="mtg">${tile('drafts', 'folder', 'Черновики', drafts.length ? 'сохранено: ' + drafts.length : 'пока пусто', 'acc')}${tile('set', 'sliders', 'Настройки', 'города, прайс, данные')}</div>`
    + (adm2 ? `<div class="pfs"><span>АДМИНИСТРАТОР</span></div><div class="mtg">${tile('adm', 'user', 'Доступ и профили', 'приглашения, роли, проверка', 'adm')}${srvV >= 31 ? tile('prods', 'bag', 'Товары и цены', [P.some(p => p.pm) ? 'продвигаем: ' + P.filter(p => p.pm).length : '', canP() && offL.length ? 'снято: ' + offL.length : ''].filter(Boolean).join(' · ') || (canP() ? 'цены, продвижение, снятые' : 'продвижение товаров'), 'adm') : ''}</div>` : '')
    + (standalone ? '' : `<button class="pfi" data-a="inst">${ico('plus', 20)}<span class="mtt"><b>Установить на главный экран</b><span class="m">значок приложения на телефоне</span></span></button>`)
    + `<div class="pff"><span class="pfl"><img src="logo.jpg" alt="Логотип Али-Баба"></span><span class="m">Али-Баба · версия ${VER}</span></div>`;
}
const needLogin = () => !!CFG.API_URL && !tok && !LS('pending');   // входа нет (не входили, вышли или сервер отозвал доступ); неотвеченный вопрос «Отправлено?» важнее экрана входа
function closeSheet() { if (view == 'auth' && needLogin()) return; saveSet(); selMode = false; selSet = new Set();   // экран входа нельзя смахнуть: без входа приложением не пользуются
  view = ''; admCode = null; document.body.classList.remove('sh'); navSync(); bar(); if (needLogin()) authView() }   // приглашение, показанное администратору, не переживает закрытия окна
function drawRc() { // выбор получателя в шапке — такой же селектор, как город; автоподбор по городу, можно сменить
  const el = $('#rch'); if (!rcp.length) { el.hidden = true; return } const c = rcPick(); el.hidden = false;
  el.innerHTML = rcp.map(r => `<option value="${esc(r.n)}">Кому: ${esc(r.n)}</option>`).join(''); el.value = c.n }
function rcPick() { // получатель: выбранный вручную, иначе подходящий по городу (приоритет: город указан → по умолчанию), иначе запасной номер из настроек
  if (!rcp.length) return { n: '', p: S.op, c: [] };
  const x = H.r && rcp.find(r => r.n == H.r); if (x) return x;
  const c = norm(H.c), sc = r => (r.c.length ? (r.c.some(k => norm(k) == c) ? 2 : -9) : 0) + (r.d ? 1 : 0), L = rcp.map(r => [sc(r), r]).sort((a, b) => b[0] - a[0]);
  return L[0][1];
}
const rcBlock = () => rcp.length < 2 ? '' : `<p class="m rcb">Получатель: <b>${esc(rcPick().n || 'запасной номер')}</b> · меняется на главном экране, под адресом</p>`;
const rtSeg = () => S.mode == 'vat' && retroOK() ? `<div class="seg rts" role="group" aria-label="Ретро-цены">${[['0', 'Обычные цены'], ['1', 'Ретро']].map(([k, t]) => `<button data-a="rt" data-v="${k}" class="${(k == '1') == rtOn() ? 'on' : ''}" aria-pressed="${(k == '1') == rtOn()}">${t}</button>`).join('')}</div>` : '';   // v38: ретро — подпункт «с НДС»: цены из колонки «Ретро-цена»
function vatBar() { // v33: режим цен — переключатель на всю ширину; под ним — откуда взята норма точки или предупреждение, что режим не совпадает
  const nm = vatNorm(curShop(), eo), m = S.mode;
  const hint = nm && nmMis(nm) ? `<div class="sw q">${nm.set ? 'В карточке магазина выбрано: ' + ML[nm.m] : 'Последняя заявка в этот магазин была ' + ML[nmK(nm)]}</div>` : nm ? `<p class="m vth">${nm.set ? 'Как выбрано в карточке магазина' : 'Как в прошлой заявке в эту точку'}</p>` : '';
  return `<div class="vatb"><div class="seg">${['vat', 'net'].map(k => `<button data-a="mode" data-v="${k}" class="${m == k ? 'on' : ''}">${k == 'vat' ? 'Цены с НДС' : 'без НДС'}</button>`).join('')}</div>${rtSeg()}${hint}</div>`;
}
let tOpen = false;   // v34: раскрыть «Время заявки» один раз (после вопроса о прошедшей поставке)
function cartView() { // v30: оформление по порядку — режим цен, магазин и дата, позиции, скидка и итог, время заявки, отправка. v33: вид — макет «Оформление заявки»
  if (view != 'cart') openSheet('cart', 'Ваша заявка'); const sh = document.getElementById('sheet'); if (sh) sh.classList.add('tl0');   // v33: заголовок крупно в странице, сверху только «К каталогу»
  const L = lines(), ls = lost(), lsB = ls.length ? `<div class="sw q ckeo"><b>Нет в прайсе, в заявку не ${ls.length > 1 ? 'войдут' : 'войдёт'}</b><span>${esc(lostT(ls))}. Если название изменилось, добавьте товар заново из каталога.</span><button class="ghost" data-a="lrm">Убрать из заявки</button></div>` : '';   // v38.4
  if (!L.length) { $('#sb').innerHTML = lsB + `<div class="empt">${ico('bag', 40)}<b>Заявка пуста</b><p class="m">Добавьте товары из каталога.</p></div><button class="send" data-a="nmain">К каталогу</button>`; return }
  const eoo = eo && histById(eo), banner = eo ? `<div class="sw q ckeo"><b>Правка заявки «${esc(eoo ? eoo.h.s : '')}»${eoo ? ' от ' + ft(eoo.ts) : ''}</b><span>Старая версия будет заменена.</span><button class="ghost" data-a="eoc">Отменить правку</button></div>` : '';
  const who = H.s ? `<div class="ckh"><div class="ckt"><small>МАГАЗИН</small><b>${esc(H.s)}</b>${H.a || H.c ? `<span class="m">${esc(H.a || H.c)}</span>` : ''}</div><button class="ocb" data-a="ochg">Сменить</button></div>`
    : `<div class="ckt"><small>МАГАЗИН</small><div class="sw bad">Магазин не указан</div><button class="ghost" data-a="ochg">Указать магазин</button></div>`;
  const dBlock = `<div class="sum ck">${who}<label class="ckd"><b class="ckl">Дата поставки</b><span class="ckdv"><span>${esc(fdw(H.d))}</span>${ico('cal', 20)}<input type="date" id="cd" min="${eo ? '' : minD()}" value="${esc(H.d || '')}" aria-label="Дата поставки"></span></label>${!H.dm && H.t > 0 ? '<p class="m ckdh">Поставка пересчитана от даты заявки</p>' : ''}</div>`;
  const items = L.map(p => { const id = esc(pid(p)), n = price(p), ch = n != p.pr;   // v37.7: ручной правки цены больше нет; «цена изменена» и «Вернуть цену» остались только для старой заявки с ручной ценой при её правке
    const pr = ch ? `<span class="ipc"><s>${fm(p.pr)}</s><b>${tg(n)} / ${esc(p.u)}</b></span><small class="m">цена изменена</small>`
      : `<span class="m">${p.g ? esc(p.g) + ' · ' : ''}${tg(n)} / ${esc(p.u)}${noRt(p) ? ' · без ретро' : ''}</span>${p.gone ? '<small class="m">нет в прайсе, цена из заявки</small>' : ''}`;
    return `<div class="it"><div class="ckr"><img src="${esc(picU(p.f, 't') || 'logo.jpg')}" data-o="${esc(p.f || 'logo.jpg')}" onerror="imgFb(this)" decoding="async" alt=""><div class="in"><b>${esc(p.n)}</b>${pr}</div><b class="ls">${tg(Math.round(n * qty(p)))}</b></div>
    <div class="cka"><div class="st"><button data-a="m" data-id="${id}" aria-label="Меньше">−</button><input data-q="${id}" inputmode="${frac(p) ? 'decimal' : 'numeric'}" value="${qf(qty(p))}" aria-label="Количество"><button data-a="p" data-id="${id}" aria-label="Больше">+</button></div>${p.u ? `<span class="cku">${esc(p.u)}</span>` : ''}<span class="sp"></span>${ch ? `<button class="lnk" data-a="reset" data-id="${id}">Вернуть цену</button>` : ''}<button class="lnk bad" data-a="rm" data-id="${id}">Убрать</button></div></div>`; }).join('');
  const sum = `<div class="sum cks"><b>Скидка на весь чек</b><div class="dc">${[0, 3, 5, 10].map(x => `<button data-a="disc" data-v="${x}" class="${disc == x ? 'on' : ''}">${x ? x + '%' : 'Нет'}</button>`).join('')}<input id="dc" inputmode="decimal" placeholder="свой" value="${[0, 3, 5, 10].includes(disc) ? '' : disc}" aria-label="Своя скидка, %"></div>
  <div class="ckt2"><div class="r"><span class="m">Сумма</span><b>${tg(total())}</b></div>${disc > 0 ? `<div class="r"><span class="m">Скидка ${disc}%</span><b>−${tg(total() - final())}</b></div>` : ''}</div><div class="r t"><span>Итого</span><span>${tg(final())}</span></div><div class="m ckm">цены ${ML[S.mode]}</div></div>`;
  const asB = asOn() ? (() => { const cur = asSel(eo && histById(eo)), names = [...new Set([me, ...trs, cur].filter(Boolean))].sort((x, y) => x == me ? -1 : y == me ? 1 : x.localeCompare(y, 'ru'));   // v36: администратор оформляет или переназначает заявку от имени торгового
    if (!asOpen && norm(cur) == norm(me)) return `<div class="asl"><span class="m">От имени: <b>${esc(cur)} (я)</b></span><button class="lnk" data-a="asop">изменить</button></div>`;
    return `<div class="sum ck cas"><label class="ckd"><b class="ckl">От имени</b><select id="cas" aria-label="От имени торгового">${names.map(n => `<option value="${esc(n)}" ${n == cur ? 'selected' : ''}>${esc(n)}${n == me ? ' (я)' : ''}</option>`).join('')}</select></label>${norm(cur) != norm(me) ? `<p class="m ckdh">Заявка засчитается торговому «${esc(cur)}»; в журнале будет видно, что оформили вы</p>` : ''}</div>` })() : '';
  const tBlock = `<details class="sc ck"${H.t > 0 || tOpen ? ' open' : ''}><summary>${ico('clock', 22)}<span class="cst">Время заявки<small class="m">${H.t > 0 ? 'указано вручную: ' + ft(H.t) : 'сейчас · менять, если приняли раньше'}</small></span></summary><input type="datetime-local" id="ots" max="${dtl(Date.now())}" value="${dtl(H.t > 0 ? H.t : Date.now())}"><p class="m" style="margin:6px 0 10px">Меняйте, только если заявку приняли раньше, а вносите сейчас.</p></details>`;
  const pcB = pcm ? `<div class="sw q ckeo"><b>Цены изменились</b><span>${esc(pcm)}</span><button class="ghost" data-a="pcok">Понятно</button></div>` : '';   // v39.2
  $('#sb').innerHTML = `<h3 class="ckhd">Ваша заявка</h3><p class="m ckc">${L.length} ${pl3(L.length, 'позиция', 'позиции', 'позиций')}</p>` + vatBar() + banner + pcB + lsB + dBlock + asB + tBlock + `<div class="cki">${items}</div>` + sum +
    `${rcBlock()}${eo ? `<button class="send" data-a="esave">${ico('check', 20)} Сохранить изменение</button>` : `<button class="send" data-a="send">${ico('send', 22)} Отправить в WhatsApp</button>`}${eo ? '' : '<button class="ghost" data-a="dsave">Сохранить как черновик</button>'}${eo ? '<button class="lnk clr2" data-a="eoc">Отменить правку</button>' : `<button class="lnk bad clr2" data-a="new">${ico('trash', 18)} Очистить заявку</button>`}`;   // v34: в правке «Очистить» только выходила из правки — путали с удалением
  tOpen = false;
}
let asOpen = false;
const asOn = () => !!(CFG.API_URL && tok && role == 'admin' && srvV >= 36);   // v36: выбор «От имени» — только администратору и только при Code.gs 36
const asSel = old => asOn() ? (H.as || (eo && old ? trOf(old) || me : me)) : '';
const dtl = t => { const d = new Date(t); return new Date(t - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16) };   // местное время в формате поля datetime-local
const ft = ts => ts ? new Date(ts).toLocaleString('ru', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
/* v35. «История» — история и итоги одним блоком (по образцу «Финансов»): период — день / неделя (с понедельника) / месяц / год, листается ‹ ›.
   Итоги за этот же период считает сервер (q: 'per'; торговый — свои, администратор — все или выбранного торгового) — те же заявки, что в списке, поэтому числа сходятся.
   Список — из загруженного окна (свои 30 дн., чужие 7 дн.) или с сервера за период (q: 'range'); год — по месяцам, нажатие открывает месяц */
const HP = [['d', 'День'], ['w', 'Неделя'], ['m', 'Месяц'], ['y', 'Год']], MN = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
let hP = HP.some(x => x[0] == LS('hp')) ? LS('hp') : 'd', stC = null, stBusy = '', stErr = '';   // stC — итоги по ключу «кто|период|начало» (сбрасывается, когда сервер принял заявку или удаление)
function pRange(p, t) { const d = new Date(t || Date.now()); d.setHours(0, 0, 0, 0);   // [начало, конец) периода, в который попадает момент t, в местном времени
  if (p == 'w') d.setDate(d.getDate() - (d.getDay() + 6) % 7); else if (p == 'm') d.setDate(1); else if (p == 'y') d.setMonth(0, 1);
  const e = new Date(d); if (p == 'd') e.setDate(e.getDate() + 1); else if (p == 'w') e.setDate(e.getDate() + 7); else if (p == 'm') e.setMonth(e.getMonth() + 1); else e.setFullYear(e.getFullYear() + 1);
  return [d.getTime(), e.getTime()] }
const pShift = (p, a, k) => { const d = new Date(a); if (p == 'd') d.setDate(d.getDate() + k); else if (p == 'w') d.setDate(d.getDate() + 7 * k); else if (p == 'm') d.setMonth(d.getMonth() + k); else d.setFullYear(d.getFullYear() + k); return pRange(p, d.getTime() + 6 * 36e5)[0] };
const dMon = t => new Date(t).toLocaleDateString('ru', { day: 'numeric', month: 'short' }).replace('.', '');   // «16 окт»
function lblDay(d) { const t0 = dayMs(Date.now()); return d == t0 ? 'Сегодня · ' + dMon(d) : d == dayMs(Date.now() - 864e5) ? 'Вчера · ' + dMon(d) : new Date(d).toLocaleDateString('ru', { weekday: 'short' }) + ', ' + dMon(d) }
function pLabel(p, a) { const d = new Date(a), cur = pRange(p, Date.now())[0];
  if (p == 'd') return lblDay(a);
  if (p == 'w') { const e = new Date(a); e.setDate(e.getDate() + 6); const r = d.getMonth() == e.getMonth() ? d.getDate() + '–' + dMon(e.getTime()) : dMon(a) + ' – ' + dMon(e.getTime());
    return (a == cur ? 'Эта неделя · ' : a == pShift('w', cur, -1) ? 'Прошлая неделя · ' : '') + r }
  if (p == 'm') return MN[d.getMonth()] + ' ' + d.getFullYear();
  return String(d.getFullYear()) }
const TOD = { d: 'К сегодняшнему дню', w: 'К этой неделе', m: 'К этому месяцу', y: 'К этому году' };
async function loadPer(key, body) { // итоги периода с сервера; повтор — не чаще раза в минуту, ошибка не повторяется по кругу из перерисовки
  if (stBusy || !CFG.API_URL || !tok || srvV < 35) return; stC = stC || {}; const c = stC[key]; if (c && Date.now() - c.at < 6e4) return;
  if (!navigator.onLine) { stErr = 'нет связи'; return } if (c && c.err && Date.now() - c.at < 15e3) return;
  stBusy = key; try { const r = await call(Object.assign({ q: 'per' }, body)); (stC = stC || {})[key] = r && r.ok && r.cur ? { at: Date.now(), d: r } : { at: Date.now(), err: 'сервер не отдал итоги' }; stErr = '' }
  catch (e) { (stC = stC || {})[key] = { at: Date.now(), err: e && e.message || 'ошибка' } } finally { stBusy = '' }
  if (view == 'hist') histView() }
const needP = (k, a, mine) => !!(CFG.API_URL && a < winFrom(mine) && !(dayC[k] && Date.now() - dayC[k].t < 12e4));   // период начинается раньше загруженного окна — нужен запрос
async function loadRange(k, a, e) { const r = await call({ q: 'range', from: a, to: e, undo: CFG.UNDO_HOURS }); dayC[k] = { t: Date.now(), hist: safeL(r.hist) } }
function histView() { // вкладки «Мои» / «Все заявки»; период и листание; итоги периода; заявки периода; ниже — «Недавно удалённые» (свои; у администратора — и чужие, удалённые им)
  openSheet('hist', 'История'); const now = Date.now(), win = CFG.UNDO_HOURS * 36e5, mine = histTab == 'mine', p = hP;
  histDay = pRange(p, histDay || now)[0]; const a = histDay, e = pRange(p, a)[1], cur0 = pRange(p, now)[0], k = 'p:' + a + ':' + e, yr = p == 'y';
  if (!yr && needP(k, a, mine) && !dayBusy && dayErr != k) { dayBusy = k;   // период старше загруженного окна — заявки за него с сервера
    loadRange(k, a, e).then(() => { if (dayErr == k) dayErr = 0 }).catch(() => { dayErr = k }).finally(() => { dayBusy = 0; if (view == 'hist') histView() }) }
  const all = allHist(), inP = x => (x.ts || 0) >= a && (x.ts || 0) < e, loading = !yr && needP(k, a, mine) && dayErr != k, failed = !yr && needP(k, a, mine) && dayErr == k;
  const inT = x => mine || !hTr || trOf(x) == hTr, act = yr ? [] : all.filter(x => !x.del && (!mine || isMine(x)) && inP(x) && inT(x)), trash = mine ? all.filter(x => x.del && now - x.del < win && (isMine(x) || (canDel(x) && delByMe(x)))) : [];   // v34: у администратора — и чужие, удалённые им
  const left = x => { const m = Math.max(1, Math.round((win - (now - x.del)) / 6e4)); return m >= 60 ? Math.floor(m / 60) + ' ч ' + (m % 60) + ' мин' : m + ' мин' };
  const nMine = all.filter(x => !x.del && isMine(x) && inP(x)).length, nAll = all.filter(x => !x.del && inP(x) && (!hTr || trOf(x) == hTr)).length;
  const names = [...new Set([...trs, ...all.map(x => x.trader)].filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ru')), trSel = CFG.API_URL && !mine ? `<select id="htr" class="htrs"><option value="">Все торговые</option>${names.map(n => `<option ${n == hTr ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>` : '';
  const tabs = CFG.API_URL ? `<div class="seg htab">${[['mine', 'Мои' + (yr ? '' : ' (' + nMine + ')')], ['all', 'Все заявки' + (yr ? '' : ' (' + nAll + ')')]].map(([k, t]) => `<button data-a="htab" data-v="${k}" class="${histTab == k ? 'on' : ''}">${t}</button>`).join('')}</div>` : '';
  const sumAll = act.reduce((s, x) => s + (+x.sum || 0), 0), stats = yr ? '' : loading ? 'Загружаю…' : failed ? '—' : act.length + ' ' + plZ(act.length) + ' · ' + tg(sumAll);
  const tm = ts => p == 'd' ? new Date(ts || 0).toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' }) : ft(ts);   // день — только время
  const seg = `<div class="seg sg4 hps">${HP.map(([q, t]) => `<button data-a="hp" data-v="${q}" class="${p == q ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  const plate = `<div class="day"><button class="dnb" data-a="dprev" aria-label="Назад">${ico('back', 22)}</button><label class="dl"><span>${esc(pLabel(p, a))}</span><small>${stats}</small><input type="date" id="dp" value="${isoDay(a)}" max="${isoDay(dayMs(now))}" aria-label="Выбрать дату"></label><button class="dnb" data-a="dnext" ${a >= cur0 ? 'disabled' : ''} aria-label="Вперёд">${ico('chev', 22)}</button></div><div class="dsw">${a != cur0 ? `<button class="lnk dall dtd" data-a="dtoday">${TOD[p]}</button>` : ''}</div>`;
  // итоги периода — с сервера; без сервера (или старый Code.gs) — по списку на устройстве
  const who = mine ? 'me' : hTr || '*', pv = pShift(p, a, -1), bks = yr ? MN.map((x, i) => [new Date(new Date(a).getFullYear(), i, 1).getTime(), new Date(new Date(a).getFullYear(), i + 1, 1).getTime()]) : [], sk = who + '|' + p + '|' + a;
  if (CFG.API_URL && tok && srvV >= 35) loadPer(sk, { cur: [a, e], prev: [pv, a], bk: bks, who });
  const sc = stC && stC[sk], d = sc && sc.d, nn = z => nz(z.n) + ' ' + plZ(nz(z.n)), whoL = mine ? 'мои заявки' : hTr ? esc(hTr) : 'все торговые';   // v36: итоги всех видны всем
  const tot = !CFG.API_URL || !tok || srvV < 35 ? (yr ? '' : `<div><div class="stn">${tg(sumAll)}</div><div class="m">${nn({ n: act.length })} · по заявкам на устройстве</div></div>`)
    : !d ? `<div class="m">${sc && sc.err ? 'Итоги не загрузились: ' + esc(sc.err) : stErr ? 'Итоги не загрузились: ' + esc(stErr) : 'Загружаю итоги…'}</div>`
    : `<div><div class="stn">${tg(d.cur.sum)}</div><div class="m">${nn(d.cur)}</div></div><div class="stpv"><span><span>${esc(pLabel(p, pv))}</span><small>${nn(d.prev)}</small></span><b>${tg(d.prev.sum)}</b></div>`   // прошлый такой же период — его же подписью («Прошлая неделя · 5–11 окт», «Сентябрь 2026»)
      + (d.all && d.cur.by ? `<div class="stb">${Object.keys(d.cur.by).sort((x, y) => nz(d.cur.by[y].sum) - nz(d.cur.by[x].sum)).map(n => `<div class="r"><span>${esc(n)}</span><b>${tg(d.cur.by[n].sum)} <small class="m">· ${nn(d.cur.by[n])}</small></b></div>`).join('') || '<div class="m">Заявок нет</div>'}</div>` : '');
  const sts = tot ? `<div class="sts"><div class="sth"><b class="stt">Итоги</b><span>${whoL}</span></div>${tot}</div>` : '';
  const emptyMsg = loading ? '<p class="empty">Загружаю заявки за этот период…</p>' : failed ? '<p class="empty">Нет связи: заявки за этот период не загружены.<br><button class="ocb" data-a="dretry" style="margin-top:12px">Повторить</button></p>' : '<p class="empty">' + (p == 'd' ? 'За этот день заявок нет' : 'За этот период заявок нет') + '</p>';
  const card = x => `<div class="hc"><button class="hch" data-a="hd" data-v="${esc(x.id)}"><span class="hct"><b>${esc(x.h.s || '—')}${x.h.a && sameName(x.h.s, x.h.c).length > 1 ? ' · ' + esc(x.h.a) : ''} ›</b>${!mine || !isMine(x) || x.by || x.as ? `<span class="m who">${ico('user', 14)} ${trLbl(x)}</span>` : ''}<span class="m">Создана ${tm(x.ts)}${x.ed ? ' · изменена ' + ft(x.ed) : ''} · поставка ${fd(x.h.d)}${!mine && x.h.c ? ' · ' + esc(x.h.c) : ''}</span></span><b class="amt">${tg(x.sum)}</b></button>${CFG.API_URL && outbox.some(y => y.id == x.id) ? `<div class="hcp">${pendChip()}${syncErr ? '<button data-a="sretry" class="rtry">Отправить ещё раз</button>' : ''}</div>` : ''}
    <div class="hcb"><button class="hrep" data-a="rep" data-v="${esc(x.id)}">Заказать снова</button>${canEdit(x) ? `<button class="hed" data-a="hedit" data-v="${esc(x.id)}" aria-label="Изменить заявку">${ico('edit', 16)} Изменить</button>` : ''}${canDel(x) ? `<button class="x" data-a="hdel" data-v="${esc(x.id)}" aria-label="Удалить заявку">${ico('trash', 18)}</button>` : ''}</div></div>`;
  const tLeft = trash.length ? trash.reduce((a, x) => x.del > a.del ? x : a) : null;   // «вернуть можно ещё …» — по последней удалённой
  let list = '';
  if (yr) { const y = new Date(a).getFullYear(), bk = d && Array.isArray(d.bk) ? d.bk : null;   // год — по месяцам: сумма и число заявок, нажатие открывает месяц
    list = `<div class="hmy">${MN.map((m, i) => { const t = new Date(y, i, 1).getTime(); if (t > now) return ''; const z = bk && bk[i]; return `<button class="hmr" data-a="hpm" data-v="${t}"><span>${m}</span><small class="m">${z ? nn(z) : ''}</small><b>${z ? tg(z.sum) : '…'}</b></button>` }).reverse().join('')}</div>` }
  else { let last = -1; list = act.map(x => { const dd = dayMs(x.ts || 0), h = p != 'd' && dd != last ? (last = dd, (() => { const z = act.filter(y => dayMs(y.ts || 0) == dd); return `<h3 class="sub hdd">${esc(lblDay(dd))} · ${z.length} · ${tg(z.reduce((s, y) => s + (+y.sum || 0), 0))}</h3>` })()) : ''; return h + card(x) }).join('') || emptyMsg }   // неделя и месяц — по дням
  $('#sb').innerHTML = tabs + trSel + seg + plate + sts + `<div class="hcl">${list}</div>` + `<button class="ghost hxb" data-a="hxp">${ico('down', 18)} Выгрузить заявки</button>`   // 37.11; 38.2: кнопка называлась «Выгрузить в Excel» — теперь из тех же данных можно получить и текст
  + (trash.length ? `<details class="htr" data-o="htr"${dOpen('htr')}><summary>${ico('trash', 20)}<span><b>Недавно удалённые: ${trash.length}</b> · вернуть можно ещё ${left(tLeft)}</span></summary>` + trash.map(x => `<div class="hc hcd"><div class="hch"><span class="hct"><b>${esc(x.h.s || '—')}</b><span class="m">${ft(x.ts)} · ${tg(x.sum)}${isMine(x) ? '' : ' · ' + esc(x.trader)}</span><span class="m">Можно вернуть ещё ${left(x)}</span>${delq.some(o => o.id == x.id) ? '<span class="m">' + pendChip() + ' (удаление)</span>' : ''}</span><button class="ocb" data-a="hres" data-v="${esc(x.id)}">Вернуть</button></div></div>`).join('') + '</details>' : '');
}
/* v39. Товары и цены (администратор, Code.gs 39): добавить, изменить цены, снять с продажи, вернуть. Пишет сервер сразу в прайс; без связи правка не ставится в очередь — цену меняем только с подтверждением сервера */
const canP = () => !!(CFG.API_URL && tok && role == 'admin' && srvV >= 39);
let pdQ = '', pdF = 'all', pdAll = false, pe = null, peBusy = false, prBusy = false;   // pe — открытый товар: { k ('' — новый), from: '' (каталог) | 'prods', y }
const PRF = { exists: 'такой товар уже есть в прайсе (название, граммовка и единица совпадают)', exists_off: 'такой товар есть среди снятых с продажи. Верните его: «Профиль → Товары и цены → Сняты»', gone: 'товара нет в прайсе: его переименовали или убрали в таблице. Обновите прайс', twice: 'в прайсе две одинаковые строки с этим товаром. Уберите лишнюю в таблице', formula: 'эту цену в таблице считает формула. Измените её в самой таблице',
  noprice: 'сервер не нашёл лист прайса', pricehead: 'сервер не узнал заголовки прайса (нужны категория, название, граммовка, единица, цена без НДС и с НДС)', invalid: 'проверьте поля' }, PRFF = { n: 'название', c: 'категория', g: 'граммовка', u: 'единица', pn: 'цена без НДС', pv: 'цена с НДС', pt: 'ретро-цена (в прайсе нет такой колонки или число неверное)' };
const prcT = p => 'без НДС ' + (p.pn ? tg(p.pn) : '—') + ' · с НДС ' + (p.pv ? tg(p.pv) : '—') + (p.pt ? ' · ретро ' + tg(p.pt) : '');
/* Отметки товаров, которых уже нет в прайсе (переименованы, убраны), не показываем и не удаляем: они ни на что не влияют, а вернётся название — отметка снова действует.
   v39.1: один раздел вместо двух — цены, продвижение и снятые. Отметка «Продвигать» хранится на листе «Продвигать» (сервер с 31); добавление, цены и снятие — только при Code.gs 39 */
function prodList() { const q = norm(pdQ), f = L => L.filter(p => hit(p, q)).sort((a, b) => a.n.localeCompare(b.n, 'ru')), pr = new Set(promoL), full = canP(), tab = pdF == 'off' && !full ? 'all' : pdF;
  const row = (n, sub, price, bt) => `<div class="rr prr gdrow"><div class="rn"><b>${esc(n)}</b>${sub ? `<span class="m">${esc(sub)}</span>` : ''}${price ? `<span class="m">${price.split(' · ').map(t => `<span class="nw">${t}</span>`).join(' · ')}</span>` : ''}</div>${bt ? `<div class="rbs">${bt}</div>` : ''}</div>`, info = p => [p.g, p.u, p.c].filter(Boolean).join(' · ');
  const star = (k, m) => `<button class="rb2 ${m ? 'pmy' : 'no'}" data-a="prm" data-id="${esc(k)}" data-v="${m ? 0 : 1}">${ico(m ? 'check' : 'star', 18)}<span>${m ? 'Продвигаем' : 'Продвигать'}</span></button>`;
  const chip = (v, t, n) => `<button class="chip${tab == v ? ' on' : ''}" data-a="pdf" data-v="${v}">${t} <em>${n}</em></button>`, nPm = P.filter(p => p.pm).length;
  const chips = `<div class="chips shfc">${chip('all', 'Все', P.length)}${chip('pm', 'Продвигаем', nPm)}${full ? chip('off', 'Сняты', offL.length) : ''}</div>`, none = t => `<p class="empty">${q ? 'Ничего не найдено' : t}</p>`;
  if (tab == 'off') return chips + (f(offL).map(p => row(p.n, info(p) + (pr.has(pid(p)) || p.pc ? ' · после возврата снова будет продвигаться' : ''), prcT(p), `<button class="rb2 v" data-a="pon" data-id="${esc(pid(p))}">Вернуть</button>`)).join('') || none('Снятых с продажи товаров нет'));
  const A = f(tab == 'pm' ? P.filter(p => p.pm) : P), L = pdAll ? A : A.slice(0, 80);
  return chips + (tab == 'pm' ? '<p class="m" style="margin:0 2px 10px">Эти товары все торговые видят во вкладке «Продвигать» и с меткой «Продвигаем».</p>' : '')
    + (L.map(p => { const k = pid(p); return row(p.n, info(p) + (p.pc ? ' · «Продвигать» отмечено в прайсе' : ''), prcT(p), (full ? `<button class="rb2 no" data-a="pe" data-v="prods" data-id="${esc(k)}">Изменить</button>` : '') + (p.pc && !pr.has(k) ? '' : star(k, pr.has(k)))) }).join('') || none(tab == 'pm' ? 'Пока ничего не продвигаем. Нажмите «Продвигать» у товара во вкладке «Все».' : 'В прайсе нет товаров'))
    + (A.length > L.length ? `<button class="ghost" data-a="pdall">Показать все: ${A.length}</button>` : '') }
function prodsView() { openSheet('prods', 'Товары и цены');
  $('#sb').innerHTML = (canP() ? `<button class="ghost" style="margin:0 0 10px" data-a="pnew" data-v="prods">${ico('plus', 20)} Добавить товар</button>` : '') + `<input id="pdq" type="search" placeholder="Найти товар" value="${esc(pdQ)}"><div id="pdl">${prodList()}</div>` }
function prodBack() { const f = pe && pe.from, y = pe && pe.y; pe = null; if (f != 'prods') { closeSheet(); return drawList() } prodsView(); const sh = document.getElementById('sheet'); if (sh && y) sh.scrollTop = y }
function prodEd(k, from) { const p = k ? P.find(x => pid(x) == k) : null; if (k && !p) return say('Товара уже нет в каталоге. Обновите прайс.');
  const sh = document.getElementById('sheet'); pe = { k: k || '', from: from || '', y: from && sh ? sh.scrollTop : 0 }; TAB.prod = from ? 'more' : 'main'; openSheet('prod', p ? 'Товар' : 'Новый товар');
  const nf = (id, t, v, opt) => `<label><b>${t}${opt ? ' <span class="m">— необязательно</span>' : ''}</b><input id="${id}" inputmode="decimal" autocomplete="off" placeholder="₸" value="${v ? String(v).replace('.', ',') : ''}"></label>`, un = [...new Set(['шт', 'кг', 'кор', ...P.map(x => x.u)])], c0 = !p && P.some(x => x.c == cat) ? cat : '';
  $('#sb').innerHTML = (p ? `<div class="sum pdh9"><b>${esc(p.n)}</b><span class="m">${esc([p.g, p.u, p.c].filter(Boolean).join(' · '))}</span></div>` : '') + `<div class="sum frm">${p ? '' : `<label><b>Название</b><input id="pen" maxlength="150" autocomplete="off" placeholder="Например: Финики в шоколаде"></label><label><b>Категория</b><input id="pec" maxlength="60" list="pecl" autocomplete="off" placeholder="Выберите или впишите" value="${esc(c0)}"><datalist id="pecl">${[...new Set(P.map(x => x.c))].map(c => `<option value="${esc(c)}"></option>`).join('')}</datalist></label><label><b>Граммовка <span class="m">— у весового пусто</span></b><input id="peg" maxlength="40" autocomplete="off" placeholder="Например: 150г"></label><label><b>Единица</b><select id="peu">${un.map(u => `<option>${esc(u)}</option>`).join('')}</select></label>`}
  ${nf('pnn', 'Цена без НДС', p && p.pn)}${nf('pnv', 'Цена с НДС', p && p.pv)}${hasRt ? nf('pnt', 'Ретро-цена', p && p.pt, true) : ''}</div><p class="m" style="margin:10px 2px">Обе цены вписываются вручную. У остальных ${p ? 'новая цена' : 'товар'} появится через несколько минут: Google обновляет прайс с задержкой.${p ? '' : ' Фото добавляется как раньше — через таблицу.'}</p>
  <button class="send" data-a="psave">${ico('check', 20)} ${p ? 'Сохранить цены' : 'Добавить товар'}</button>${p ? '<button class="lnk bad clr2" data-a="poff">Снять с продажи</button>' : ''}` }
function pxPut(r, old) { const p = { ...(old || { f: '', pc: false }), ...r, pr: 0, hot: false, pm: false }, k = pid(p); px = px.filter(x => x.k != k); px.push({ k, p, off: !!r.off, at: Date.now() }); LS('px', px);   // подтверждённая сервером правка — сразу в каталог
  P = pxMix(P, offL); if (![FAV, HOT, PRV, PRM, 'Все'].includes(cat) && !P.some(x => x.c == cat)) cat = 'Все'; applyMode(); applyFlags(); drawChips(); drawList(); bar() }
async function pCall(body, old) { // true — сервер записал; иначе объясняет, что не так, и ничего не меняет
  if (peBusy) return false; peBusy = true; const bt = document.querySelector('[data-a="psave"]'); if (bt) bt.disabled = true;
  try { const r = await call({ admin: { op: 'price', ...body } }); if (r && r.applied && r.p) { pxPut(r.p, old); return true }
    if (r && r.reason == 'changed' && r.p) { pxPut(r.p, old); if (view == 'prod' && pe && pe.k) prodEd(pe.k, pe.from); say('Цены этого товара уже изменили в таблице.\nСейчас: ' + prcT(r.p) + '. Проверьте и сохраните ещё раз.'); return false }
    say('Не сохранено: ' + (PRF[r && r.reason] || (r && r.reason) || 'неизвестный ответ сервера') + (r && r.reason == 'invalid' && r.f ? ' — ' + (PRFF[r.f] || r.f) : '') + '.'); return false }
  catch (e) { say(e && e.auth ? 'Нужно войти заново.' : 'Нет ответа от сервера: ' + (e && e.message == 'Failed to fetch' ? 'проверьте связь' : e && e.message || 'ошибка') + '.\nПовторите: второй раз товар не добавится.'); return false }
  finally { peBusy = false; const b2 = document.querySelector('[data-a="psave"]'); if (b2) b2.disabled = false } }
async function prodSave() { if (!pe || peBusy) return; const g = id => { const e = document.getElementById(id); return e ? String(e.value || '').replace(/\s+/g, ' ').trim() : '' }, bad = id => { const t = g(id); return t && !/^\d[\d ]*([.,]\d{1,2})?$/.test(t) }, k = pe.k, from = pe.from, old = k ? P.find(x => pid(x) == k) : null;
  if (['pnn', 'pnv', 'pnt'].some(bad)) return say('Цена — только число, например 1500 или 1500,50.');
  const pr = id => num(g(id).replace(/ /g, '')), pn = pr('pnn'), pv = pr('pnv'), pt = hasRt ? pr('pnt') : 0; if (!(pn > 0) || !(pv > 0)) return say('Укажите обе цены: без НДС и с НДС.');
  const b = { act: k ? 'edit' : 'add', pn, pv, pt };
  if (k) { if (!old) return say('Товара уже нет в каталоге. Обновите прайс.'); if (old.pn == pn && old.pv == pv && old.pt == pt) return prodBack(); b.key = k; b.prev = { pn: old.pn, pv: old.pv, pt: old.pt } }
  else { b.n = g('pen'); b.g = g('peg'); b.u = g('peu') || 'шт'; const c = g('pec'), same = [...new Set(P.map(x => x.c))].find(x => norm(x) == norm(c)); if (!b.n) return say('Впишите название товара.'); if (!c) return say('Выберите категорию.');
    if (/\|/.test(b.n + b.g) || /^[=+\-@]/.test(b.n) || /^[=+\-@]/.test(b.g) || /^[=+\-@]/.test(c)) return say('Уберите знак «|» и знаки = + − @ в начале.'); b.c = same || c;
    if (P.some(x => norm(pid(x)) == norm(b.n + '|' + b.g + '|' + b.u))) return say('Такой товар уже есть в каталоге. Чтобы поменять цену, нажмите у него «Изменить».');
    if (!same && !await ask('Новая категория «' + c + '»?\nВ прайсе такой ещё нет.', 'Создать категорию')) return }
  const big = old && ['pn', 'pv', 'pt'].filter(f => old[f] > 0 && b[f] > 0 && Math.abs(b[f] / old[f] - 1) > .3).map(f => fm(old[f]) + ' → ' + tg(b[f]));   // защита от лишнего нуля
  if (big && big.length && !await ask('Цена меняется больше чем на 30 %.\n' + big.join('; ') + '. Всё верно?', 'Да, сохранить')) return;
  if (pv < pn && !await ask('Цена с НДС меньше цены без НДС.\nВсё верно?', 'Да, сохранить')) return;
  if (await pCall(b, old)) { if (view == 'prod') { pe = { k, from, y: pe ? pe.y : 0 }; prodBack() } toast(k ? 'Цены сохранены' : 'Товар добавлен') } }
async function prodOff() { const p = pe && P.find(x => pid(x) == pe.k); if (!p || peBusy) return; const k = pid(p);
  if (!await ask('Снять «' + p.n + (p.g ? ' ' + p.g : '') + '» с продажи?\nТорговые перестанут видеть товар в каталоге. Старые заявки не изменятся, вернуть можно: «Профиль → Товары и цены → Сняты».', 'Снять с продажи', '', true)) return;
  if (await pCall({ act: 'off', key: k }, p)) { if (view == 'prod') prodBack(); toast('«' + p.n + '» снят с продажи', () => prodOn(k)) } }
async function prodOn(k) { const p = offL.find(x => pid(x) == k); if (!p) return; if (await pCall({ act: 'on', key: k }, p)) { toast('«' + p.n + '» снова в продаже'); if (view == 'prods') $('#pdl').innerHTML = prodList() } }
function histDetail(id) { // полная карточка заявки. v33: шапка как у карточки магазина, позиции и итог — как в оформлении
  const x = histById(id); if (!x) return; openSheet('hd', 'Заявка'); const R = (k, v) => `<div class="r"><span class="m">${k}</span><b>${v}</b></div>`, pend = CFG.API_URL && outbox.some(y => y.id == x.id);
  const rows = x.items ? x.items.map(t => `<div class="hdi"><span class="hdt"><b>${esc(t.n)}${t.g ? ' (' + esc(t.g) + ')' : ''}</b><span class="m">${qf(t.q)} ${esc(t.u)} × ${t.o != t.p ? `<s>${fm(t.o)}</s> ` : ''}${tg(t.p)}${t.nr ? ' · без ретро' : ''}</span></span><b>${tg(Math.round(t.p * t.q))}</b></div>`).join('')
    : `<pre class="hdx">${esc(x.text || '')}</pre>`;
  $('#sb').innerHTML = `<div class="shh"><span class="shk">ЗАЯВКА · ${esc(ft(x.ts))}</span><h3 class="shn">${esc(x.h.s || '—')}</h3>${x.h.a || x.h.c ? `<span class="m shnt">${esc([x.h.a, x.h.c].filter(Boolean).join(' · '))}</span>` : ''}<div class="shp"><span class="pl">${x.m == 'vat' ? (x.rt ? 'с НДС, ретро' : 'с НДС') : 'без НДС'}</span>${x.disc ? `<span class="pl">скидка ${nz(x.disc)}%</span>` : ''}${pend ? pendChip() : ''}</div></div>
  <div class="sum hdm">${R('Поставка на', fd(x.h.d) || '—')}${R('Торговый', trLbl(x))}${x.rc && x.rc.n ? R('Получатель', esc(x.rc.n)) : ''}${R('Создана', ft(x.ts))}${x.ed ? R('Изменена', ft(x.ed)) : ''}</div>
  <div class="sum hdl"><b class="hdh">Товары${x.items ? ' · ' + x.items.length : ''}</b>${rows}<div class="r t"><span>Итого</span><span>${tg(x.sum)}</span></div></div>
  ${canEdit(x) ? `<button class="send" data-a="hedit" data-v="${esc(x.id)}">${ico('edit', 20)} Изменить заявку${CFG.API_URL && role == 'admin' ? '' : ` <small class="hdlft">ещё ${Math.max(1, Math.round((CFG.EDIT_HOURS * 36e5 - (Date.now() - (x.rg || x.ts || 0))) / 36e5))} ч</small>`}</button>` : ''}<button class="${canEdit(x) ? 'ghost' : 'send'}" data-a="rep" data-v="${esc(x.id)}">${ico('undo', 18)} Заказать снова</button><button class="ghost" data-a="hcopy" data-v="${esc(x.id)}">Скопировать текст</button>${canDel(x) ? `<button class="lnk bad clr2" data-a="hdel" data-v="${esc(x.id)}">${ico('trash', 18)} Удалить заявку</button>` : ''}`;
}
/* ============ 6а. ВИД: тема и размер текста (только на этом устройстве, ключ ui; применяется сразу, без «Сохранить») ============ */
const TH = [['light', 'Светлая'], ['dark', 'Тёмная'], ['sys', 'Авто']], FS = [[0, 'Обычный'], [1, 'Крупный'], [2, 'Очень крупный']], CV = [['grid', 'Плиткой'], ['list', 'Списком']];
let UI = LS('ui'); if (!UI || typeof UI != 'object' || Array.isArray(UI)) UI = {};
UI.th = TH.some(t => t[0] == UI.th) ? UI.th : 'light'; UI.fs = [0, 1, 2].includes(UI.fs) ? UI.fs : 0; UI.cv = UI.cv == 'list' ? 'list' : 'grid'; UI.nav = UI.nav == 'maps' ? 'maps' : '2gis';   // cv — вид каталога (по умолчанию плитка)   // по умолчанию светлая: на улице днём тёмная читается хуже
const darkMq = typeof matchMedia == 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;
function applyUI() {
  const r = document.documentElement, dark = UI.th == 'dark' || (UI.th == 'sys' && !!(darkMq && darkMq.matches));
  if (r && r.setAttribute) { r.setAttribute('data-theme', dark ? 'dark' : 'light'); r.setAttribute('data-fs', String(UI.fs)) }
  document.querySelectorAll('meta[name=theme-color]').forEach(m => m.setAttribute('content', dark ? '#0E100E' : '#F3F3EE'));
}
if (darkMq && darkMq.addEventListener) darkMq.addEventListener('change', () => { if (UI.th == 'sys') applyUI() });   // «Авто»: тема меняется вслед за системой
const NV = [['2gis', '2ГИС'], ['maps', 'Карты телефона']];   // v37.6: куда ведёт «Как проехать» (только на этом устройстве, ключ ui.nav)
const uiBlock = () => `<b>Тема</b><div class="seg sg3" style="margin:6px 0 4px">${TH.map(([k, t]) => `<button data-a="uith" data-v="${k}" class="${UI.th == k ? 'on' : ''}">${t}</button>`).join('')}</div><p class="m thh" style="margin:0 0 14px">«Авто» — светлая или тёмная, как в настройках телефона</p>
  <b>Размер текста</b><div class="seg sg3" style="margin:6px 0 14px">${FS.map(([k, t]) => `<button data-a="uifs" data-v="${k}" class="${UI.fs == k ? 'on' : ''}">${t}</button>`).join('')}</div>
  <b>Каталог товаров</b><div class="seg sg3" style="margin:6px 0 14px">${CV.map(([k, t]) => `<button data-a="uicv" data-v="${k}" class="${UI.cv == k ? 'on' : ''}">${t}</button>`).join('')}</div>
  <b>«Как проехать»</b><div class="seg" style="margin:6px 0 4px">${NV.map(([k, t]) => `<button data-a="uinv" data-v="${k}" class="${UI.nav == k ? 'on' : ''}" aria-pressed="${UI.nav == k}">${t}</button>`).join('')}</div><p class="m" style="margin:0 0 14px">2ГИС открывается с маршрутом до точки; если приложения нет, откроются обычные карты телефона.</p>
  <p class="m" style="margin:0 0 4px">Меняется сразу и только на этом телефоне.</p>`;
function saveSet() { // v37.2: города и запасной номер сохраняются при выходе из поля и при закрытии окна; пустой список городов не принимаем
  const op = $('#op'), ct = $('#ct'); if (!op || !ct || view != 'set') return; let ch = false;
  const o = op.value.trim() || CFG.OPERATOR, c = ct.value.split(',').map(x => x.trim()).filter(Boolean);
  if (o != S.op) { S.op = o; ch = true }
  if (c.length && c.join('|') != S.cities.join('|')) { S.cities = c; ch = true }
  if (ch) { LS('set', S); cities() }   // cities() сама добавляет город текущей заявки, если его убрали из списка
  op.value = S.op; ct.value = S.cities.join(', '); if (ch) toast('Сохранено') }
function setUI(k, v) { UI[k] = v; LS('ui', UI); applyUI(); if (k == 'cv') { drawCv(); drawList() } if (view == 'set') setView(); if (view == 'more') moreView() }
applyUI();
function setView() {
  openSheet('set', 'Настройки');
  const rl = rcp.length ? rcp.map(r => esc(r.n) + (r.c.length ? ' (' + esc(r.c.join(', ')) + ')' : '') + (r.d ? ' ★' : '') + ' · ' + esc(r.p)).join('<br>') + '<br><span class="m">Список ведётся на листе «Получатели» таблицы и общий для всех. Выбирается получатель на главном экране.</span>' : CFG.API_URL ? 'Список пуст: заполните лист «Получатели» (имя, телефон, города, по умолчанию). Пока заявки уходят на запасной номер.' : 'Общая база не подключена — заявки уходят на запасной номер.';
  $('#sb').innerHTML = `
  <details class="sc" open><summary>Вид</summary>${uiBlock()}</details>
  ${role == 'admin' && rdSrv() ? `<details class="sc" open><summary>Общий маршрут</summary><p class="m" style="margin:0 0 8px">Маршруты всех торговых на ближайшие 2 недели: «Маршрут» → «Другой день» → «Все». Вам он виден всегда.</p><div class="seg">${[[1, 'Виден торговым'], [0, 'Только администраторам']].map(([k, t]) => `<button data-a="shrt" data-v="${k}" class="${+cfgShare == k ? 'on' : ''}">${t}</button>`).join('')}</div></details>` : ''}
  <details class="sc"><summary>Города и прайс</summary><b>Города (через запятую)</b><input id="ct" value="${esc(S.cities.join(', '))}"><button class="ghost" data-a="rl">Обновить прайс</button>${standalone ? '' : `<button class="ghost" data-a="inst">${ico('plus', 18)} Установить на главный экран</button>`}</details>
  <details class="sc"><summary>Получатели</summary><p class="m" style="margin:0 0 8px;line-height:1.5">${rl}</p>
    <details class="mini"><summary>Запасной номер WhatsApp</summary><input id="op" inputmode="tel" value="${esc(S.op)}" placeholder="77001234567"><p class="m" style="margin:0">Используется, только если лист «Получатели» пуст. Код страны и номер, без + и пробелов.</p></details></details>
  <details class="sc"><summary>Файлы</summary><p class="m" style="margin:0 0 8px">Выгрузка заявок в Excel — в «Истории», кнопка внизу. Файл данных телефона переносит черновики, избранное и неотправленное на другой телефон или на другой адрес сайта.</p><button class="ghost" data-a="bak">${ico('down', 18)} Сохранить данные устройства (файл)</button><button class="ghost" data-a="imp">${ico('up', 18)} Загрузить данные из файла</button><input type="file" id="impf" accept=".json,application/json" hidden></details>
  <details class="sc"><summary>Служебная информация</summary><div class="m" style="font-size:13px;line-height:1.5">Версия: ${VER}${CFG.API_URL ? ' · Code.gs: ' + (srvV || 'не определена') + (srvV && srvV < NEED ? ' (устарел!)' : '') : ''} · адрес: ${esc(location.origin)}<br>Товаров: ${P.length} (с ценой с НДС: ${P.filter(p => p.pv).length}, без НДС: ${P.filter(p => p.pn).length}, ретро: ${P.filter(p => p.pt).length})<br>Режим цен: ${ML[cm()]}<br>${CFG.API_URL ? `База: ${syncErr ? 'ошибка: ' + esc(lastErr) : 'подключена'} · торговых в списке: ${trs.length} · профиль: ${esc(me || 'не выбран')}<br>Ждут отправки: заявок ${outbox.length}, правок магазинов ${shopq.length}, визитов ${visq.length}<br>Последняя ошибка синхронизации: ${errL ? ft(errL.t) + ' — ' + esc(errL.m) + (errL.q ? ' (в очереди было ' + errL.q + ')' : '') : 'не было'}` : 'База заявок не подключена (API_URL пуст)'}</div><button class="ghost" data-a="dgtg">Диагностика (временная): ${LS('diag') ? 'открыть отчёт' : 'включить'}</button></details>`;   // v37.2: кнопки «Сохранить» нет — города и запасной номер сохраняются сами (saveSet), как и всё остальное в настройках
}

/* ============ 6б. РЕЖИМ ЦЕН (с НДС / без НДС) ============ */
function drawSeg() { rkAp = retroOK(); $('#seg').innerHTML = [['net', 'без НДС'], ['vat', 'с НДС']].map(([k, t]) => `<button data-a="mode" data-v="${k}" class="${S.mode == k ? 'on' : ''}">${t}</button>`).join('');   // 38.2: «с НДС» справа — «Ретро» стоит под ним
  $('#rtw').innerHTML = S.mode == 'vat' && retroOK() ? `<button data-a="rt" data-v="${rtOn() ? '0' : '1'}" class="rtc${rtOn() ? ' on' : ''}" aria-pressed="${rtOn()}"><i></i>Ретро</button>` : '' }   // кнопка «Ретро» в строке статуса (только при «с НДС»)
function adoptMode(m, rt) { // v38: заявка, черновик или повтор несут и режим цен, и ретро
  const r = m == 'vat' && rt ? 1 : 0; if (!m || (m == S.mode && r == (S.rt ? 1 : 0))) return;
  S.mode = m; S.rt = r; LS('set', S); applyMode(); drawSeg() }
async function setMode(m, ack) { // ack — переключили из вопроса при отправке: это осознанный выбор, отметку «переключали» снимаем
  if (m == cm()) return;
  if (!ack && Object.values(cart).some(x => x.p != null) && !(await ask('Ручные цены в заявке будут сброшены. Переключить режим?', 'Переключить'))) return;   // из вопроса при отправке не переспрашиваем: о сбросе сказано в нём
  if (ack) msw = ''; else if (lines().length) msw = !msw ? cm() : msw == m ? '' : msw;   // запоминаем режим, который был до переключения; вернули как было — отметки нет
  S.mode = m == 'net' ? 'net' : 'vat'; S.rt = m == 'vatr' ? 1 : 0; LS('set', S); Object.values(cart).forEach(x => delete x.p); applyMode();   // v38: ретро выключается при переходе на «без НДС»
  const gone = lines().filter(p => !p.pr); gone.forEach(p => delete cart[pid(p)]);   // позиции без цены в новом режиме убираем
  save(); drawSeg(); drawList(); bar(); if (view == 'cart') cartView();
  if (gone.length) say('Убраны из заявки (нет цены в этом режиме): ' + gone.map(p => p.n).join(', '));
}

/* ============ 7. ШАПКА ЗАЯВКИ ============ */
function cities() {
  if (H.c && !S.cities.includes(H.c)) { S.cities.push(H.c); LS('set', S) }
  $('#c').innerHTML = S.cities.map(c => `<option>${esc(c)}</option>`).join('') + '<option value="+">＋ Другой город…</option>';
  $('#c').value = H.c || S.cities[0]; H.c = $('#c').value; drawRc();
}
const shops = () => { if (!$('#sl').hidden) drawDD() };   // обновить открытый список магазинов
function drawD() { const e = document.getElementById('dv'); if (e) e.innerHTML = `<span>${esc(H.d ? wdOf(H.d) + ', ' + fd(H.d) : 'Дата поставки')}</span>${ico('cal', 18)}` }   // v34: дата в шапке — подписью со значком (как в оформлении), поле даты прозрачное поверх: раньше дата наезжала на значок календаря
function fill() { fixDate(); $('#d').min = eo ? '' : minD(); $('#d').value = H.d; drawD(); $('#s').value = H.s || ''; $('#a').value = H.a || ''; cities(); shopWarn(); if (H.s) hfC = true; drawHf(); if (P.length) { drawChips(); drawList() } }
function drawHf() { const c = !!(H.s && hfC), f = $('#hf'); f.classList.toggle('cmp', c); $('#ocs').hidden = !c; $('#hfok').hidden = c || !H.s; { const u = document.getElementById('hfun'); if (u) u.hidden = c || !canUnpick() }   // v36: «Отменить» остаётся и после «Сменить» (развёрнутая шапка) — до выбора другого магазина или отправки. v33: свёрнутая шапка — карточка магазина; развёрнутая — поля и «Готово»
  $('#ocs').innerHTML = c ? `<div class="ocst"><b>${esc(H.s)}</b><span class="m">${esc([H.a || H.c, H.d ? 'поставка ' + fd(H.d) : ''].filter(Boolean).join(' · '))}</span></div>${canUnpick() ? '<button class="ocb" data-a="hfund">Отменить</button>' : ''}<button class="ocb" data-a="hfch">Сменить</button>` : '' }   // v31: сменился магазин — вкладка «Брал раньше» и подписи «в прошлый раз»
const clrShop = () => { H.s = ''; H.a = ''; H.sid = ''; H.r = ''; H.t = 0; hfC = false; setUndo(null) };   // после заявки/черновика: магазин и получатель выбираются заново
const curShop = () => (H.sid && base.find(b => b.id == H.sid)) || (H.s && findBase(H.s, H.c, H.a)) || null;   // v35: без ID — только однозначное совпадение
function shopWarn() { // плашка под полем магазина: статус, причина, кто и когда отметил (предупреждение, а не запрет)
  const x = curShop(), el = $('#sw'); if (!x || !x.st || !ST[x.st] || (x.st != 'no' && x.st != 'closed')) { el.hidden = true; return }   // v33: на экране заявки — только предупреждение «Не заходить» / «Закрыт»; остальные статусы — в маршруте и карточке
  const bad = x.st == 'no' || x.st == 'closed'; el.hidden = false; el.className = 'sw full ' + (bad ? 'bad' : 'ok');
  el.textContent = (bad ? '⚠ ' : '') + ST[x.st][0] + (x.nt ? ': ' + x.nt : '') + (x.sb ? ' · ' + x.sb + (x.sa ? ', ' + fd(isoDay(x.sa)) : '') : '');
}

/* ============ 7б. СИНХРОНИЗАЦИЯ, ПОДТВЕРЖДЕНИЕ, ЧЕРНОВИКИ, ПРОФИЛЬ ============ */
const vfail = [];
// v39.2: не вышло отправить — пробуем сами через 15 с, 30 с, 1, 2 и дальше каждые 5 минут. Раньше очередь ждала нового действия или возврата в приложение
let retryT = 0, retryN = 0, srvBad = 0;
function retryLater() { clearTimeout(retryT); retryT = 0; if (!qN() || !tok || winOff) { retryN = 0; return }
  retryT = setTimeout(() => { retryT = 0; if (!document.hidden) sync() }, [15, 30, 60, 120, 300][Math.min(retryN++, 4)] * 1000); if (retryT && retryT.unref) retryT.unref() }
let syncWarn = false, syncing = false, again = false, syncErr = false, syncAt = '', lastErr = '', srvV = nz(LS('srv')), errL = (o => o && typeof o == 'object' && typeof o.m == 'string' ? o : null)(LS('lerr'));   // v34: errL — последняя ошибка синхронизации {m, t}; хранится до следующей ошибки, а не до успеха   // srvV — версия Code.gs на сервере
async function api(url, opt) { // запрос к Apps Script с понятным текстом ошибки. Ответ сервера с полем error возвращается как есть — его разбирает вызывающий
  let r, t; const ac = typeof AbortController == 'function' ? new AbortController() : null, tm = ac ? setTimeout(() => ac.abort(), 70000) : 0;   // без предела ожидания зависший запрос блокировал бы кнопку входа и синхронизацию
  try { r = await fetch(url, ac ? { ...opt, signal: ac.signal } : opt); t = await r.text() } catch (e) { throw new Error(ac && ac.signal.aborted ? 'сервер не ответил за 70 секунд' : 'браузер не смог связаться со скриптом (интернет, VPN, блокировщик или неверный API_URL)') } finally { clearTimeout(tm) }
  try { return JSON.parse(t) } catch (e) { throw new Error('скрипт вернул не данные, а страницу (HTTP ' + r.status + '): проверьте развёртывание — доступ «Все», выполнять от имени «Я», ссылка заканчивается на /exec') }
}
async function rawPost(body) { // всё — в теле POST: токен и пароль не попадают в адрес запроса
  for (let i = 0; ; i++) { const d = await api(CFG.API_URL, { method: 'POST', body: JSON.stringify(body) });
    if (!d || d.error != 'get') return d;                // «get» — Google по дороге превратил POST в GET, до обработки запрос не дошёл: повторяем, а не выходим из профиля
    if (i >= 2) throw new Error('запрос не дошёл до сервера (Google обработал его как открытие ссылки). Повторите попытку');
    await new Promise(r => setTimeout(r, 300 * (i + 1))) }
}
const OLDSRV = 'на сервере старая версия Code.gs: обновите его до версии ' + NEED;
async function call(body) { // защищённый запрос: токен прикладывается сам. Отказ в авторизации — просьба войти заново (очереди при этом остаются на месте)
  const d = tok ? await rawPost({ tok, ...body }) : { error: 'auth' };
  if (d.error == 'auth') { lostAuth(); const e = new Error('нужен вход'); e.auth = true; throw e }
  if (d.error == 'key') throw new Error(OLDSRV);
  if (d.error == 'forbidden') throw new Error('нет прав на это действие');
  if (d.error) throw new Error('скрипт вернул ошибку: ' + d.error);
  return d;
}
function lostAuth() { // сервер не принял токен (истёк срок, доступ отозван, сменили пароль или роль). Локальные данные и очереди не трогаем
  if (tok) { tok = ''; LS('tok', '') } authNeed = true; syncStatus();
  if (view != 'auth' && !LS('pending')) authView('login');
}
function logout() { // выход возможен только при пустых очередях (проверяется там, где вызывается)
  tok = ''; me = ''; role = 'trader'; LS('tok', ''); LS('me', ''); LS('role', ''); trs = []; LS('trs', trs); shist = []; LS('shist', shist); RDS = []; LS('rds', RDS); rgC = {}; dayC = {}; adm = null; admCode = null; admOw = null;
  authNeed = true; syncStatus(); authView('login');
}
function syncStatus() { // строка статуса под названием в шапке
  const n = outbox.length + shopq.length + delq.length + visq.length, el = $('#sy'); if (!CFG.API_URL) { el.hidden = true; return }
  el.textContent = !tok ? 'Требуется вход' + (n ? ' · ждут отправки: ' + n : '') + ' (нажмите)' : srvV && srvV < NEED ? 'Обновите Code.gs до версии ' + NEED + ' (нажмите)' : syncWarn ? 'Сервер не сохранил удаление — обновите Code.gs (нажмите)' : syncing ? 'Синхронизация…' : syncErr ? (/busy/.test(lastErr) ? 'Сервер занят' : 'Нет связи с базой') + (n ? ' · ждут: ' + n : '') + ' (нажмите)' : n && srvBad ? 'Сервер не записал: ' + srvBad + ' · ждут: ' + n + ' (нажмите)' : n ? 'Ждут отправки: ' + n : 'Всё сохранено · ' + syncAt;   // v33: как в макете; имя — в «Профиле»
  const st = !tok || syncErr || syncWarn || (n && srvBad) || (srvV && srvV < NEED) ? 'bad' : syncing || n ? 'wait' : 'ok'; el.hidden = st == 'ok';   // v33: на экране заявки строка видна, только когда есть что сказать (как в макете «Каталог»)
  const e2 = document.getElementById('sy2'); if (e2) { e2.textContent = el.textContent; const p = e2.parentNode; if (p && p.setAttribute) p.setAttribute('data-st', st) }   // v33: та же строка в шапке маршрута
}
const ORDFAIL = { invalid: 'данные не прошли проверку на сервере', trader_mismatch: 'она записана под другим профилем', not_owner: 'это заявка другого торгового', no_owner: 'у заявки нет торгового — изменить её может только администратор', too_late: 'прошло больше ' + CFG.EDIT_HOURS + ' ч', stale: 'на сервере уже есть более новая правка', changed: 'заявку уже изменили' };
const DELFAIL = { not_owner: 'это заявка другого торгового', no_owner: 'у заявки нет торгового — изменить её может только администратор', trader_mismatch: 'операция записана под другим профилем', expired: 'срок возврата (' + CFG.UNDO_HOURS + ' ч) истёк, заявка осталась удалённой', future: 'часы на устройстве спешат', invalid: 'данные не прошли проверку на сервере' };
function orderRefused(o, r) { // сервер не принял заявку или правку. История приводится к состоянию сервера, а введённое не теряется — уходит в черновики
  LS('hist', (LS('hist') || []).filter(x => x && x.id != o.id));
  const h = o.h || {}; drafts.unshift({ H: { d: h.d, c: h.c, s: h.s, a: h.a, sid: h.sid || '', dm: 1, r: o.rc && o.rc.n || '', as: o.as || '' }, cart: cleanCart(o.cart), disc: nz(o.disc), m: o.m, rt: o.rt ? 1 : 0, ...(o.ed ? { e0: o.id } : {}), n: Object.keys(cleanCart(o.cart)).length, sum: nz(o.sum), t: Date.now() }); LS('drafts', drafts); draftBadge();
  const ch = r.reason == 'changed', who_ = ch ? [r.by, r.at ? ft(+r.at) : ''].filter(Boolean).join(', ') : '';   // v34: пока правили, заявку изменил кто-то другой
  vfail.push((o.ed ? 'Правка заявки' : 'Заявка') + ' «' + (h.s || '') + '» не принята сервером: ' + (ORDFAIL[r.reason] || r.reason || 'причина не указана') + (ch ? (who_ ? ' (' + who_ + ')' : '') + '. Откройте её заново' : r.f == 'dts' ? ': дата поставки раньше дня заявки' : r.f ? ' (' + r.f + ')' : '') + '. ' + (o.ed ? 'Ваша правка' : 'Она') + ' сохранена в черновиках' + (o.ed ? (ch ? '; в истории — версия с сервера.' : '; в истории осталась прежняя версия.') : '.'));
}
function delRefused(o, r) { // отказ подтверждён ответом сервера: только теперь локальная пометка удаления приводится к серверной
  if (r.del != null) { const sv = nz(r.del), h = LS('hist') || []; h.forEach(x => { if (x && x.id == o.id) x.del = sv }); LS('hist', h); setDel(o.id, sv); shist.forEach(x => { if (x.id == o.id) x.del = sv }) }
  if (r.reason != 'not_found') vfail.push((o.del ? 'Удаление' : 'Возврат') + ' заявки не выполнен: ' + (DELFAIL[r.reason] || r.reason || 'причина не указана') + (r.reason == 'not_owner' && r.owner ? ' («' + r.owner + '»)' : '') + '.');
}
/* v37.1. Перерисовка экрана, пришедшая от сети (ответ сервера), не должна заменять кнопки, пока палец на экране: если элемент заменён между касанием и отпусканием,
   браузер не посылает нажатие — оно «теряется» (магазин не добавился). Пока касание идёт (но не дольше 1,5 с), перерисовка ждёт и выполняется сразу после отпускания */
let ptrAt = 0; const ptrQ = new Map(), held = () => !!ptrAt && Date.now() - ptrAt < 1500;
const afterTouch = (key, fn) => { if (!held()) return fn(); ptrQ.set(key, fn) };
document.addEventListener('pointerdown', () => { ptrAt = Date.now() }, true);
['pointerup', 'pointercancel'].forEach(n => document.addEventListener(n, () => { ptrAt = 0; if (ptrQ.size) setTimeout(() => { if (held()) return; const q = [...ptrQ.values()]; ptrQ.clear(); q.forEach(f => f()) }, 80) }, true));   // 80 мс: нажатие (click) успевает дойти до кнопки раньше перерисовки
const BATCH_N = 25, BATCH_W = 16;   // v37: не больше 25 операций и «веса» 16 (точка маршрута 1, визит 3, заявка 4) в одной пачке — запрос должен уложиться в 70 секунд ожидания
async function sync() { // отправляет накопленные заявки и правки магазинов, затем подтягивает торговых, магазины и историю
  if (!CFG.API_URL || !winOk()) return;
  if (!tok) { authNeed = true; again = false; syncStatus(); return }   // без входа ничего не отправляем: очереди ждут того же профиля
  if (syncing) { again = true; return }                 // уже идёт — повторим после
  if (!navigator.onLine) { syncErr = true; syncStatus(); return retryLater() }
  syncing = true; syncStatus(); mk('ab-sync0'); const n0 = qN();
  // Правило для всех очередей: операция убирается из очереди только после ответа сервера. Сетевая ошибка или отказ в авторизации прерывают цикл, очередь остаётся как была
  try {
    const new23 = x => ['status', 'info', 'meta', 'days', 'owner', 'vat', 'geo', 'geodel', 'note', 'rday'].includes(x.op);   // v35: note (заметки), rday (маршрут на день) — только для нового Code.gs   // эти операции понимает только новый Code.gs (days / owner / vat / geo — с v31, geodel — с v32)
    // v37. Очередь собирается в один список в прежнем порядке (правки магазинов → визиты → заявки → удаления). Операция убирается из очереди только после ответа сервера.
    // Сервер версии 37+ принимает несколько операций одним запросом (batch); старый — по одной, как раньше
    const okShop = (x, r) => { shopq = shopq.filter(y => y !== x); LS('shopq', shopq);
      if (x.op == 'rday' && r.applied !== false) { const e = { d: x.d, tr: x.tr, sid: x.id, on: !!x.on, at: Date.now(), by: me }, up = l => l.filter(q => !(q.d == x.d && q.sid == x.id && norm(q.tr) == norm(x.tr))).concat([e]); RDS = up(RDS); LS('rds', RDS); const c = rgC[x.d]; if (c && Array.isArray(c.rd)) c.rd = up(c.rd) }   // v37.1: принятая сервером правка дня сразу становится «серверной» — иначе между ответом на отправку и обновлением данных (init) точка на экране откатывалась бы назад
      if (SEC_OP[x.op] && r.applied !== false) svAt[(x.id || 'n:' + x.n) + '|' + SEC_OP[x.op]] = Date.now();   // v34: «сохранено ЧЧ:ММ» у раздела карточки
      if (r.applied === false) vfail.push('Правка магазина «' + (x.n || x.old || '') + '» не принята сервером: ' + (FAILR[r.reason] || r.reason || '—') + '.') };
    const okVisit = (v, r) => { visq = visq.filter(y => y !== v); LS('visq', visq);
      if (r.applied !== false && cSh && Array.isArray(cLog) && visIn(cLog, v, (v.sid || '') == (cSh.id || '') || (!v.sid && v.shop == cSh.n))) cTot++;   // v39.2: принятая отметка остаётся в открытой карточке; раньше до новой загрузки ленты она пропадала, и сводка точки откатывалась к прежнему визиту
      if (r.applied === false && !(v.act && r.reason == 'not_found')) vfail.push(visitFail(v, r.reason)) };
    const okOrder = (o, r) => { stC = null;   // v32: итоги пересчитать при следующем показе
      if (r.applied === false && r.reason == 'changed' && Array.isArray(o.pv) && o.pv.includes(nz(r.at))) { o.bed = nz(r.at); LS('outbox', outbox); again = true; return }   // v39.2: на сервере наша же предыдущая правка (ответ на неё потерялся) — это не чужое изменение, отправляем ещё раз
      const nx = outbox.find(x => x.id == o.id && x !== o); outbox = outbox.filter(x => x !== o);   // v39.2: убираем только то, что отправили. nx — заявку успели изменить, пока шёл ответ: эта правка ещё не ушла (раньше она терялась)
      if (r.applied !== false) { if (nx) nx.bed = nz(o.ed); if (eo == o.id) { eob = nz(o.ed); LS('eob', eob) } }   // следующая правка начата уже с этой версии
      LS('outbox', outbox); if (nx) return;
      if (r.applied !== false && nz(r.del) && !delq.some(q => q.id == o.id)) vfail.push('Заявку «' + (o.h && o.h.s || '') + '» тем временем удалили. Ваша правка записана, но заявка остаётся удалённой. Вернуть её можно в «Истории», внизу — «Недавно удалённые».');   // v40
      if (r.applied === false) orderRefused(o, r);
      else { const up = l => l.forEach((x, i) => { if (x.id == o.id) { const n = { ...x, ...o, h: { ...o.h, sid: o.h.sid || (x.h && x.h.sid) || '' }, trader: r.tr || x.trader, by: o.as && r.tr ? me : x.by, rg: x.rg, del: x.del, dby: x.dby }; delete n.bed; delete n.as; delete n.pv; l[i] = n } }); up(shist); Object.values(dayC).forEach(c => up(c.hist)); LS('shist', shist);   // v36: r.tr — владелец после «от имени»
        if (o.as && r.tr) { const h = LS('hist') || []; h.forEach(x => { if (x && x.id == o.id) { x.trader = r.tr; x.by = me; delete x.as } }); LS('hist', h) } } };   // v34: сервер принял — его копия уже такая; иначе до следующей выгрузки история показала бы прежнюю версию
    const okDel = (o, r) => { delq = delq.filter(x => x !== o); LS('delq', delq); stC = null;
      if (r.applied === false) delRefused(o, r);
      else { delok = delok.filter(x => x.id != o.id); delok.push({ id: o.id, del: o.del, t: Date.now() }); LS('delok', delok) } };   // запоминаем, пока выгрузка не подтвердит
    const v0 = srvV, work = [], bad = new Map();   // v39.2: bad — записи, на которых сервер упал: { ключ: текст ошибки }. Их и то, что от них зависит (тот же магазин, визит, заявка), в этот проход не трогаем, остальные уходят
    for (const x of [...shopq]) { if (new23(x) && srvV < NEED) continue; work.push({ q: { shop: x }, k: 's' + (x.id || x.old || x.n), nm: 'правка магазина «' + (x.n || x.old || '') + '»', w: x.op == 'rday' ? 1 : 2, er: 'правку магазина', ok: r => okShop(x, r) }) }   // w — «вес» для размера пачки: серия rday на сервере дешёвая, заявка — дорогая
    if (srvV >= NEED) for (const v of [...visq]) work.push({ q: v.cancel ? { visitCancel: v } : v.act ? { visitOp: v } : { visit: v }, k: 'v' + v.id, nm: 'визит «' + (v.shop || '') + '»', w: 3, er: 'визит', pre: () => { v.tried = 1 }, ok: r => okVisit(v, r) });   // tried — с этого момента запрос мог дойти до сервера, даже если ответ потерялся
    for (const o of [...outbox]) work.push({ q: { order: o }, k: 'o' + o.id, nm: 'заявка «' + (o.h && o.h.s || '') + '»', w: 4, er: 'заявку', ok: r => okOrder(o, r) });
    for (const o of [...delq]) work.push({ q: { orderOp: o }, k: 'o' + o.id, nm: 'удаление заявки', w: 3, er: 'удаление заявки', ok: r => okDel(o, r) });
    const bt = srvV >= 37 && work.length >= 2, SE = /^(server:|request$)/;   // SE — сервер упал на этой записи (а не занят, недоступен или требует входа)
    for (let L = work; L.length;) { let k = 0, wt = 0; L = L.filter(w => !bad.has(w.k)); if (!L.length) break;
      if (bt) while (k < L.length && k < BATCH_N && (!k || wt + L[k].w <= BATCH_W)) wt += L[k++].w; else k = 1;
      const ch = L.slice(0, k); L = L.slice(k); if (ch.some(w => w.pre)) { ch.forEach(w => w.pre && w.pre()); LS('visq', visq) }
      let R; if (bt) { const d = await call({ batch: ch.map(w => w.q) }); R = d.batch; if (!Array.isArray(R) || R.length != ch.length) throw new Error('скрипт вернул неполный ответ на пачку записей') }
      else try { R = [await call(ch[0].q)] } catch (e) { const m = /^скрипт вернул ошибку: (server:.*)$/.exec(e && e.message || ''); if (!m) throw e; R = [{ error: m[1] }] }
      const back = [], b0 = bad.size; ch.forEach((w, j) => { const r = R[j]; if (bad.has(w.k)) return;   // запись зависит от сбойной — останется в очереди
        if (r && r.error == 'skipped') return back.push(w);                               // сервер до неё не дошёл из-за сбоя раньше в пачке
        if (!r || r.error) { if (r && SE.test(r.error)) return bad.set(w.k, w.nm + ' — ' + r.error); throw new Error('скрипт вернул ошибку: ' + (r && r.error || '?')) }
        if (!r.ok) throw new Error('скрипт не принял ' + w.er); w.ok(r) }); if (back.length && bad.size == b0) throw new Error('скрипт вернул неполный ответ на пачку записей'); L = back.concat(L) }   // принятое убрано из очереди сразу, остальное уйдёт в следующий раз
    srvBad = bad.size; if (srvBad) { errL = { m: ('сервер не записал: ' + [...bad.values()].join('; ')).slice(0, 300), t: Date.now(), q: qN() }; LS('lerr', errL) }
    if (n0 && !qN() && !vfail.length && !toastFn) toast('Сохранено на сервере');   // v36.6: очередь отправлена и сервер ответил по каждой операции — говорим сразу, не ждём обновления данных (init) ниже; не перебиваем кнопку «Отменить»
    if (!again) {   // v37: пока шла отправка, в очередь добавили ещё — обновление данных (init) сделаем в конце, когда очередь опустеет (серия нажатий не прерывается лишними обновлениями)
    const d = await call({ q: 'init', undo: CFG.UNDO_HOURS }), sh = safeL(d.hist); let bf = false;   // bf — база магазинов обновлена с сервера в этом проходе
    if (d.me) { role = d.me.role == 'admin' ? 'admin' : 'trader'; LS('role', role) }   // роль — только для показа кнопок; права проверяет сервер
    trs = (Array.isArray(d.traders) ? d.traders : []).map(String); srvV = nz(d.srv); LS('srv', srvV); segSync(); if (rtOn() != rtAp) { applyMode(); drawSeg(); if (!view) drawList(); bar(); if (view == 'cart') cartView() }   // v38: сервер оказался 38 — ретро включается, цены пересчитываются
    if (Array.isArray(d.rcp)) { rcp = d.rcp; LS('rcp', rcp); drawRc() }
    if (Array.isArray(d.hot)) { hotL = d.hot.filter(x => x && typeof x.k == 'string'); LS('hot', hotL) } if (Array.isArray(d.promo)) { promoL = d.promo.map(String); LS('promo', promoL) }   // v31: «Ходовые» и «Продвигать» — с сервера
    if (Array.isArray(d.reasons)) { RSN = d.reasons.map(String).slice(0, 12); LS('rsn', RSN) } if (Array.isArray(d.hot) || Array.isArray(d.promo)) { applyFlags(); drawChips(); if (!view) drawList() }
    if (!shopq.length && !visq.length && Array.isArray(d.shops)) { const m = new Map(base.map(b => [b.id, b])); base = d.shops.map(x => { const o = m.get(x.id); return o ? Object.assign(o, x) : x }); bf = true }   // объекты магазинов сохраняем (на них ссылаются открытая карточка и кнопки «Отменить»)   // пока есть неотправленные правки, локальную базу не затираем
    if (v0 < NEED && srvV >= NEED && (shopq.some(new23) || visq.length)) again = true;   // версия сервера стала известна — досылаем отметки
    if (srvV >= 31 && bf && migrate31()) again = true;
    if (Array.isArray(d.rd)) { RDS = d.rd.filter(r => r && typeof r.d == 'string' && typeof r.sid == 'string' && typeof r.tr == 'string').map(r => ({ d: r.d, tr: r.tr, sid: r.sid, on: !!r.on, at: nz(r.at), by: String(r.by || '') })); LS('rds', RDS) }   // v35: маршрут на день
    if (srvV >= 35 && migRd()) again = true;
    if (d.cfg && typeof d.cfg.share == 'boolean') { cfgShare = d.cfg.share; LS('cfgsh', cfgShare) } if (d.cfg && nz(d.cfg.pver) > nz(LS('pver'))) { const v9 = nz(d.cfg.pver); load().then(er => { if (!er && Date.now() - v9 > 9e5) LS('pver', v9) }) } rgC = {};   // v39: прайс меняли из приложения — перечитываем его; первые 15 минут — при каждом обновлении данных: CSV от Google отстаёт
      // v35: «Общий маршрут» открыт торговым; данные дней — заново                                // v31: дни маршрута и режимы цен, заданные на телефоне, — один раз на сервер
    syncWarn = false; delok = delok.filter(o => { const sv = sh.find(x => x.id == o.id); if (!sv) return false;   // подтверждение удаления / возврата выгрузкой
      if (!!sv.del == !!o.del) return false; syncWarn = true; return Date.now() - o.t < 6e5 });                      // не совпало: сервер не применил — предупреждаем, пока не истёк срок
    LS('delok', delok); shist = sh; LS('trs', trs); LS('base', base); LS('shist', shist); shops();
    }
    syncErr = false; lastErr = ''; authNeed = false; syncAt = new Date().toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' });
  } catch (e) { if (e && e.auth) lastErr = 'нужен вход'; else { syncErr = true; lastErr = e && e.message || 'неизвестная ошибка'; errL = { m: String(lastErr).slice(0, 300), t: Date.now(), q: qN() }; LS('lerr', errL) } }
  if (vfail.length) { const m = vfail.splice(0).join('\n'); setTimeout(() => say(m), 0) }
  syncing = false; mk('ab-sync1'); syncStatus();
  afterTouch('sync', () => { if (view == 'hist') histView(); if ((view == 'shops' || view == 'rplan') && !rvK) drawShops() });   // маршрут перерисовывается, когда пришли магазины (кроме момента, когда открыта отметка визита). v37.1: не во время касания — иначе нажатие теряется
  afterTouch('syncc', () => { if (view == 'shopc' && cSh) { drawFeed(cSh); loadLog(cSh); drawMarks(cSh) } })   // открытая карточка магазина подтягивает ленту с сервера (v30: раньше эта строка была внутри комментария и не выполнялась)
  if (again) { again = false; if (tok) return sync() }
  retryLater(); if (!syncErr && CFG.SHEET_CSV && Date.now() - prAt > PR_OLD && Date.now() - prTry > 6e4) load(true);   // v39.2: очередь не пуста — повторим; прайс старше 15 минут — обновим
}

function commitOrder(o) { // заявка или правка подтверждена: в историю устройства и в очередь на сервер
  H.as = ''; asOpen = false;   // v36: «от имени» — только для этой заявки
  if (o.h && o.h.sid) delete prevC[o.h.sid];   // v31: «Брал раньше» для этой точки устарело
  const h = (LS('hist') || []).filter(x => x.id != o.id); h.unshift(o); LS('hist', h.slice(0, 50)); const po = outbox.find(x => x.id == o.id); outbox = outbox.filter(x => x.id != o.id); outbox.push(po ? { ...o, pv: [...(Array.isArray(po.pv) ? po.pv : []), nz(po.ed)].slice(-20) } : o); LS('outbox', outbox);   // v39.2: pv — версии этой заявки, которые уже могли дойти до сервера с этого телефона
  const sh = upShop(o.h.s, o.h.c, o.h.a, o.h.sid); if (sh && !o.ed) { sh.lo = Math.max(sh.lo || 0, o.ts); planAfter(sh, '', o.ts); if (srvAuto() && !o.as && isMine(o) && !(isToday(sh.lv) && sh.lb == VO[0] && norm(sh.lw || '') == norm(me)) && o.ts >= (isToday(sh.lv) ? sh.lv : 0)) { sh.lv = o.ts; sh.lb = VO[0]; sh.lw = me } LS('base', base) }   // v37: сервер запишет визит «Взяли заказ» вместе с заявкой — у точки он виден сразу   // заявка сегодня закрывает точку и её план на сегодня   // новый магазин сразу попадает в список; «посл. заказ» обновляется
  cart = {}; disc = 0; eo = ''; clrShop(); H.dm = 0; save(); fill(); shops(); closeSheet(); drawList(); bar(); sync();
}
/* v32. На Android WhatsApp открывается напрямую (intent), а страница остаётся на месте. Раньше страница уходила на wa.me: в плавающем окне
   (Xiaomi и др.) Chrome оставался на экране «в загрузке», и вопрос «Отправлено?» не появлялся до обновления. Нет приложения — Chrome сам откроет wa.me
   (browser_fallback_url). Если через WA_MS страница не потеряла фокус и не скрылась — WhatsApp не открылся (например, браузер не пустил): по-старому через wa.me */
let WA_MS = 2500, waT = 0, waBlur = false;
function waOpen(num, text) {
  const web = `https://wa.me/${num}?text=${encodeURIComponent(text)}`; leaving = true;
  if (!/Android/i.test(navigator.userAgent || '')) { location.href = web; return }
  waBlur = false; clearTimeout(waT);
  location.href = `intent://send/?phone=${num}&text=${encodeURIComponent(text)}#Intent;scheme=whatsapp;S.browser_fallback_url=${encodeURIComponent(web)};end`;
  waT = setTimeout(() => { waT = 0; if (!waBlur && !document.hidden) { location.href = web; return } leaving = false; checkPending() }, WA_MS);   // открылся — страница на месте: сразу вопрос «Отправлено?»
}
function checkPending() { // после возврата из WhatsApp спрашиваем, ушла ли заявка. v33: экран целиком, без нижней панели (макет «Заявка отправлена?»)
  const o = safeO(LS('pending')); if (!o || view == 'pend') return; openSheet('pend', 'Заявка отправлена?'); const sh = document.getElementById('sheet'); if (sh) sh.classList.add('hero');
  const n = o.items ? o.items.length : Object.keys(o.cart).length;
  $('#sb').innerHTML = `<div class="pdw"><div class="pdh"><span class="pdi">${ico('send', 34)}</span><small>ПОСЛЕ WHATSAPP</small><h3>Заявка отправлена?</h3><p class="m">Проверьте в WhatsApp, ушло ли сообщение оператору.</p></div>
  <div class="sum pds"><b class="pdn">${esc(o.h.s)}</b><span class="m">${esc([o.h.c, o.h.d ? 'поставка ' + wdOf(o.h.d) + ', ' + fd(o.h.d) : ''].filter(Boolean).join(' · '))}</span><div class="pdr"><span class="m">${n} ${pl3(n, 'позиция', 'позиции', 'позиций')}${o.m ? ' · ' + ML[o.m] : ''}</span><b>${tg(o.sum)}</b></div></div>
  <div class="pdb"><button class="send" data-a="pyes">${ico('check', 22)} Да, отправил</button><p class="m">Заявка запишется в историю, откроется маршрут</p><button class="ghost pdno" data-a="pno">Нет, вернуться к заявке</button><p class="m">Заявка останется в корзине — можно отправить ещё раз</p></div></div>`;
}
const draftBadge = () => $('#drbi').innerHTML = ico('user', 24) + (drafts.length ? '<em class="bdg">' + drafts.length + '</em>' : '');
const stash = () => { drafts.unshift({ H: { ...H }, cart: JSON.parse(JSON.stringify(cart)), disc, m: S.mode, rt: rtOn() ? 1 : 0, n: lines().length, sum: final(), t: Date.now() }); LS('drafts', drafts); draftBadge() };   // v36.3: начатая заявка — в черновики, а не в никуда
const stashAsk = what => ask(eo ? 'Сейчас открыта правка заявки — она закроется без сохранения. Открыть ' + what + '?' : 'Начатая заявка' + (H.s ? ' для «' + H.s + '»' : '') + ' (' + lines().length + ' ' + pl3(lines().length, 'позиция', 'позиции', 'позиций') + ') уйдёт в черновики. Открыть ' + what + '?', 'Открыть');
function draftSave() { // черновик хранит всё состояние заявки; корзина очищается для следующего магазина
  if (eo) return;   // v39.2: у правки черновика нет — из него получалась вторая заявка
  if (!lines().length) return say('Заявка пуста');
  drafts.unshift({ H: { ...H }, cart: JSON.parse(JSON.stringify(cart)), disc, m: S.mode, rt: rtOn() ? 1 : 0, n: lines().length, sum: final(), t: Date.now() }); LS('drafts', drafts);
  cart = {}; disc = 0; clrShop(); endOrd(); save(); fill(); closeSheet(); drawList(); bar(); draftBadge(); toast('Сохранено в черновики');
}
function draftView() {
  openSheet('dr', 'Черновики');
  $('#sb').innerHTML = drafts.length ? `<p class="m ckc">Черновик хранится только на этом телефоне. «Открыть» — заявка вернётся в корзину.</p><div class="hcl">${drafts.map((x, i) => `<div class="hc"><div class="hch"><span class="hct"><b>${esc(x.H.s || 'Без названия')}</b><span class="m">${nz(x.n)} ${pl3(nz(x.n), 'позиция', 'позиции', 'позиций')} · сохранён ${new Date(nz(x.t)).toLocaleString('ru', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}${x.e0 ? ' · непринятая правка' : ''}</span></span><b class="amt">${tg(x.sum)}</b></div><div class="hcb"><button class="hrep" data-a="dopen" data-v="${i}">Открыть</button><button class="x" data-a="ddel" data-v="${i}" aria-label="Удалить черновик">${ico('trash', 18)}</button></div></div>`).join('')}</div>`
    : `<div class="empt">${ico('folder', 40)}<b>Черновиков нет</b><p class="m">В оформлении заявки — «Сохранить как черновик».</p></div>`;
}
function authView(mode) { // вход по профилю и паролю или первое задание пароля по приглашению. Списка профилей здесь нет: имя вводится вручную
  auMode = mode || auMode; const inv = auMode == 'invite', n = qN(), lock = !!(n && me); openSheet('auth', inv ? 'Приглашение' : 'Вход');
  const sh = document.getElementById('sheet'); if (sh) sh.classList.add('hero');   // v33: экран входа — с логотипом крупно (DECISIONS п. 47)
  const logo = '<span class="aul"><span><img src="logo.jpg" alt="Логотип Али-Баба"></span></span>';
  $('#sb').innerHTML = `${inv ? `<div class="auh sm">${logo}<div class="aut"><small>АЛИ-БАБА</small><b>Первый вход</b><span>по приглашению администратора</span></div></div>`
    : `<div class="auh">${logo}<div class="aut"><b>Али-Баба</b><small class="auk">ПРИЁМ ЗАЯВОК</small></div></div>`}
  <div class="auc">${lock ? `<div class="aq"><small>Ждут отправки: ${n}</small><span>Они записаны от имени «${esc(me)}». Войдите под этим профилем — и они уйдут на сервер.</span></div>` : ''}
  <label class="auf"><b>Профиль</b><span class="pw">${lock ? `<span class="aulk">${ico('lock', 20)}</span>` : ''}<input id="aun" maxlength="60" autocomplete="username" placeholder="Имя, как его записал администратор" value="${esc(me)}" ${lock ? 'readonly' : ''}></span></label>
  ${inv ? '<label class="auf"><b>Приглашение</b><input id="aui" class="auinv" autocomplete="off" autocapitalize="characters" placeholder="XXXX-XXXX-XXXX-XXXX"></label>' : ''}
  <label class="auf"><b>${inv ? 'Новый пароль' : 'Пароль'}</b><span class="pw"><input id="aup" type="password" autocomplete="${inv ? 'new-password' : 'current-password'}"><button type="button" class="eye" data-a="pwsee" aria-label="Показать пароль">${ico('eye', 22)}</button></span></label>
  ${inv ? '<label class="auf"><b>Пароль ещё раз</b><input id="aup2" type="password" autocomplete="new-password"></label><p class="m aunote">Не меньше 8 знаков; лучше всего — фраза из нескольких слов. Пароль знаете только вы: администратор его не видит и может лишь выдать новое приглашение.</p>' : ''}
  <div id="aue" class="aue" role="alert" hidden></div>
  <button class="send" data-a="${inv ? 'rdm' : 'lgn'}"><span>${inv ? 'Задать пароль и войти' : 'Войти'}</span>${ico('arrow', 22)}</button>
  <button class="lnk aum" data-a="amode" data-v="${inv ? 'login' : 'invite'}">${inv ? 'У меня уже есть пароль' : 'У меня есть приглашение'}</button></div>
  ${inv ? '' : '<p class="m auhint">Нет пароля? Попросите у администратора приглашение.</p>'}`;
}
document.addEventListener('keydown', e => { // v39.2: «Готово» / Enter на клавиатуре: следующее пустое поле, а когда все заполнены — вход
  if (e.key != 'Enter' || view != 'auth' || !e.target || !/^au(n|i|p|p2)$/.test(e.target.id)) return; e.preventDefault();
  const f = ['aun', 'aui', 'aup', 'aup2'].map(i => document.getElementById(i)).find(x => x && !x.readOnly && !String(x.value || '').trim()); if (f) f.focus(); else doAuth() });
async function doAuth() {
  const err = t => { const e = $('#aue'); e.textContent = t; e.hidden = !t; e.className = 'aue' + (/^Проверяю/.test(t) ? ' wait' : /Слишком много/.test(t) ? ' lock' : '') };   // текст ошибки — через textContent; v33: «проверяю» — не ошибка, блокировка — рамкой
  if (auBusy) return err('Проверяю… Ответ сервера может идти до минуты.');       // повторное нажатие не должно выглядеть как «кнопка не работает»
  const inv = auMode == 'invite', name = String($('#aun').value || '').trim().replace(/\s+/g, ' '), pw = String($('#aup').value || ''), code = inv ? String($('#aui').value || '').trim() : '';
  if (!name || !pw) return err('Укажите профиль и пароль');
  const other = n => qN() && me && norm(n) != norm(me) ? 'На устройстве есть неотправленные данные профиля «' + me + '». Сначала войдите под ним — после отправки профиль можно будет сменить.' : '';
  if (other(name)) return err(other(name));
  if (inv) { if (!code) return err('Введите приглашение'); if (pw != String($('#aup2').value || '')) return err('Пароли не совпадают'); if (pw.length < 8) return err('Пароль слишком короткий: нужно не меньше 8 знаков') }
  if (!navigator.onLine) return err('Нет интернета. Войти можно только при подключении.');
  auBusy = true; err('Проверяю…'); let r;
  try { r = await rawPost({ auth: inv ? { op: 'redeem', name, invite: code, password: pw } : { op: 'login', name, password: pw } }) } catch (e) { auBusy = false; return err('Не удалось связаться с сервером: ' + e.message) }
  auBusy = false; if (view != 'auth') return;
  if (r.error == 'throttled') return err('Слишком много неудачных попыток. Подождите ' + Math.max(1, Math.ceil(nz(r.wait) / 60)) + ' мин и попробуйте снова.');
  if (r.error == 'weak') return err(String(r.msg || 'Пароль слишком простой'));
  if (r.error == 'login') return err(inv ? 'Не подошло. Проверьте имя профиля и приглашение: оно одноразовое и действует 48 ч. Если срок вышел — попросите новое.' : 'Неверный профиль или пароль.');
  if (r.error == 'key') return err('Войти нельзя: ' + OLDSRV + '.');
  if (r.error || typeof r.token != 'string' || !r.token) return err('Сервер не выдал вход' + (r.error ? ': ' + r.error : '') + '.');
  const nm = String(r.name || name); if (other(nm)) return err(other(nm));   // очередь остаётся за прежним профилем и к новому не привязывается
  tok = r.token; me = nm; role = r.role == 'admin' ? 'admin' : 'trader'; LS('tok', tok); LS('me', me); LS('role', role); authNeed = false; if (nz(r.srv)) { srvV = nz(r.srv); LS('srv', srvV); segSync() }
  $('#sb').innerHTML = ''; closeSheet(); drawList(); toast('Вы вошли: ' + me); sync(); if (!Object.keys(cart).length && !eo) goHome();   // поля с паролем убираем со страницы сразу
}
/* --- администратор: профили, приглашения, роли, заявки без торгового. Кнопки — только удобство: каждое действие сервер проверяет сам --- */
const STN = { active: ['Есть доступ', 'ok'], invited: ['Ждёт входа', 'wait'], invite_expired: ['Приглашение истекло', 'bad'], none: ['Нет доступа', ''], revoked: ['Отозван', ''] };   // v34: состояние профиля — цветной меткой
const ADMR = { self: 'свой профиль удалить нельзя', revoked: 'доступ отозван — сначала выдайте приглашение', not_found: 'профиль не найден', last_admin: 'это единственный действующий администратор', exists: 'такой профиль уже есть', invalid: 'недопустимое значение', changed: 'данные изменились после пробного прогона — запустите его ещё раз', confirm: 'нет подтверждения', backup: 'не удалось сделать копию листа — ничего не изменено' };
const RECN = { link_fix: 'старые заявки и визиты привязываются к карточкам магазинов', ts_fix: 'заявки получают дату оформления (сейчас она не записана)', sum_diff: 'магазины получают верные «последний заказ» и «последний визит»', no_id: 'магазины получают постоянный номер',
  ambiguous: 'записи подходят сразу к нескольким магазинам с одним названием — остаются как есть', unmatched: 'записи о магазинах, которых нет в списке, — остаются как есть', orphan: 'записи об удалённых магазинах — остаются как есть', conflict: 'записи с противоречивыми данными о магазине — остаются как есть' };
const recLine = c => { c = safeO(c) || {}; return Object.keys(RECN).filter(k => nz(c[k])).map(k => `<div class="m">${RECN[k]}: ${nz(c[k])}</div>`).join('') };
let admBusy = false;   // v36: идёт «Проверить данные»
async function admDo(body) {
  try { const r = await call({ admin: body }); if (r.applied === false) { say('Не выполнено: ' + (ADMR[r.reason] || r.reason || '—')); return null } return r }
  catch (e) { if (!e.auth) say('Не выполнено: ' + e.message); return null }
}
let sdL = [];   // v40: удалённые магазины (администратор): за 90 дней, из журнала
const sdHtml = () => sdL.map(x => `<div class="rr prr gdrow"><div class="rn"><b>${esc(x.n)}</b><span class="m">${esc([x.a, 'удалил ' + (x.by || '—') + ', ' + ft(nz(x.ts))].filter(Boolean).join(' · '))}</span></div><div class="rbs"><button class="rb2 v" data-a="sback" data-v="${esc(x.id)}">Вернуть</button></div></div>`).join('') || '<p class="m">За последние 90 дней магазины не удаляли.</p>';
async function admView(reload) {
  openSheet('adm', 'Доступ и профили');
  if (reload || !adm) { $('#sb').innerHTML = '<p class="empty">Загружаю…</p>'; const r = await admDo({ op: 'list' }); if (view != 'adm') return; adm = r && Array.isArray(r.profiles) ? r.profiles : null }
  if (!adm) { $('#sb').innerHTML = '<p class="empty">Список не загрузился.</p><button class="ghost" data-a="adm">Повторить</button>'; return }
  const w = admOw, rows = w && Array.isArray(w.sample) ? w.sample : [];
  $('#sb').innerHTML = (admCode ? `<div class="sw q acode"><b>Приглашение для «${esc(admCode.profile)}»</b><div style="font:700 20px/1.7 monospace;letter-spacing:1px;user-select:all">${esc(admCode.code)}</div>Действует до ${ft(nz(admCode.until))}. Передайте лично. Код показан один раз: после закрытия окна узнать его нельзя — только выдать новый.</div>` : '')
  + adm.map(p => `<div class="acd"><div class="act"><b>${esc(p.n)}</b><span class="m">${p.role == 'admin' ? 'Администратор' : 'Торговый'}</span><span class="acs"><span class="pl ${(STN[p.state] || [])[1] || ''}">${STN[p.state] ? STN[p.state][0] : esc(p.state)}</span>${nz(p.until) ? `<span class="m">${p.state == 'invited' ? 'приглашение до' : 'было до'} ${ft(nz(p.until))}</span>` : ''}</span>${nz(p.last) ? `<span class="m">Последний вход: ${ft(nz(p.last))}</span>` : ''}</div>
    <div class="acb"><button data-a="ainv" data-v="${esc(p.n)}" data-s="${esc(p.state)}">${p.state == 'active' ? 'Сбросить пароль' : 'Приглашение'}</button>${p.state == 'active' || p.state == 'invited' ? `<button data-a="arev" data-v="${esc(p.n)}">Отозвать доступ</button>` : ''}<button data-a="arole" data-v="${esc(p.n)}" data-r="${p.role == 'admin' ? 'trader' : 'admin'}">${p.role == 'admin' ? 'Сделать торговым' : 'Сделать администратором'}</button>${norm(p.n) != norm(me) ? `<button class="bad" data-a="adel" data-v="${esc(p.n)}">Удалить профиль</button>` : ''}</div></div>`).join('')
  + `<div class="sum" style="margin-top:12px"><b>Новый профиль</b><input id="adn" maxlength="40" placeholder="Имя торгового" style="margin:8px 0"><div class="pr2"><button data-a="aadd">Добавить</button></div><p class="m" style="margin:8px 0 0">После добавления выдайте приглашение. Удалённый профиль исчезает из списка, а его заявки остаются в таблице под прежним именем. Если человек не работает временно — лучше отозвать доступ.</p></div>
  <div class="sum" style="margin-top:12px"><b>Проверка и исправление данных</b><p class="m" style="margin:6px 0">Для записей, оставшихся от старых версий: привязывает заявки и визиты к карточкам магазинов, пересчитывает «последний заказ» и «последний визит», находит заявки без торгового. Проверка только считает и ничего не меняет.</p><div class="pr2"><button data-a="afix"${admBusy ? ' disabled aria-busy="true"' : ''}>${admBusy ? 'Проверяю… это может занять до минуты' : 'Проверить данные'}</button></div>
  ${admRec ? `<div style="margin-top:10px"><b>${admRec.apply ? 'Исправлено записей' : 'Можно исправить записей'}: ${nz(admRec.changes)}</b></div>${recLine(admRec.counts)}${!admRec.apply && nz(admRec.changes) ? '<div class="pr2" style="margin-top:8px"><button data-a="arecapply">Исправить</button></div>' : ''}` : ''}
  ${w ? `<div style="margin-top:10px"><b>Заявок без торгового: ${nz(w.count)}</b>${nz(w.count) ? `<div class="m">Их нельзя изменить, пока не назначен владелец. Из них удалённых: ${nz(w.deleted)} · с ${ft(nz(w.from))} по ${ft(nz(w.to))}</div>` : ''}</div>
    ${rows.slice(0, 30).map(x => `<div class="m">${ft(nz(x.ts))} · ${esc(x.shop || '—')}${x.city ? ', ' + esc(x.city) : ''} · ${tg(x.sum)}${x.del ? ' · удалена' : ''}${x.jt ? ' · в данных заявки: ' + esc(x.jt) : ''}</div>`).join('')}${nz(w.count) > 30 ? `<div class="m">…и ещё ${nz(w.count) - 30}. Полный список — на листе «Заявки» (пустая колонка «Торговый»).</div>` : ''}
    ${nz(w.count) ? `<b style="display:block;margin-top:10px">Назначить владельцем</b><select id="aow" style="margin:6px 0"><option value="">— выберите торгового —</option>${(Array.isArray(w.traders) ? w.traders : []).map(n => `<option>${esc(n)}</option>`).join('')}</select>
    <label class="m" style="display:flex;gap:8px;align-items:flex-start;margin:6px 0"><input type="checkbox" id="aoc" style="width:auto;margin:2px 0 0"><span>Я проверил список. Понимаю, что все ${nz(w.count)} заявок получат этого владельца. Перед записью сервер сам сделает копию листа «Заявки».</span></label>
    <div class="pr2"><button data-a="aoapply">Назначить владельца</button></div>` : ''}` : ''}</div>
  ${srvV >= 40 ? `<div class="sum" style="margin-top:12px"><b>Удалённые магазины</b><p class="m" style="margin:6px 0">За последние 90 дней. Магазин вернётся со всеми данными: статус, заметки, дни маршрута, контакт, место.</p><div id="sdl"></div><div class="pr2"><button data-a="sdl">Показать</button></div></div>` : ''}`;
}

/* ============ 7в. МАГАЗИНЫ: список, статусы, контакты, визиты, «кого навестить» ============ */
const norm = t => String(t || '').toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
const ST = { reg: ['Постоянный клиент', '#1E8449'], good: ['Хороший контакт', '#2E7D5B'], prom: ['Перспективный', '#A9801F'], neu: ['Нейтральный', '#7C7A69'], hard: ['Сложный', '#C0662B'], no: ['Не заходить', '#9B2C26'], closed: ['Закрыт', '#4A4A4A'], ref: ['Отказались', '#8A5A44'] };   // ref — v31: клиент отказался (причина необязательна)
const VO = ['Взяли заказ', 'Заказа нет', 'Никого не было', 'Закрыто', 'Зайти позже', 'Другое'];   // результат визита (статусы взаимоотношений — отдельно, ST). «Другое» — только с комментарием
const newSid = () => 's' + Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 7);
const ago = ms => { if (!ms) return 'не было'; const d = Math.floor((dayMs(Date.now()) - dayMs(ms)) / 864e5); return d <= 0 ? 'сегодня' : d == 1 ? 'вчера' : d + ' ' + pl3(d, 'день', 'дня', 'дней') + ' назад' };   // v33: «3 дня назад», как в макете
const lastC = x => Math.max(x.lv || 0, x.lo || 0);   // последний контакт: визит или заказ
const shMatch = (b, q) => !q || norm(b.n).includes(q) || (!!b.rg && norm(b.rg).includes(q)) || (!!b.a && norm(b.a).includes(q));   // v34: поиск магазина — по названию и по району / ориентиру; v36: и по адресу (как написано в подсказке)
const streetOf = a => { const T0 = /^(?:ул|улица|пр|пр-т|проспект|мкр|мкрн|микрорайон|пер|переулок|б-р|бульвар|ш|шоссе|пл|площадь|кв-л|квартал|жк|тупик|проезд)\.?$/i;   // v34: улица без дома и квартиры: «ул. Кенесары хана, 40» → «ул. Кенесары хана», «ул. 8 Марта 15» → «ул. 8 Марта»
  let s = String(a || '').trim().replace(/[\s,]+(?:кв|оф|офис|бутик|павильон|пав)\.?\s*\d+[а-яa-z]?$/i, '').replace(/[\s,]+(?:(?:д|дом)\.?\s*)?\d+[а-яa-z]?(?:\s*[\/-]\s*\d+[а-яa-z]?)?$/i, '').replace(/[\s,]+$/, '').trim();
  return /[а-яa-z]{2}/i.test(s) && s.length >= 3 && !T0.test(s) ? s : '' };
function fillSt(c) { const m = new Map(); base.forEach(b => { const t = streetOf(b.a), k = norm(t).replace(/\.\s*/g, '. '); if (k && (!c || norm(b.c) == norm(c)) && !m.has(k)) m.set(k, t) }); const e = document.getElementById('stl'); if (e) e.innerHTML = [...m.values()].sort((a, b) => a.localeCompare(b, 'ru')).map(t => `<option value="${esc(t)}"></option>`).join('') }   // v34: подсказки улиц из адресов магазинов этого города
document.addEventListener('focusin', e => { const t = e.target, id = t && t.id; if (id == 'a') fillSt(H.c); else if (id == 'na') fillSt(($('#nc') || {}).value || H.c); else if (id == 'ea') fillSt(($('#ec') || {}).value || '') });
const rgList = c => { const m = new Map(); base.forEach(b => { const k = norm(b.rg); if (k && (!c || norm(b.c) == norm(c)) && !m.has(k)) m.set(k, String(b.rg).trim()) }); return [...m.values()].sort((a, b) => a.localeCompare(b, 'ru')) };   // v34: районы, уже введённые в базе (для подсказок и фильтра)
const STT = { reg: 'ok', good: 'ok', prom: 'wait' };   // v33: тон метки — зелёная (работаем), жёлтая (перспективный), серая (остальные)
const pill = c => c && ST[c] ? `<span class="pl ${STT[c] || 'nt'}">${ST[c][0]}</span>` : '';
const pillOf = b => b.st ? pill(b.st) : lastC(b) ? '' : '<span class="pl nt">Не были</span>';   // нет статуса и ни визитов, ни заказов — «Не были»
const byId = id => id && base.find(b => b.id == id);
const sameCity = (b, c) => !c || !b.c || norm(b.c) == norm(c);
const sameName = (n, c, except) => base.filter(b => b !== except && norm(b.n) == norm(n) && sameCity(b, c));   // v35: одноимённые магазины города («Продукты»)
const findBase = (n, c, a) => { const m = sameName(n, c); return m.length == 1 ? m[0] : m.length > 1 && a ? m.find(b => norm(b.a) == norm(a)) || null : null };   // v35: по названию — только однозначно (одно такое или совпал адрес)
async function dupAsk(n, c, a, except) { // v35: такое название в городе уже есть. Возвращает 'new' (добавить новый), найденный магазин («это он») или null (отмена)
  const m = sameName(n, c, except); if (!m.length) return 'new'; const ad = b => b.a || 'без адреса';
  if (a && m.some(b => norm(b.a) == norm(a))) { const b = m.find(x => norm(x.a) == norm(a)); return await ask('«' + b.n + '» по адресу ' + ad(b) + ' уже есть.\nОткрыть его?', 'Открыть', 'Отмена') ? b : null }
  if (!a) { say('В этом городе уже есть «' + n + '»: ' + m.map(ad).join('; ') + '.\nЕсли это другой магазин — укажите адрес: по нему их будут различать.'); return null }
  if (m.length == 1) return await ask('Уже есть «' + m[0].n + '» · ' + ad(m[0]) + '.\nЭто тот же магазин?', 'Да, это он', 'Нет, другой — добавить') ? m[0] : 'new';
  return await ask('В этом городе уже ' + m.length + ' ' + pl3(m.length, 'магазин', 'магазина', 'магазинов') + ' «' + n + '»: ' + m.map(ad).join('; ') + '.\nДобавить ещё один — по адресу ' + a + '?', 'Добавить', 'Отмена') ? 'new' : null }
/* v30. Режим цен для точки («норма»): выбор в карточке магазина (только на этом устройстве, ключ vatp) или, если не выбран, режим последней заявки в эту точку
   среди заявок, которые есть на устройстве. Заявка относится к точке по ID; по названию — только если такое название (в этом городе) в базе одно */
const ML = { vat: 'с НДС', vatr: 'с НДС, ретро', net: 'без НДС' }, otherM = m => m == 'vat' ? 'net' : 'vat';
let VATP = LS('vatp'); if (!VATP || typeof VATP != 'object' || Array.isArray(VATP)) VATP = {};
const oShop = (o, x) => o.h.sid ? !!x.id && o.h.sid == x.id : !!o.h.s && norm(o.h.s) == norm(x.n) && sameCity(x, o.h.c) && base.filter(b => norm(b.n) == norm(x.n) && sameCity(b, o.h.c)).length <= 1;
const vmOf = x => { if (!x) return ''; if (x.vm == 'vat' || x.vm == 'net') return x.vm; const k = VATP[skey(x)]; return k == 'vat' || k == 'net' ? k : '' };   // v31: выбор — в таблице (x.vm); VATP — только до переноса
function vatNorm(x, skip) { // skip — ID заявки, которую сейчас правят: сама себе нормой не считается
  if (!x) return null; const k = vmOf(x); if (k) return { m: k, k, set: 1 };   // выбор в карточке магазина — только «с НДС / без НДС», ретро у точки не хранится
  const o = allHist().find(o => !o.del && (o.m == 'vat' || o.m == 'net') && o.id != skip && oShop(o, x)); let r = o ? { m: o.m, k: o.m == 'vat' && o.rt ? 'vatr' : o.m, ts: o.ts } : null;   // k — режим одним ключом: vat / vatr (с НДС, ретро) / net
  const sk = skip && histById(skip);   // v31: сервер знает последнюю заявку в точку по всем торговым (x.lm, x.lmt); более свежая из двух — норма
  if ((x.lm == 'vat' || x.lm == 'net') && (!r || nz(x.lmt) > r.ts) && !(sk && nz(sk.ts) == nz(x.lmt))) r = { m: x.lm, k: x.lm == 'vat' && x.lr ? 'vatr' : x.lm, ts: nz(x.lmt) };
  return r }
const nmK = nm => nm.k == 'vatr' && !retroOK() ? 'vat' : nm.k;   // v38: ретро-цен в прайсе (или сервера 38) нет — ретро в норме не учитываем
const nmMis = nm => !!nm && (nm.set ? nm.m != S.mode : nmK(nm) != cm());   // режим заявки не совпадает с нормой точки
const vatMsg = (x, nm, vd, vs) => [vd ? (nm.set ? `Для «${x.n}» в карточке магазина выбрано: цены ${ML[nm.m]}.` : `Последняя заявка в «${x.n}»${nm.ts ? ' (' + fd(isoDay(nm.ts)) + ')' : ''} была ${ML[nmK(nm)]}.`) : '',
  vs ? `Режим цен переключали, пока заявка была в корзине (было ${ML[msw]}).` : '', `Эта заявка — ${ML[cm()]}.`,
  Object.values(cart).some(c => c.p != null) ? 'При переключении ручные цены в заявке сбросятся.' : ''].filter(Boolean).join('\n');
let cMine = 0, cTot = 0, evF = 'all', evEd = '', cErr = '', cKey = '', ddL = [], eSh = null, cSh = null, cLog = null, shMode = 'route', shSt = '', shCity = null, shQ = '', cSt = '', shRg = '';   // shRg — v34: фильтр «Все магазины» по району
function shopEditView(x) { // правка названия, города, адреса / удаление магазина в общей базе
  eSh = x; $('#sl').hidden = true; openSheet('shop', 'Магазин');
  $('#sb').innerHTML = `<div class="sum"><b>Название</b><input id="en" maxlength="120" value="${esc(x.n)}"><b>Город</b><select id="ec">${[...new Set([...S.cities, x.c].filter(Boolean))].map(c => `<option ${c == x.c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select><b>Адрес</b><input id="ea" maxlength="300" list="stl" autocomplete="off" value="${esc(x.a)}"><b>Район</b>${rgField("er", x.rg, x.c)}<b>Тип точки</b><select id="ety">${tyOpts(x.ty)}</select></div><button class="send" data-a="ssave">Сохранить</button><button class="ghost" style="color:var(--danger);border-color:var(--danger)" data-a="sdel">Удалить магазин</button>`;
}
function shopList() { // база без дублей (по ID, иначе название + город); магазины текущего города — выше
  const m = new Map(); base.forEach(b => { const k = b.id || norm(b.n) + '|' + norm(b.c); if (!m.has(k)) m.set(k, b) });
  return [...m.values()].sort((x, y) => (norm(y.c) == norm(H.c)) - (norm(x.c) == norm(H.c)) || x.n.localeCompare(y.n, 'ru'));
}
function upShop(n, c, a, id) { if (!n) return null; let o = id ? byId(id) : findBase(n, c, a);   // v35: с ID — только по ID (новый ID — новый магазин, даже если название уже есть)
  if (o) { o.c = o.c || c || ''; o.a = o.a || a || ''; if (!o.id && id) o.id = id } else { o = { id: id || newSid(), n, c: c || '', a: a || '' }; base.push(o) }
  LS('base', base); return o }
function addShop(n) { const o = upShop(n, H.c, H.a, newSid()); H.sid = o.id; if (CFG.API_URL) { shopq.push({ n, c: H.c || '', a: H.a || '', id: o.id }); LS('shopq', shopq); sync() } }
function drawDD() {
  const raw = $('#s').value.trim(), v = norm(raw); ddL = shopList().filter(x => shMatch(x, v));
  $('#sl').innerHTML = ddL.map((x, i) => `<div class="dr"><button class="di" data-a="pick" data-v="${i}"><b>${esc(x.n)}</b><span class="m">${esc([x.ty, x.c, x.a, x.rg].filter(Boolean).join(' · '))}</span>${x.st && x.st != 'neu' ? pill(x.st) : ''}</button><button class="ed" data-a="sedit" data-v="${i}" aria-label="Карточка магазина">${ico('edit', 18)}</button></div>`).join('')
    + (v ? `<button class="di add2" data-a="padd">＋ ${ddL.some(x => norm(x.n) == v && sameCity(x, H.c)) ? 'Добавить ещё один' : 'Добавить'} «${esc(raw)}»</button>` : '')   // v35: одноимённый магазин можно добавить (с вопросом и адресом)
    || '<p class="m" style="padding:10px">Магазинов пока нет — впишите название</p>';
  $('#sl').hidden = false;
}
let shUndo = (() => { const u = LS('shundo'); return u && u.H && typeof u.H == 'object' && H.s && Date.now() - nz(u.ts) < 432e5 ? { H: u.H, hfC: !!u.hfC, v: '', k: '' } : null })();   // v36.5: переживает перезагрузку страницы (не старше 12 часов, пока выбран магазин); экран, откуда нажали «Заявка», не помним
function setUndo(u) { shUndo = u; try { LS('shundo', u ? { H: u.H, hfC: u.hfC, ts: Date.now() } : null) } catch (_) {} }
const canUnpick = () => !!shUndo || (!!H.s && !eo);   // v36.5: «Отменить» есть всегда, пока выбран магазин (кроме правки готовой заявки): вернуть прежний магазин, а если прежнего нет — снять выбор
function unpick() { // v36.5: снять выбор магазина — заявка снова как по умолчанию (дата и город остаются, товары в корзине — тоже). Вернуть можно в течение 10 секунд
  if (!H.s || eo) return drawHf(); const z = snap(), nm = H.s;
  clrShop(); const s = document.getElementById('s'), a = document.getElementById('a'), sl = document.getElementById('sl'); if (s) s.value = ''; if (a) a.value = ''; if (sl) sl.hidden = true; save(); fill();
  toast('Магазин «' + nm + '» снят', () => unsnap(z)) }
// v34: магазин и экран до «Заявка» из маршрута или карточки — для «Отменить» рядом со «Сменить»
async function orderAt(x) { // v34: «Заявка» из маршрута / карточки магазина. Товары в корзине для другого магазина — только с вопросом
  if (!x) return;
  if (eo) { const z = histById(eo);   // v39.2: открыта правка. Раньше её товары «переносили» на другой магазин — и старая заявка уходила к нему
    if (!await ask('Открыта правка заявки «' + (z ? z.h.s : H.s) + '»' + (z ? ' от ' + ft(z.ts) : '') + '.\nНачать новую заявку для «' + x.n + '»? Правка закроется без сохранения, прежняя заявка останется как была.', 'Новая заявка', 'Вернуться к правке')) return cartView();
    cart = {}; disc = 0; clrShop(); endOrd(); save(); bar() }
  const n = lines().length, same = !!H.s && (x.id && H.sid ? x.id == H.sid : norm(x.n) == norm(H.s));
  if (!same && n && H.s && !await ask('В заявке ' + n + ' ' + pl3(n, 'позиция', 'позиции', 'позиций') + ' для «' + H.s + '».\nПеренести их на «' + x.n + '»?', 'Перенести', 'Остаться в «' + H.s + '»')) return;
  const u = same ? null : { H: { s: H.s || '', a: H.a || '', sid: H.sid || '', c: H.c || '', r: H.r || '' }, hfC, v: view, k: view == 'shopc' && cSh ? skey(cSh) : '' };
  selShop(x); setUndo(u); drawHf(); closeSheet(); drawList() }
function shopBack() { // v34: «Отменить» — вернуть прежний магазин (или пустой) и экран, откуда нажали «Заявка»
  const u = shUndo; setUndo(null); if (!u) return unpick(); Object.assign(H, u.H); $('#s').value = H.s; $('#a').value = H.a; cities(); shopWarn(); hfC = !!H.s && u.hfC; save(); drawHf(); if (P.length) { drawChips(); drawList() }
  if (u.v == 'shopc' && u.k) { cKey = ''; shopCard(u.k) } else if (u.v == 'rplan') planView(); else if (u.v == 'shops') shopsView() }
function selShop(x) { setUndo(null); if (x.id && prevC[x.id] && !prevC[x.id].items.length) delete prevC[x.id];   // пустое «Брал раньше» перезапрашиваем при выборе магазина
  H.s = x.n; H.a = x.a || ''; H.sid = x.id || ''; if (x.c) { H.c = x.c; H.r = ''; cities() } $('#s').value = H.s; $('#a').value = H.a; save(); shopWarn(); hfC = true; drawHf(); if (P.length) { drawChips(); if (!view) drawList() } }   // v31: «Брал раньше» — для выбранного магазина
// --- раздел «Магазины»: «Все магазины» — справочник, «Маршрут на день» — маршрутный лист и подсказки «Стоит заехать» ---
const TY = ['магазин', 'минимаркет', 'супермаркет'];   // тип торговой точки
const RT0 = { plan: true, visit: true, vd: 14, order: true, od: 30, q: true };
let RT = { ...RT0, ...(LS('rt') || {}) }, shT = ''; RT.vd = Math.max(1, Math.min(365, Math.round(nz(RT.vd)) || RT0.vd)); RT.od = Math.max(1, Math.min(365, Math.round(nz(RT.od)) || RT0.od));
const tyOpts = cur => `<option value="">Не указан</option>${TY.map(t => `<option ${t == cur ? 'selected' : ''}>${t}</option>`).join('')}`;
function dueInfo(b) { // почему магазин попал в список визитов и насколько это срочно; null — не попадает
  const t0 = dayMs(Date.now()), D = 864e5, tags = []; let sc = 0;
  const done = visDone(b), planned = RT.plan && b.pl && b.pl <= t0 + D - 1;
  if (planned) { const d = Math.round((t0 - dayMs(b.pl)) / D); tags.push(d > 0 ? 'План: был ' + fd(isoDay(b.pl)) : 'План: сегодня'); sc += 1000 + d }
  if ((b.st == 'no' || b.st == 'closed') && !planned) return null;
  if (b.st == 'ref' && !planned && Date.now() - nz(b.sa) < 90 * D) return null;   // v31: «Отказались» — снова в подсказках через 3 месяца (мог смениться закупщик, появился новый товар)   // «не заходить» и «закрыт» не предлагаем, если визит не запланирован вручную
  if (RT.q && b.fq) { tags.push('Вопрос: ' + (b.fq.length > 40 ? b.fq.slice(0, 40) + '…' : b.fq)); sc += 500 }
  if (done && !(RT.q && b.fq)) return null;                          // визит уже отмечен сегодня
  if (!done) {
    const lc = lastC(b), dv = lc ? Math.floor((t0 - dayMs(lc)) / D) : 0;
    if (RT.visit && (!lc || dv >= RT.vd)) { tags.push(lc ? 'Не были ' + dv + ' дн.' : 'Не были'); sc += lc ? dv : 60 }
    if (RT.order && b.lo && Math.floor((t0 - dayMs(b.lo)) / D) >= RT.od) { const d = Math.floor((t0 - dayMs(b.lo)) / D); tags.push('Заказа не было ' + d + ' дн.'); sc += d / 2 }
    else if (RT.order && !b.lo && b.lv && !tags.some(x => x.startsWith('Не были'))) { tags.push('Заказов ещё не было'); sc += 20 }
  }
  return tags.length ? { tags, sc } : null;
}
function shFilt() { // v37.4: поиск, «Что с точкой», статус, город/тип/район и список — общие для «Все магазины» и выбора точек в маршрут
  const cs = [...new Set([...S.cities, ...base.map(b => b.c)].filter(Boolean))];   // v33: «Все магазины» — вариант Б (DECISIONS п. 49, 53)
  const cityF = cs.length > 1 ? `<select id="shc" aria-label="Город"><option value="">Все города</option>${cs.map(c => `<option ${c == shCity ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>` : '';
  return `<div class="shsr"><div class="sf"><span class="si">${ico('search', 18)}</span><input id="shq" type="search" placeholder="Имя, адрес, район" aria-label="Найти магазин: название, адрес или район" value="${esc(shQ)}"></div><button class="ghost shnew" data-a="shn">${ico('plus', 18)} Новый</button></div>
  <div id="shf"></div>
  <div class="sfl">${cityF}<select id="sht" aria-label="Тип точки"><option value="">Любой тип</option>${TY.map(t => `<option ${t == shT ? 'selected' : ''}>${t}</option>`).join('')}</select>${(() => { const r = rgList(shCity); if (shRg && !r.some(x => norm(x) == norm(shRg))) shRg = ''; return r.length ? `<select id="shr" aria-label="Район"><option value="">Все районы</option>${r.map(x => `<option ${norm(x) == norm(shRg) ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>` : '' })()}</div>
  <div id="shl"></div>`;
}
function shopsView() { // раздел «Маршрут»: лист на сегодня или справочник «Все магазины»
  const route = shMode == 'route'; if (route) { rtDay = -1 } if (shCity === null) shCity = H.c || '';
  openSheet('shops', route ? 'Маршрут' : 'Магазины');
  if (route) { const sh = document.getElementById('sheet'); if (sh) sh.classList.add('hero');   // v33: у маршрута своя крупная шапка (DECISIONS п. 52)
    $('#sb').innerHTML = `<div id="shl"></div><div id="shx"></div>`; return drawShops() }
  $('#sb').innerHTML = `<div class="seg" style="margin-bottom:12px">${[['route', 'На сегодня'], ['all', 'Все магазины']].map(([k, t]) => `<button data-a="shm" data-v="${k}" class="${shMode == k ? 'on' : ''}">${t}</button>`).join('')}</div>` + shFilt();
  drawShops();
}
/* v35. «Общий маршрут» — маршруты всех торговых на любой день (и прошлые): по блокам торговых + «Свободные точки» (без ответственного — в маршруте у всех).
   Точки дня — по дням маршрута и ответственному (b.rw, b.ow) плюс правки дня (лист «Маршрут дня»); «пройдено» — визиты и заявки этого дня с сервера (q: 'route').
   Для прошлых дней точки считаются по ТЕКУЩИМ дням маршрута (истории дней нет). Администратор добавляет и убирает точки торговым на сегодня и вперёд. Торговым раздел виден, если администратор не выключил его в настройках */
let rgD = '', rgC = {}, rgBusy = '', rgTr = '', cfgShare = LS('cfgsh') !== false;   // v37.4: rgTr — чей маршрут: '' — мой, имя торгового, '*' — все. «Другой день»: от завтра до сегодня + PDMAX
const PDMAX = 14, addD = (d, n) => { const [y, m, dd] = d.split('-').map(Number); return locIso(new Date(y, m - 1, dd + n, 12).getTime()) };   // rgD — выбранный день; rgC — данные дня с сервера
const rgOk = () => rdSrv();   // v36.5: раздел открыт всем: торговый планирует свои точки (вперёд), а чужие видит, только если администратор открыл общий маршрут
const rgAll = () => role == 'admin' || cfgShare;
const dayB = d => { const [y, m, dd] = d.split('-').map(Number); const a = new Date(y, m - 1, dd).getTime(); return [a, new Date(y, m - 1, dd + 1).getTime()] };
async function loadRg(d, force) { if (rgBusy || !rgOk() || !tok) return; const c = rgC[d]; if (!force && c && Date.now() - c.at < (c.err ? 15e3 : 6e4)) return;
  if (!navigator.onLine) { rgC[d] = { at: Date.now(), err: 'нет связи' }; return }
  rgBusy = d; const [from, to] = dayB(d); try { const r = await call({ q: 'route', d, from, to }); rgC[d] = r && r.ok ? { at: Date.now(), rd: safeA(r.rd), ev: safeA(r.ev) } : { at: Date.now(), err: 'сервер не отдал маршрут' } }
  catch (e) { rgC[d] = { at: Date.now(), err: e && e.message || 'ошибка' } } finally { rgBusy = '' } afterTouch('rg', () => { if (view == 'rall') rgView(); else if (view == 'pick') drawShops() }) }
const safeA = a => Array.isArray(a) ? a.filter(x => x && typeof x == 'object') : [];
function rgOn(tr, d, id) { const c = rgC[d]; let v; (c && c.rd ? c.rd : RDS.filter(r => r.d == d)).forEach(r => { if (r.sid == id && norm(r.tr) == norm(tr)) v = !!r.on });
  shopq.forEach(q => { if (q.op == 'rday' && q.d == d && q.id == id && norm(q.tr) == norm(tr)) v = !!q.on }); return v }   // правка дня: true / false / undefined (нет)
function rgView(top, y) {   // v37: при перерисовке на том же экране прокрутка сохраняется (раньше уходила в начало); top — новый день, начать сверху
  const sh1 = document.getElementById('sheet'), keep = y != null ? y : !top && view == 'rall' && sh1 ? sh1.scrollTop : 0;
  openSheet('rall', 'Другой день'); const t0 = today(), dMin = addD(t0, -PDMAX), dMax = addD(t0, PDMAX); if (!rgD || rgD < dMin) rgD = dMin; if (rgD > dMax) rgD = dMax;   // v37.4: «Другой день» — от 14 дней назад до 14 вперёд; прошлые дни — только просмотр (состав по текущему шаблону дней, «пройдено» — по журналу того дня)
  const d = rgD, wd = wdOfD(d), c = rgC[d]; loadRg(d);
  const adm = role == 'admin', edTr = tr => d >= t0 && (adm || (!!me && norm(tr) == norm(me))), Tall = (rgAll() ? [...new Set([...trs, me].filter(Boolean))] : [me].filter(Boolean)).sort((a, b) => a.localeCompare(b, 'ru')),
    T = rgTr == '*' && rgAll() ? Tall : rgTr && rgAll() && Tall.some(t => norm(t) == norm(rgTr)) ? Tall.filter(t => norm(t) == norm(rgTr)) : Tall.filter(t => norm(t) == norm(me)), L = base.filter(b => b.id);   // v36.5: правит свой блок каждый (на сегодня и вперёд), любой — администратор
  const byNm = (p, q) => (p.c || '').localeCompare(q.c || '', 'ru') || p.n.localeCompare(q.n, 'ru');   // v37.7: как в «Сегодня» — город, название
  const ev = c && c.ev ? c.ev : [], evOf = (id, tr) => ev.filter(x => x.sid == id && (!tr || norm(x.who) == norm(tr))).sort((p, q) => p.ts - q.ts);
  const plan = tr => { const own = L.filter(b => b.ow && norm(b.ow) == norm(tr) && inWeek(b, wd)), add = L.filter(b => !own.includes(b) && rgOn(tr, d, b.id) === true);
    return { pts: own.filter(b => rgOn(tr, d, b.id) !== false).concat(add).sort(byNm), add, out: own.filter(b => rgOn(tr, d, b.id) === false) } };
  const P = {}; Tall.forEach(t => { P[t] = plan(t) });
  const taken = new Set(Tall.flatMap(t => P[t].add.map(b => b.id))), free = L.filter(b => !b.ow && inWeek(b, wd) && !taken.has(b.id)).sort(byNm);
  const lc = t => t ? t[0].toLowerCase() + t.slice(1) : '', pend = (b, tr) => shopq.some(q => q.op == 'rday' && q.id == b.id && q.d == d && norm(q.tr) == norm(tr)) ? ' · ждёт отправки' : '';
  const st = (b, tr) => { const e = evOf(b.id, tr), cl = e.filter(x => x.k == 'o' || !DEFER.includes(x.val)), x = cl.length ? cl[cl.length - 1] : e[e.length - 1]; return x ? { x, done: !!cl.length } : null };   // последнее закрывающее (заявка / визит), иначе — отложенное
  const byTm = tr => (p, q) => st(p, tr).x.ts - st(q, tr).x.ts || byNm(p, q), byDf = tr => (p, q) => (!!st(p, tr) - !!st(q, tr)) || byNm(p, q);   // v37.7: пройденные — по времени закрывающего события; непройденные — отложенные (есть событие, но не закрыто) ниже
  const sub = (x, tr) => (x.k == 'o' ? 'Заявка ' + hhmm(x.ts) : 'Визит ' + hhmm(x.ts) + ' · ' + esc(lc(x.val || ''))) + (tr ? '' : ' · ' + esc(x.who));
  const tl = (node, body) => `<div class="tl">${node}${body}</div>`, addr = b => esc([b.a, b.c].filter(Boolean).join(' · ') || 'без адреса');
  const pt = (b, tr, note, act) => { const s0 = st(b, tr), k = esc(skey(b));   // точка — как в личном маршруте: пройдена — зелёная галочка, отложена — жёлтая пунктирная, впереди — пустой кружок
    if (s0 && s0.done) return tl(`<span class="tn ok">${ico('check', 16)}</span>`, `<button class="tlp" data-a="scard" data-v="${k}"><b>${esc(b.n)}</b><span class="m">${sub(s0.x, tr)}${note || ''}</span></button>`);
    const df = !!s0; return tl(`<span class="tn ${df ? 'df' : 'nx'}"></span>`, `<div class="tlb rgr"><button class="rrow${df ? ' df' : ''}" data-a="scard" data-v="${k}"><span class="rrt"><b>${esc(b.n)}</b><span class="m">${df ? 'Отложено в ' + hhmm(s0.x.ts) + ' · ' + esc(lc(s0.x.val || '')) + (tr ? '' : ' · ' + esc(s0.x.who)) : addr(b)}${note || ''}${tr ? pend(b, tr) : ''}</span></span>${act || `<span class="rgo">${ico('chev', 20)}</span>`}</button></div>`) };
  const rm = (b, tr) => `<span class="rgx" data-a="rgrm" data-v="${esc(b.id)}" data-t="${esc(tr)}" role="button" aria-label="Убрать «${esc(b.n)}» у ${esc(tr)}">${ico('x', 18)}</span>`;
  const blk = (tr, p) => { const edit = edTr(tr), inP = new Set(p.pts.map(b => b.id)), ext = [...new Set(ev.filter(x => norm(x.who) == norm(tr) && !inP.has(x.sid) && !free.some(b => b.id == x.sid)).map(x => x.sid))].map(byId).filter(Boolean).sort(byTm(tr));
    const done = p.pts.filter(b => (st(b, tr) || {}).done).sort(byTm(tr)), todo = p.pts.filter(b => !(st(b, tr) || {}).done).sort(byDf(tr)), pct = p.pts.length ? Math.round(done.length / p.pts.length * 100) : 0;
    return `<section class="rgs"><div class="rgh"><div class="rgw"><b>${esc(tr)}${norm(tr) == norm(me) ? ' <small>(вы)</small>' : ''}</b><span class="m">${p.pts.length ? p.pts.length + ' ' + pl3(p.pts.length, 'точка', 'точки', 'точек') : 'своих точек нет · свободные — внизу'}</span></div>${p.pts.length ? `<div class="rcn"><b>${done.length}<span>/${p.pts.length}</span></b><small>пройдено${ext.length ? ' · +' + ext.length + ' вне' : ''}</small></div>` : ''}</div>${p.pts.length ? `<div class="pbar"><span style="width:${pct}%"></span></div>` : ''}
      <div class="tline">${done.map(b => pt(b, tr, p.add.includes(b) ? ' · на этот день' : '')).join('')}${ext.map(b => pt(b, tr, ' · вне маршрута')).join('')}${todo.map(b => pt(b, tr, p.add.includes(b) ? ' · на этот день' : '', edit ? rm(b, tr) : '')).join('')}
      ${edit ? p.out.map(b => tl('<span class="tn nx"></span>', `<div class="tlb rgr"><div class="rrow rgo2"><span class="rrt"><b>${esc(b.n)}</b><span class="m">убрана на этот день</span></span><button class="ghost wkx" data-a="rgadd" data-v="${esc(b.id)}" data-t="${esc(tr)}">${ico('plus', 16)}<span>Вернуть</span></button></div></div>`)).join('') : ''}</div>
      ${edit ? `<button class="ghost radd" data-a="rgopen" data-t="${esc(tr)}">${ico('plus', 18)} ${T.length == 1 && norm(tr) == norm(me) ? 'Добавить точки на ' + fd(d) : 'Добавить точки · ' + esc(tr)}</button>` : ''}</section>` };   // v37.4
  const rel = relD(d),   // v37.4
    chip = ([k, t]) => `<button class="chip${(rgTr || '') == k ? ' on' : ''}" data-a="pdtr" data-v="${esc(k)}" aria-pressed="${(rgTr || '') == k}">${esc(t)}</button>`,
    chips = rgAll() && Tall.length ? `<div class="shfg"><small class="shfl">Чей маршрут</small><div class="chips shfc">${[['', 'Мой'], ...Tall.filter(t => norm(t) != norm(me)).map(t => [t, t]), ['*', 'Все']].map(chip).join('')}</div></div>` : '';
  const head = `<div class="seg pdseg"><button data-a="pdt">Сегодня</button><button class="on" aria-pressed="true">Другой день</button></div>${chips}`
    + `<div class="day"><button class="dnb" data-a="rgprev" aria-label="Предыдущий день"${d <= dMin ? ' disabled' : ''}>${ico('back', 22)}</button><div class="dl"><span>${esc(WDF[wd][0].toUpperCase() + WDF[wd].slice(1) + ', ' + fd(d))}</span><small>${c && c.err ? 'не загрузилось: ' + esc(c.err) : !c && rgBusy ? 'загружаю…' : rel}</small></div><button class="dnb" data-a="rgnext" aria-label="Следующий день"${d >= dMax ? ' disabled' : ''}>${ico('chev', 22)}</button></div>`
    + `<div class="dsw">${c && c.err ? '<button class="lnk dall" data-a="rgretry">Повторить</button>' : ''}</div>`;
  const fdone = free.filter(b => (st(b, '') || {}).done).length, freeL = free.filter(b => (st(b, '') || {}).done).sort(byTm('')).concat(free.filter(b => !(st(b, '') || {}).done).sort(byDf('')));   // v37.7: пройденные по времени, затем по городу и названию, отложенные ниже
  $('#sb').innerHTML = head + `<p class="m rgn">${d < t0 ? 'Прошлый день — только просмотр. Состав — по текущим дням маршрута и правкам на этот день, а не как было тогда. «Пройдено» — по визитам и заявкам того дня.' : 'Заявки и визиты — только в сегодняшнем маршруте.'}</p>`
    + T.map(t => blk(t, P[t])).join('')
    + `<section class="rgs"><div class="rgh"><div class="rgw"><b>Свободные точки</b><span class="m">без ответственного — в маршруте у всех</span></div>${free.length ? `<div class="rcn"><b>${fdone}<span>/${free.length}</span></b><small>пройдено</small></div>` : ''}</div>${free.length ? `<div class="pbar"><span style="width:${Math.round(fdone / free.length * 100)}%"></span></div>` : ''}<div class="tline">${freeL.map(b => pt(b, '')).join('') || '<p class="m wke">Нет.</p>'}</div></section>`;
  if (keep) { const s2 = document.getElementById('sheet'); if (s2) s2.scrollTop = keep } }
function planView() { // постоянный маршрут по дням недели и правила подсказок — отдельная страница, чтобы не мешать листу на сегодня
  if (rtDay < 0) rtDay = wdNow(); shMode = 'route'; openSheet('rplan', 'Маршрут по дням');   // v33: неделя целиком (DECISIONS п. 51)
  $('#sb').innerHTML = `<p class="m wkin" id="wki"></p><div id="shl"></div>
  <details class="rt" style="margin-top:14px"><summary>Правила подсказок «Стоит заехать»</summary>
    <label><input type="checkbox" id="rtp" ${RT.plan ? 'checked' : ''}><span>Запланированные на сегодня (и просроченные)</span></label>
    <label><input type="checkbox" id="rtv" ${RT.visit ? 'checked' : ''}><span>Давно не было визита или заказа — более <input type="number" id="rtvd" min="1" max="365" value="${RT.vd}" class="nn"> дн.</span></label>
    <label><input type="checkbox" id="rto" ${RT.order ? 'checked' : ''}><span>Давно не было заказов — более <input type="number" id="rtod" min="1" max="365" value="${RT.od}" class="nn"> дн.</span></label>
    <label><input type="checkbox" id="rtq" ${RT.q ? 'checked' : ''}><span>Есть открытый вопрос или заметка</span></label>
    <p class="m" style="margin:6px 0 0">Подсказки показываются под маршрутом на сегодня. Статусы «Не заходить» и «Закрыт» не предлагаются (кроме вручную запланированных).</p></details>`;
  drawShops();
}
/* --- Маршрутный лист: постоянные дни посещения магазина + разовые правки на сегодня. Хранится на устройстве (попадает в резервную копию) --- */
const WD = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'], WDF = ['понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота', 'воскресенье'];
const rObj = v => v && typeof v == 'object' && !Array.isArray(v) ? v : {}, skey = b => b.id || 'n:' + b.n, wdNow = () => (new Date().getDay() + 6) % 7;
let RW = rObj(LS('rw')), RD = rObj(LS('rd')), rtDay = -1, rvK = '', rtAdd = false;   // RW: магазин → дни недели (0 — Пн); RD: дата → { add, rm } — добавленные и убранные только на этот день; rtDay: −1 — сегодня, иначе день недели
const rdToday = () => { const k = today(), d = rObj(RD[k]); return RD[k] = { add: Array.isArray(d.add) ? d.add : [], rm: Array.isArray(d.rm) ? d.rm : [] } };
const saveRoute = () => { const old = isoDay(Date.now() - 14 * 864e5); Object.keys(RD).forEach(k => { if (k < old) delete RD[k] }); LS('rw', RW); LS('rd', RD) };
/* v31: дни маршрута — у точки, в таблице (b.rw), общие для всех; ответственный (b.ow) — необязателен. Точка с ответственным попадает в маршрут только к нему.
   Пока сервер старше 31 — как раньше, дни на телефоне (RW). Разовые правки на день (RD) всегда на телефоне */
const wdays = b => CFG.API_URL && srvV >= 31 && Array.isArray(b.rw) ? b.rw : Array.isArray(RW[skey(b)]) ? RW[skey(b)] : [];
const inWeek = (b, i) => wdays(b).includes(i);
const myPt = b => !b.ow || norm(b.ow) == norm(me), canDays = b => role == 'admin' || myPt(b);   // своя или свободная точка; дни чужой меняет только администратор
const daysDeny = b => say('Точка «' + b.n + '» закреплена за «' + b.ow + '»: дни маршрута меняет он или администратор.\nДобавить её себе можно в разделе «В маршрут».');
/* v35. Маршрут на день — общий, в таблице (лист «Маршрут дня»): правки дня видны торговому на любом телефоне, администратор составляет маршрут за торговых.
   RDS — правки с сервера (последняя по дате, торговому и точке), поверх — неотправленные из очереди. Пока сервер старше 35 или у точки нет ID — как раньше, на телефоне (RD) */
let RDS = Array.isArray(LS('rds')) ? LS('rds') : [];
const rdSrv = () => !!CFG.API_URL && srvV >= 35;
const rdOn = (tr, d, id) => { let v; RDS.forEach(r => { if (r.d == d && r.sid == id && norm(r.tr) == norm(tr)) v = !!r.on }); shopq.forEach(q => { if (q.op == 'rday' && q.d == d && q.id == id && norm(q.tr) == norm(tr)) v = !!q.on }); return v };
const wdOfD = d => (new Date(d + 'T12:00:00').getDay() + 6) % 7, autoIn = (b, tr, d) => inWeek(b, wdOfD(d)) && (!b.ow || norm(b.ow) == norm(tr));   // по дням маршрута: своя или свободная точка
const inPlan = (b, tr, d) => { const v = b.id ? rdOn(tr, d, b.id) : undefined; return v !== undefined ? v : autoIn(b, tr, d) };
function rdSet(b, tr, d, on) { shopq = shopq.filter(q => !(q.op == 'rday' && q.id == b.id && q.d == d && norm(q.tr) == norm(tr)));   // v37: последняя правка точки на этот день заменяет неотправленные прежние (сервер всё равно берёт последнюю)
  shopq.push({ op: 'rday', id: b.id, n: b.n, c: b.c || '', a: b.a || '', d, tr, on, rid: 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) }); LS('shopq', shopq); sync() }
function inToday(b) { if (rdSrv() && b.id) return inPlan(b, me, today()); const d = rdToday(), k = skey(b); return !d.rm.includes(k) && (d.add.includes(k) || (inWeek(b, wdNow()) && myPt(b))) }
function migRd() { // v35: один раз — разовые правки сегодняшнего дня с телефона в таблицу (только точки с ID); после этого правки дня живут на сервере
  const k = today(), x = RD[k]; if (!x) return false; let n = 0; const go = (ids, on) => (Array.isArray(ids) ? ids : []).forEach(id => { const b = byId(id); if (b) { shopq.push({ op: 'rday', id: b.id, n: b.n, c: b.c || '', a: b.a || '', d: k, tr: me, on, rid: 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) }); n++ } });
  go(x.add, true); go(x.rm, false); delete RD[k]; saveRoute(); if (n) LS('shopq', shopq); return n > 0 }
/* v30. «Никого не было» и «Зайти позже» откладывают точку, а не закрывают: она остаётся в списке на сегодня (внизу, с пометкой), а если у неё нет плана —
   получает план на конец сегодняшнего дня. Не дошли — завтра точка в «Стоит заехать» как просроченная. План ставится на 23:59, а не на 00:00:
   сервер снимает план при визите, если план не позже времени визита, и иначе стёр бы его тем же отложенным визитом */
const DEFER = [VO[2], VO[4]], eod = () => dayMs(Date.now()) + 864e5 - 1, isToday = ms => !!ms && dayMs(ms) == dayMs(Date.now());
const visDone = b => isToday(b.lv) && !DEFER.includes(b.lb);                        // сегодня отмечен визит, который закрывает точку
const deferred = b => isToday(b.lv) && DEFER.includes(b.lb) && !isToday(b.lo);      // сегодня отложена (и заявки сегодня не было)
function offRoute(L, cur) { // v32: точки не из сегодняшнего маршрута, где я сегодня отметил закрывающий визит или оформил заявку (по ID, иначе по названию)
  const ids = new Set(), names = new Set();
  allHist().forEach(x => { if (x.del || !isMine(x) || !isToday(x.ts) || !x.h) return; if (x.h.sid) ids.add(x.h.sid); else names.add(norm(x.h.s || '')) });
  return L.filter(b => !cur.includes(b) && ((visDone(b) && norm(b.lw || '') == norm(me)) || (b.id && ids.has(b.id)) || names.has(norm(b.n)))) }
function doneToday(b) { return visDone(b) ? (b.lb || 'Визит отмечен') : isToday(b.lo) ? 'Заявка оформлена' : '' }   // точка пройдена: закрывающий визит или заявка сегодня
function planAfter(x, val, ts) { // после визита или заявки сегодня: отложили — план на сегодня (если плана нет); закрыли — снимаем план, срок которого сегодня или раньше. true — план изменён
  if (!x || !isToday(ts)) return false;
  if (val && DEFER.includes(val)) { if (x.pl) return false; x.pl = eod() } else { if (!x.pl || x.pl > eod()) return false; x.pl = 0 }
  saveMeta(x, ['pl']); return true }
function setToday(b, on) { if (rdSrv() && b.id) return rdSet(b, me, today(), on); const d = rdToday(), k = skey(b), auto = inWeek(b, wdNow()) && myPt(b); d.add = d.add.filter(x => x != k); d.rm = d.rm.filter(x => x != k); if (on && !auto) d.add.push(k); if (!on && auto) d.rm.push(k); saveRoute() }   // auto — точка и так в маршруте сегодня (по дням и своя/свободная)
function setWeek(b, i, on) { const a = wdays(b).filter(x => x != i); if (on) a.push(i); a.sort();
  if (CFG.API_URL && srvV >= 31 && b.id) { b.rw = a; LS('base', base); shopq.push({ op: 'days', id: b.id, n: b.n, c: b.c || '', a: b.a || '', days: a }); LS('shopq', shopq); sync(); return }   // v31: в таблицу, через очередь
  const k = skey(b); if (a.length) RW[k] = a; else delete RW[k]; saveRoute() }
function migrate31() { // один раз после перехода на v31: дни маршрута и режимы цен, заданные на телефоне, — на сервер, только туда, где в таблице пусто
  if (LS('mig31')) return false; let n = 0; const ok = x => x && x.id && base.includes(x), q = (x, o) => { shopq.push(Object.assign({ id: x.id, n: x.n, c: x.c || '', a: x.a || '' }, o)); n++ };
  Object.keys(RW).forEach(k => { const x = shopById(k), d = RW[k]; if (ok(x) && Array.isArray(d) && d.length && !(Array.isArray(x.rw) && x.rw.length)) { x.rw = d.filter(i => Number.isInteger(i) && i >= 0 && i <= 6).sort(); q(x, { op: 'days', days: x.rw }) } });
  Object.keys(VATP).forEach(k => { const x = shopById(k), m = VATP[k]; if (ok(x) && (m == 'vat' || m == 'net') && !x.vm) { x.vm = m; q(x, { op: 'vat', m }) } });
  RW = {}; VATP = {}; LS('rw', RW); LS('vatp', VATP); LS('mig31', 1); if (n) { LS('shopq', shopq); LS('base', base) } return n > 0 }
/* v37. Мой визит в точку сегодня: подсветка результата, повторное нажатие отменяет, другой результат заменяет (DECISIONS: второй визит, вариант C).
   LV — визиты, отмеченные на этом телефоне: { ключ точки: { id, ts, val, nt, prev } }; prev — сводка точки до визита (для отмены). Визит, созданный сервером при заявке (av_<id заявки>), восстанавливается по заявке */
let LV = (o => o && typeof o == 'object' && !Array.isArray(o) ? o : {})(LS('lvt'));
const lvSave = () => { Object.keys(LV).forEach(k => { if (!LV[k] || !isToday(LV[k].ts)) delete LV[k] }); LS('lvt', LV) };
const srvAuto = () => !!CFG.API_URL && srvV >= 37;   // сервер сам записывает визит «Взяли заказ» вместе с заявкой
const todayOrder = x => allHist().find(o => !o.del && isMine(o) && isToday(o.ts) && o.h && (x.id && o.h.sid ? o.h.sid == x.id : norm(o.h.s) == norm(x.n)));
function myToday(x) { if (!x || !isToday(x.lv) || norm(x.lw || '') != norm(me)) return null;
  if (cSh === x && Array.isArray(cLog)) { const ev = (feed(x) || []).filter(y => y.k == 'visit' && !y.state && isToday(y.ts) && norm(y.who || '') == norm(me)).sort((p, q) => q.ts - p.ts)[0];   // карточка открыта: ID визитов — из ленты (и свои с других телефонов, и созданные сервером)
    if (ev) return { id: ev.id, ts: ev.ts, val: ev.val, nt: ev.nt || '', auto: /^av_/.test(String(ev.id)) ? 1 : 0 } }
  const e = LV[skey(x)]; if (e && e.ts == x.lv && e.val == x.lb) return e;
  const o = srvAuto() && x.lb == VO[0] ? todayOrder(x) : null; if (o) return { id: 'av_' + o.id, ts: x.lv, val: x.lb, nt: '', auto: 1 };
  return { id: '', ts: x.lv, val: x.lb, nt: '' } }
const cardLive = x => view == 'shopc' && cSh === x && Array.isArray(cLog);   // карточка открыта и лента загружена — сводка точки считается по ленте
const redrawVis = x => { if (view == 'shops' || view == 'rplan') drawShops(); else if (view == 'shopc') shopCard(skey(x)) };
function quickVisit(x, val, nt, rep) { // отметка визита прямо из маршрута: время — сейчас; «Отменить» в подсказке снимает отметку. rep — сегодняшний визит этой точки, который новый заменяет
  const ts = Date.now(), vid = 'v' + ts.toString(36) + Math.random().toString(36).slice(2, 6), prev = { lv: x.lv, lb: x.lb, lw: x.lw, pl: x.pl }, k = skey(x), lv0 = LV[k]; if (x.pl && x.pl <= ts) x.pl = 0;
  const rb = rep && rep.id && CFG.API_URL ? visOp(x, 'cancel', { id: rep.id, ts: rep.ts, val: rep.val, nt: rep.nt || '' }, {}) : null;   // заменяемый визит снимается тем же запуском отправки
  if (CFG.API_URL) { visq.push({ id: vid, shop: x.n, sid: x.id || '', c: x.c, a: x.a, trader: me, ts, val, note: nt }); LS('visq', visq) }
  if (ts >= (x.lv || 0)) { x.lv = ts; x.lb = val; x.lw = me } const pc = planAfter(x, val, ts); LV[k] = { id: vid, ts, val, nt: nt || '', prev: rep && lv0 && lv0.prev ? lv0.prev : prev, was: rep ? lv0 && lv0.was : lv0 };   // v39.2: was — моя прежняя отметка за сегодня («Никого не было» → «Заказа нет»): отменили итог — снова действует она
  lvSave(); if (cardLive(x)) recalcLocal(x); LS('base', base); if (CFG.API_URL) sync(); setTimeout(() => geoOffer(x), 0);
  toast((rep ? 'Результат заменён: ' : DEFER.includes(val) ? 'Отложено: ' : 'Визит отмечен: ') + val, () => { if (CFG.API_URL) visOp(x, 'cancel', { id: vid, ts, val, nt }, {}); if (rb) rb(); if (cardLive(x)) recalcLocal(x); else Object.assign(x, prev); if (lv0) LV[k] = lv0; else delete LV[k]; lvSave(); if (pc) saveMeta(x, ['pl']); LS('base', base); redrawVis(x) });
}
function visitCancelCur(x, cur) { // повторное нажатие на выбранный результат — визит отменяется («Отменить» в подсказке возвращает)
  const k = skey(x), lv0 = LV[k], pv = lv0 && lv0.prev, old = { lv: x.lv, lb: x.lb, lw: x.lw, pl: x.pl }, back = CFG.API_URL ? visOp(x, 'cancel', { id: cur.id, ts: cur.ts, val: cur.val, nt: cur.nt || '' }, {}) : null;
  if (cardLive(x)) recalcLocal(x); else if (pv) Object.assign(x, pv); else { x.lv = 0; x.lb = ''; x.lw = '' } if (lv0 && lv0.was) LV[k] = lv0.was; else delete LV[k]; lvSave(); LS('base', base);
  toast('Визит отменён: ' + cur.val, () => { if (back) back(); if (cardLive(x)) recalcLocal(x); else Object.assign(x, old); if (lv0) LV[k] = lv0; lvSave(); LS('base', base); redrawVis(x) }); redrawVis(x) }
async function visitSwitch(x, val, nt) { // результат визита из маршрута с учётом сегодняшнего визита этой точки. true — визит записан
  const cur = myToday(x);
  if (cur && cur.val == val) {
    if (cur.auto) { await say('Этот визит создан заявкой. Чтобы убрать его, удалите заявку в «Истории».'); return false }
    if (!cur.id) { await say('Этот визит отмечен не на этом телефоне. Отменить его можно в карточке точки, в ленте событий.'); return false }
    visitCancelCur(x, cur); return false }
  if (val == VO[0] && srvAuto()) { await orderAt(x); return false }   // «Взяли заказ» — это заявка: визит сервер запишет сам, когда заявка будет оформлена
  if (!cur || DEFER.includes(cur.val)) { quickVisit(x, val, nt); return true }   // сегодня ничего или только «отложено» — новый визит без вопросов
  if (cur.id) { if (cur.auto && !await ask('По точке «' + x.n + '» сегодня есть заявка, визит «' + cur.val + '» создан ею.\nЗаменить результат на «' + val + '»?', 'Заменить')) return false; quickVisit(x, val, nt, cur); return true }   // итоговый результат другой — заменяет прежний
  if (await ask('По точке «' + x.n + '» сегодня уже отмечено «' + cur.val + '» (не на этом телефоне).\nДобавить ещё один визит?', 'Добавить')) { quickVisit(x, val, nt); return true }
  return false }
async function visitAfterDel(o) { // v37: удалили заявку — сервер снимает с неё визит «Взяли заказ»; спрашиваем, как записать визит
  const h = o && o.h || {}, sh = h.sid ? shopById(h.sid) : base.find(b => norm(b.n) == norm(h.s));
  if (!srvAuto() || !sh || !isMine(o) || !isToday(o.ts) || !(isToday(sh.lv) && sh.lb == VO[0] && sh.lv == o.ts && norm(sh.lw || '') == norm(me))) return;
  if (allHist().some(y => y.id != o.id && !y.del && isMine(y) && isToday(y.ts) && y.h && (h.sid ? y.h.sid == h.sid : norm(y.h.s) == norm(h.s)))) return;   // осталась другая заявка — визит в силе
  const R = [VO[1], VO[4], VO[3], VO[2]], i = await dlgShow('Заявка «' + (h.s || '—') + '» удалена.\nВизит «Взяли заказ» снят вместе с ней. Как записать визит?', [...R.map(t => ({ t, c: 'ok' })), { t: 'Не записывать визит', c: 'no' }], '', R.length);
  if (i < R.length) quickVisit(sh, R[i], ''); else { sh.lv = 0; sh.lb = ''; sh.lw = ''; LS('base', base); redrawVis(sh) } }
/* ============ v33. МАРШРУТ НА СЕГОДНЯ — лента «Еду сюда» (DECISIONS п. 52) ============
   Крупная карточка — только у точки, которую торговый сам выбрал («Еду сюда»); иначе — плашка «Куда едете?». Выбор хранится на телефоне до конца дня (ключ go) */
let GO = rObj(LS('go'));
const goKey = () => GO.d == today() && !GO.df ? String(GO.k || '') : '';
function setGo(k, df) { GO = k ? { d: today(), k, t: GO.k == k && GO.d == today() ? GO.t || Date.now() : Date.now() } : {}; if (df) GO.df = 1; LS('go', GO) }
function drawToday(L) {
  const byName = (a, b) => (a.c || '').localeCompare(b.c || '', 'ru') || a.n.localeCompare(b.n, 'ru'), tcl = b => visDone(b) ? nz(b.lv) : nz(b.lo);
  const cur = L.filter(b => inToday(b)).sort(byName), done = cur.filter(b => doneToday(b)).sort((a, b) => tcl(a) - tcl(b)), ext = offRoute(L, cur).sort((a, b) => tcl(a) - tcl(b));
  const todo = cur.filter(b => !doneToday(b)).sort((a, b) => deferred(a) - deferred(b)), gk = goKey(), gb = gk ? todo.find(b => skey(b) == gk) || null : null;
  const last = GO.d == today() && GO.k ? L.find(b => skey(b) == GO.k) : null, lastDone = last && !gb && (doneToday(last) || (GO.df && deferred(last))) ? last : null;
  const rest = todo.filter(b => b !== gb); rAll = rest.map(skey);   // v37.3: выбираемые точки — для «Выбрать все»
  const live = rest.filter(b => !deferred(b)), pct = cur.length ? Math.round(done.length / cur.length * 100) : 0;
  const addr = b => esc([b.a, b.c].filter(Boolean).join(' · ') || 'без адреса'), who = b => b.lw && norm(b.lw) != norm(me) ? ' · ' + esc(b.lw) : '';
  const lc = t => t ? t[0].toLowerCase() + t.slice(1) : '', oBy = b => { const o = allHist().find(x => !x.del && isToday(x.ts) && x.h && (b.id ? x.h.sid == b.id : norm(x.h.s) == norm(b.n))); const t = o ? trOf(o) : ''; return t && norm(t) != norm(me) ? ' · ' + esc(t) : '' }, psub = b => visDone(b) && !(isToday(b.lo) && b.lo >= b.lv) ? 'Визит ' + hhmm(b.lv) + ' · ' + esc(lc(b.lb)) + who(b) : 'Заявка ' + hhmm(b.lo) + oBy(b);   // v33: как в макете — «Заявка 11:40», «Визит 10:20 · взяли заказ»; v37: автовизит «Взяли заказ» создаётся вместе с заявкой (одинаковое время) — показываем заявку
  const dfs = b => `Отложено в ${hhmm(b.lv)} · ${esc(lc(b.lb))}${b.lw && b.lw != me ? ' (' + esc(b.lw) + ')' : ''}`;
  const tl = (node, body, cls = '') => `<div class="tl${cls}">${node}${body}</div>`;
  const dl = new Date().toLocaleDateString('ru', { weekday: 'long', day: 'numeric', month: 'long' }).toUpperCase();
  let h = `<div class="rhd"><div class="rhr"><div><div class="rdt">${esc(dl)}</div><div class="rtt">Маршрут</div></div>
    <div class="rcn" aria-label="пройдено ${done.length} из ${cur.length}${ext.length ? ' · вне маршрута: ' + ext.length : ''}"><b>${done.length}<span>/${cur.length}</span></b><small>пройдено${ext.length ? ' · +' + ext.length + ' вне маршрута' : ''}</small></div></div>
    <div class="pbar"><span style="width:${pct}%"></span></div>${rgOk() ? '<div class="seg pdseg"><button class="on" aria-pressed="true">Сегодня</button><button data-a="rgall">Другой день</button></div>' : ''}${CFG.API_URL ? '<button class="rsy" data-a="syn"><span class="sd"></span><span id="sy2"></span></button>' : ''}</div><div class="tline">`;   // v37.4: переключатель «Сегодня | Другой день»
  h += done.concat(ext).map(b => tl(`<span class="tn ok">${ico('check', 16)}</span>`, `<button class="tlp" data-a="scard" data-v="${esc(skey(b))}"><b>${esc(b.n)}</b><span class="m">${psub(b)}${ext.includes(b) ? ' · вне маршрута' : ''}</span></button>`)).join('');
  if (gb) { const k = esc(skey(gb));
    h += tl(`<span class="tn go">${ico('nav', 16)}</span>`, `<div class="gocard"><div class="gor"><span class="bdgl">ЕДУ СЮДА</span><span class="m">выбрано в ${hhmm(GO.t || Date.now())}</span></div>
      <div><b class="gon">${esc(gb.n)}</b><div class="gom">${addr(gb)}</div><div class="gom">${gb.lo ? 'Последняя заявка ' + ago(gb.lo) : 'Заявок ещё не было'}</div></div>
      ${deferred(gb) ? `<span class="dfl">${ico('clock', 15)} ${dfs(gb)}</span>` : ''}${gb.fq ? `<div class="goq"><span>ВОПРОС · </span>${esc(gb.fq)}</div>` : ''}
      <div class="gob"><button class="send" data-a="rvis" data-v="${k}">${ico('check', 22)}<span>Визит</span></button><button class="send acc" data-a="rord" data-v="${k}">${ico('bag', 22)}<span>Заявка</span></button></div>
      ${rvK == skey(gb) ? (cu => `<div class="sum rv"><b>Результат визита</b><p class="m" style="margin:4px 0 8px">${cu ? 'Сегодня отмечено: «' + esc(cu.val) + '». Другой результат заменит его, повторное нажатие на выбранный — отменит.' : srvAuto() ? 'Нажмите результат — визит запишется. «Взяли заказ» откроет заявку.' : 'Нажмите результат — визит запишется. Комментарий — по желанию.'}</p><input id="rvn" maxlength="500" placeholder="Комментарий (для «Другое» — обязательно)" style="margin:0 0 10px"><div class="vg vg2">${VO.map((t, i) => `<button data-a="rres" data-v="${i}"${cu && cu.val == t ? ' class="on" aria-pressed="true"' : ''}>${t}</button>`).join('')}</div></div>`)(myToday(gb)) : ''}
      ${gq(gb) ? `<a class="ghost gonav" href="${esc(geoUrl(gb))}" target="_blank" rel="noopener" data-a="navgo" data-v="${k}">${ico('nav', 18)} Как проехать</a>` : ''}
      <div class="gol"><button class="lnk" data-a="scard" data-v="${k}">Карточка точки</button><button class="lnk" data-a="rgox">Другая точка</button></div></div>`, ' now') }
  else if (cur.length && !live.length && !gb) { const od = allHist().filter(x => !x.del && isMine(x) && isToday(x.ts)), sm = od.reduce((a, x) => a + (+x.sum || 0), 0), np = done.length + ext.length;
    h += tl(`<span class="tn ok">${ico('check', 18)}</span>`, `<div class="rsum"><small>НА СЕГОДНЯ</small><b>Маршрут пройден</b><span>${np} ${pl3(np, 'точка', 'точки', 'точек')} · ${od.length ? `${od.length} ${pl3(od.length, 'заявка', 'заявки', 'заявок')} · <em>${tg(sm)}</em>` : 'заявок нет'}</span>${rest.length ? `<span>${rest.length == 1 ? 'Осталась отложенная точка' : 'Остались отложенные точки'} — зайдите, если успеете.</span>` : ''}</div>`, ' now') }
  else if (cur.length) h += tl('<span class="tn q">?</span>', `<div class="ask">${lastDone ? `<div class="askok">${ico('check', 18)}<span>${esc(lastDone.n)} — ${doneToday(lastDone) ? (visDone(lastDone) ? 'визит отмечен, ' + esc(lc(lastDone.lb)) : 'заявка оформлена') : 'отложено, ' + esc(lc(lastDone.lb))}</span></div>` : ''}<b>${lastDone ? 'Куда дальше?' : 'Куда едете?'}</b><p>Нажмите точку ниже — она встанет сюда с кнопками «Визит» и «Заявка».</p></div>`, ' now');
  else h += tl('<span class="tn q">?</span>', '<div class="ask"><b>На сегодня точек нет</b><p>Добавьте точку кнопкой ниже или настройте маршрут по дням недели.</p></div>', ' now');
  if (selMode) { const ks = new Set(rest.map(skey)); selSet.forEach(k => { if (!ks.has(k)) selSet.delete(k) }); if (!selSet.size) selMode = false }   // v37: выбор нескольких точек — убрали/выполнили выбранную, список обновился
  if (selMode && rest.length > 1) h += tl('<span class="tn nx"></span>', `<div class="tlb"><button class="ghost rsa" data-a="rselall">${selSet.size >= rest.length ? 'Снять все' : 'Выбрать все · ' + rest.length}</button></div>`);   // v37.3
  h += rest.map(b => { const k = esc(skey(b)), df = deferred(b), sl = selMode && selSet.has(skey(b));
    if (selMode) return tl(`<span class="tn ${df ? 'df' : 'nx'}"></span>`, `<div class="tlb"><button class="rrow rsl${df ? ' df' : ''}${sl ? ' on' : ''}" data-a="rsel" data-v="${k}" role="checkbox" aria-checked="${sl}"><span class="rck">${sl ? ico('check', 18) : ''}</span><span class="rrt"><b>${esc(b.n)}</b><span class="m">${df ? dfs(b) : esc([b.a, b.c].filter(Boolean).join(' · ') || 'без адреса') + (b.fq ? ' · есть вопрос' : '')}</span></span></button></div>`);
    return tl(`<span class="tn ${df ? 'df' : 'nx'}"></span>`, `<div class="tlb"><button class="rrow${df ? ' df' : ''}" data-a="rgo" data-v="${k}"><span class="rrt"><b>${esc(b.n)}</b><span class="m">${df ? dfs(b) : esc([b.a, b.c].filter(Boolean).join(' · ') || 'без адреса') + (b.fq ? ' · есть вопрос' : '')}</span></span><span class="rgo">Еду сюда${ico('chev', 20)}</span></button>${df ? `<button class="ghost rno" data-a="rrm" data-v="${k}"><span>Не зайду сегодня</span></button>` : ''}</div>`) }).join('');
  h += `</div>${selMode ? `<div class="selbar" role="toolbar"><b class="selc" aria-label="Выбрано: ${selSet.size}">${selSet.size}</b><button class="ok" data-a="rselrm"${selSet.size ? '' : ' disabled'}>Убрать с сегодня</button><button class="ghost2" data-a="rselx">Отмена</button></div>` : ''}<button class="ghost radd" data-a="radd">${ico('plus', 18)} Добавить точки на сегодня</button>`;   // v37.4: выбор магазинов — отдельный экран (pickView)
  $('#shl').innerHTML = h;
  const pick = (b, tags) => `<button class="shi" data-a="rpick" data-v="${esc(skey(b))}"><div style="flex:1;min-width:0"><b>${esc(b.n)}</b><div class="m">${addr(b)}</div>${tags ? `<div class="tg">${tags.map(t => `<span>${esc(t)}</span>`).join('')}</div>` : ''}</div><span class="pl add">+ добавить</span></button>`;
  const tips = L.filter(b => !inToday(b) && myPt(b)).map(b => ({ b, d: dueInfo(b) })).filter(x => x.d).sort((x, y) => y.d.sc - x.d.sc).slice(0, 20);
  $('#shx').innerHTML = (tips.length ? `<details class="rt rtip" data-o="rtip"${dOpen('rtip')}><summary><span>Стоит заехать · ${tips.length}</span><small class="m">не в маршруте, но давно не были или есть вопрос</small></summary>${tips.map(({ b, d }) => pick(b, d.tags)).join('')}</details>` : '')
    + `<div class="rnav"><button class="ghost" data-a="shm" data-v="all">Все магазины</button><button class="ghost" data-a="rplan">Маршрут по дням</button></div>`;   // v37.4: «Общий маршрут» / «Мой маршрут на другие дни» заменены переключателем «Другой день» (v35: общий лист — администратор ставит точки торговым)
  syncStatus();
}
function drawShops() {
  const route = shMode == 'route' && view != 'pick', q = norm(shQ);
  if (view == 'pick') return drawAll(base.filter(b => pkId(b) && (!shCity || norm(b.c) == norm(shCity)) && (!shT || b.ty == shT) && (!shRg || norm(b.rg) == norm(shRg)) && shMatch(b, q)));   // v37.4
  if (route && rtDay < 0) return drawToday(base);
  if (route) return drawWeek(base);   // v33: «Маршрут по дням» — вся неделя; лента на сегодня — все точки дня, поиск — только в списке для добавления
  let L = base.filter(b => (!shCity || norm(b.c) == norm(shCity)) && (!shT || b.ty == shT) && (!shRg || norm(b.rg) == norm(shRg)) && shMatch(b, q));   // v35: статус — рядом кнопок в drawAll (числа считаются с учётом обоих рядов)
  return drawAll(L);
}
/* v33. «Маршрут по дням» — неделя целиком: полоса нагрузки и карточка на каждый день; выбранный день раскрыт (DECISIONS п. 51) */
const WDV = ['понедельник', 'вторник', 'среду', 'четверг', 'пятницу', 'субботу', 'воскресенье'];   // «добавить в …»
function drawWeek(L) {
  const byName = (a, b) => (a.c || '').localeCompare(b.c || '', 'ru') || a.n.localeCompare(b.n, 'ru'), td = wdNow();
  const day = i => L.filter(b => inWeek(b, i) && (myPt(b) || role == 'admin')).sort(byName), D = WD.map((d, i) => day(i)), mx = Math.max(1, ...D.map(x => x.length));
  const uniq = new Set(D.flat()).size, tot = D.reduce((a, x) => a + x.length, 0);
  $('#wki').textContent = 'В эти дни точки сами попадают в маршрут на сегодня.' + (tot ? ` На неделе ${tot} ${pl3(tot, 'заезд', 'заезда', 'заездов')} в ${uniq} ${pl3(uniq, 'точку', 'точки', 'точек')}.` : '');
  let h = `<div class="wks" role="group" aria-label="Нагрузка по дням">${WD.map((d, i) => `<button class="wkc${rtDay == i ? ' on' : ''}" data-a="rday" data-v="${i}" aria-pressed="${rtDay == i}"><b>${D[i].length}</b><span class="wkb" style="height:${Math.max(4, Math.round(D[i].length / mx * 44))}px"></span><span class="wkd">${d}</span></button>`).join('')}</div>`;
  h += D.map((list, i) => { const open = i == rtDay, nm = WDF[i][0].toUpperCase() + WDF[i].slice(1), cnt = list.length ? list.length + ' ' + pl3(list.length, 'точка', 'точки', 'точек') : 'точек нет';
    const head = `<button class="wkh" data-a="rday" data-v="${open ? -2 : i}">${i == td ? '<span class="bdgl">СЕГОДНЯ</span>' : ''}<b>${nm}</b><span class="m">${cnt}</span>${ico(open ? 'up2' : 'down2', 20)}</button>`;
    if (!open) return `<div class="wkd2">${head}${list.length ? `<div class="wkt">${list.slice(0, list.length > 5 ? 4 : 5).map(b => `<span>${esc(b.n)}</span>`).join('')}${list.length > 5 ? `<span>ещё ${list.length - 4}</span>` : ''}</div>` : ''}</div>`;
    return `<div class="wkd2 on">${head}${list.map(b => `<div class="wkr"><button class="wkn" data-a="scard" data-v="${esc(skey(b))}"><b>${esc(b.n)}</b><span class="m">${esc([b.a, b.c].filter(Boolean).join(' · ') || 'без адреса')}${b.ow ? ' · ' + esc(b.ow) : ''}</span></button><button class="ghost wkx" data-a="rwrm" data-v="${esc(skey(b))}">${ico('x', 16)}<span>Убрать</span></button></div>`).join('') || '<p class="m wke">В этот день точек нет.</p>'}
      <div class="wka"><button class="ghost radd" data-a="radd">${ico(rtAdd ? 'x' : 'plus', 18)} ${rtAdd ? 'Скрыть список' : 'Добавить магазин в ' + WDV[i]}</button>${rtAdd ? `<input id="shq" type="search" placeholder="Название, адрес или район" value="${esc(shQ)}"><div id="sha"></div>` : ''}</div></div>` }).join('');
  $('#shl').innerHTML = h; if (rtAdd) drawWeekAdd(L);
}
function drawWeekAdd(L = base) { const i = rtDay, q = norm(shQ), cur = L.filter(b => inWeek(b, i));
  const rest = L.filter(b => !cur.includes(b) && canDays(b) && shMatch(b, q)).sort((a, b) => a.n.localeCompare(b.n, 'ru'));
  $('#sha').innerHTML = (rest.slice(0, 40).map(b => `<button class="shi" data-a="rpick" data-v="${esc(skey(b))}"><div style="flex:1;min-width:0"><b>${esc(b.n)}</b><div class="m">${esc([b.a, b.c].filter(Boolean).join(' · ') || 'без адреса')}</div></div><span class="pl add">+ добавить</span></button>`).join('')
    + (rest.length > 40 ? `<p class="m" style="margin:0 2px 8px">Показаны первые 40 из ${rest.length}. Уточните поиском.</p>` : '') || '<p class="empty">Подходящих магазинов нет: все уже в этом дне или не подходят под поиск.</p>') + nwBtn(shQ) }
/* v33. «Все магазины» — вкладки по смыслу и срочность (DECISIONS п. 49). Только на устройстве, по данным, которые уже есть; пороги — те же, что у подсказок (RT.vd, RT.od) */
let shF = 'all';
const SHF = [['all', 'Все'], ['took', 'Брали заявку'], ['far', 'Давно без визита'], ['noord', 'Без заказов'], ['mine', 'Мои'], ['ref', 'Не работаем']];   // v34: «Брали заявку» — заявка за 5 дней (сегодня и 4 дня назад); «Давно без визита» — ни визита, ни заявки (заявка — тоже посещение, как «Взяли заказ»); «Не работаем» — отказались, не заходить, закрыты
const dAgo = ms => ms ? Math.max(0, Math.floor((dayMs(Date.now()) - dayMs(ms)) / 864e5)) : null;   // дней с даты; null — не было
const shOut = b => b.st == 'ref' || b.st == 'no' || b.st == 'closed';   // не работаем: в общем списке — свёрнуто внизу
function shClass(b) { const dc = dAgo(lastC(b)), dor = dAgo(b.lo), out = shOut(b);
  return { dc, out, far: !out && (dc === null || dc >= RT.vd), noord: !out && (dor === null || dor >= RT.od), mine: !!b.ow && norm(b.ow) == norm(me), ref: out, took: dor !== null && dor <= 4 } }
const shUrg = (a, b) => { const x = shClass(a).dc, y = shClass(b).dc; return (x === null ? 1e9 : x) == (y === null ? 1e9 : y) ? a.n.localeCompare(b.n, 'ru') : (y === null ? 1e9 : y) - (x === null ? 1e9 : x) };   // сначала без контактов, потом — дольше всего не были
function shRow(b) { const k = shClass(b), urg = k.dc === null || k.dc >= RT.vd;
  const own = b.ow ? (k.mine ? 'вы' : esc(b.ow)) : (CFG.API_URL && srvV >= 31 ? 'свободная' : '');
  const sub = !b.lv && !b.lo ? 'Ни визитов, ни заказов' : [b.lv ? 'Визит ' + ago(b.lv) : '', b.lo ? 'заказ ' + ago(b.lo) : 'заказов не было'].filter(Boolean).join(' · ');
  const tile = k.dc === null ? '<b>нет</b><small>визитов</small>' : k.dc == 0 ? '<b class="sm">сегодня</b>' : `<b>${k.dc}</b><small>дн.</small>`;
  if (view == 'pick' && pk) { const key = esc(skey(b)), tail = `<span class="sdt${urg ? ' urg' : ''}" aria-label="${k.dc === null ? 'контактов не было' : 'дней с последнего контакта: ' + k.dc}">${tile}</span>`;   // v37.4: тап — добавить, удержание — выбрать несколько
    if (pkIn(b)) return `<div class="shrow off" aria-disabled="true"><span class="pkc"></span><span class="srt"><b>${esc(b.n)}</b><span class="m">Уже в этом дне</span></span><span class="sdt in">${ico('check', 18)}</span></div>`;
    const sl = pkMode && pkSel.has(skey(b));
    return `<button class="shrow${sl ? ' pks' : ''}" data-a="pkrow" data-v="${key}"${pkMode ? ` role="checkbox" aria-checked="${sl}"` : ''}>${pkMode ? `<span class="pkc${sl ? ' on' : ''}">${sl ? ico('check', 16) : ''}</span>` : ''}<span class="srt"><b>${esc(b.n)}</b><span class="srp">${pillOf(b) || '<span class="pl nt">Без статуса</span>'}${own ? `<span class="m">· ${own}</span>` : ''}</span><span class="m">${[b.ty, b.a, b.c, b.rg].filter(Boolean).map(esc).join(' · ')}</span><span class="m">${sub}</span></span>${tail}</button>` }
  return `<button class="shrow" data-a="scard" data-v="${esc(skey(b))}"><span class="srt"><b>${esc(b.n)}</b><span class="srp">${pillOf(b) || '<span class="pl nt">Без статуса</span>'}${own ? `<span class="m">· ${own}</span>` : ''}</span><span class="m">${[b.ty, b.a, b.c, b.rg].filter(Boolean).map(esc).join(' · ')}</span><span class="m">${sub}</span></span><span class="sdt${urg ? ' urg' : ''}" aria-label="${k.dc === null ? 'контактов не было' : 'дней с последнего контакта: ' + k.dc}">${tile}</span></button>` }
const STS = { reg: 'Постоянный', good: 'Хороший', prom: 'Перспективный', neu: 'Нейтральный', hard: 'Сложный', no: 'Не заходить', closed: 'Закрыт', ref: 'Отказались' };   // v35: короткие названия статусов для ряда кнопок
function drawAll(L0) { // v35: два ряда кнопок — «что с точкой» и статус; числа в каждом ряду — с учётом выбора в другом
  const stOk = b => !shSt || (shSt == '-' ? !b.st : b.st == shSt), fOk = b => shF == 'all' || shClass(b)[shF], L = L0.filter(stOk), cnt = {};
  SHF.forEach(([f]) => { cnt[f] = f == 'all' ? L.length : L.filter(b => shClass(b)[f]).length });
  if (shF != 'all' && !SHF.some(([f]) => f == shF)) shF = 'all'; if (shF == 'mine' && !cnt.mine) shF = 'all';
  const Lf = L0.filter(fOk), sc = k => Lf.filter(b => k == '-' ? !b.st : b.st == k).length, sts = [...Object.keys(ST).map(k => [k, STS[k] || ST[k][0], sc(k)]).filter(x => x[2] || x[0] == shSt), ...(sc('-') || shSt == '-' ? [['-', 'Без статуса', sc('-')]] : [])];
  $('#shf').innerHTML = `<div class="shfg"><small class="shfl">Что с точкой</small><div class="chips shfc">${SHF.filter(([f]) => f != 'mine' || cnt.mine).map(([f, t]) => `<button class="chip${shF == f ? ' on' : ''}" data-a="shf" data-v="${f}" aria-pressed="${shF == f}">${t} <em>${cnt[f]}</em></button>`).join('')}</div></div>
    ${sts.length ? `<div class="shfg"><small class="shfl">Статус</small><div class="chips shfc">${sts.map(([k, t, n]) => `<button class="chip${shSt == k ? ' on' : ''}" data-a="shst" data-v="${k}" aria-pressed="${shSt == k}">${k && k != '-' ? `<span class="sdot" style="background:${ST[k][1]}"></span>` : ''}${t} <em>${n}</em></button>`).join('')}</div></div>` : ''}
    <div class="shsort m">${ico('down', 16)} ${shF == 'took' ? 'Заявки с ' + fd(locIso(Date.now() - 4 * 864e5)) + ' по ' + fd(locIso(Date.now())) + ' (5 дней), сначала свежие' : 'По срочности: сначала те, где давно не были'}</div>`;
  const grp = (t, list) => list.length ? `<h3 class="sub">${t} · ${list.length}</h3><div class="shls">${list.map(shRow).join('')}</div>` : '';
  let h, vis = [];
  if (shF == 'all') { const live = L.filter(b => !shOut(b)), out = L.filter(shOut).sort(shUrg); vis = live;
    h = grp('Давно без визита', live.filter(b => shClass(b).far).sort(shUrg)) + grp('Были недавно', live.filter(b => !shClass(b).far).sort(shUrg))
      + (out.length ? `<details class="rt shout" data-o="shout"${dOpen('shout')}><summary>Отказались, не заходить, закрыты · ${out.length}</summary><div class="shls">${out.map(shRow).join('')}</div></details>` : '') }
  else { vis = L.filter(b => shClass(b)[shF]); h = grp(SHF.find(([f]) => f == shF)[1], vis.sort(shF == 'took' ? (a, b) => (b.lo || 0) - (a.lo || 0) : shUrg)) }
  let pre = '', post = '';
  if (view == 'pick' && pk && pkMode) { pkVis = vis.filter(b => !pkIn(b)).map(skey); const all = pkVis.length && pkVis.every(k => pkSel.has(k)), n = pkSel.size;   // v37.4: «Выбрать все» — те, что видны под фильтрами и ещё не в дне
    pre = `<div class="pksa"><button class="ghost rsa" data-a="pkall">${all ? 'Снять все' : 'Выбрать все · ' + pkVis.length}</button></div>`;
    post = `<div class="selbar pkbar" role="toolbar"><b class="selc" aria-label="Выбрано: ${n}">${n}</b><button class="ok" data-a="pkgo"${n ? '' : ' disabled'}>Добавить ${n} на ${fdl(pk.d)}</button><button class="ghost2" data-a="pkx">Отмена</button></div>` }
  $('#shl').innerHTML = pre + (h || '<p class="empty">Магазинов не найдено</p>') + nwBtn(shQ) + post;
}
/* v37.4. Выбор магазинов в маршрут — один экран для сегодня и любого другого дня: те же поиск и фильтры, что во «Все магазины».
   Тап по магазину — сразу в день (с «Отменить»); удержание — выбор нескольких (фильтры остаются), «Добавить N на …» */
let pk = null, pkMode = false, pkSel = new Set(), pkVis = [];   // pk: { tr — чей маршрут, d — день, from — откуда пришли ('today' | 'day') }
const fdl = d => new Date(d + 'T12:00:00').toLocaleDateString('ru', { day: 'numeric', month: 'long' });
const relD = d => { const n = Math.round((new Date(d + 'T12:00:00') - new Date(today() + 'T12:00:00')) / 864e5); return n == 0 ? 'сегодня' : n == 1 ? 'завтра' : n == 2 ? 'послезавтра' : n == -1 ? 'вчера' : n == -2 ? 'позавчера' : n < 0 ? -n + ' ' + pl3(-n, 'день', 'дня', 'дней') + ' назад' : 'через ' + n + ' ' + pl3(n, 'день', 'дня', 'дней') };
const inDay = (b, tr, d) => norm(tr) == norm(me) && d == today() ? inToday(b) : b.id ? inPlan(b, tr, d) : false;   // точка в маршруте торгового на день (по данным на телефоне)
let cRt = { tr: '', d: '' };   // раздел «В маршрут» в карточке: чей маршрут и какой день выбран
const pkOwn = () => !!pk && norm(pk.tr) == norm(me) && pk.d == today();   // свой маршрут на сегодня — точки без ID тоже можно (как раньше)
const pkId = b => !!b.id || pkOwn();
const pkIn = b => { if (!pk) return false; if (pkOwn()) return inToday(b); if (!b.id) return false; const v = rgOn(pk.tr, pk.d, b.id); return v !== undefined ? v : autoIn(b, pk.tr, pk.d) };
const pkPut = (b, on) => { if (pkOwn()) setToday(b, on); else if (b.id) rdSet(b, pk.tr, pk.d, on) };
function pickBody() { if (!pk) return;
  $('#sb').innerHTML = `<div class="pkh"><div class="eyebrow">План · ${relD(pk.d)}${norm(pk.tr) == norm(me) ? '' : ' · ' + esc(pk.tr)}</div><div class="pkt" role="heading" aria-level="2">Добавить на ${fdl(pk.d)}</div><p class="m pkn">Нажмите на магазин — он сразу попадёт в день. Чтобы выбрать несколько, удерживайте.</p></div>` + shFilt();
  drawShops() }
function pickView(tr, d, from) { if (!tr || !d || (role != 'admin' && norm(tr) != norm(me))) return;
  pk = { tr, d, from: from || 'today' }; pkMode = false; pkSel = new Set(); pkVis = []; shQ = ''; if (shCity === null) shCity = H.c || '';
  if (!pkOwn()) loadRg(d);
  openSheet('pick', 'Выбор магазинов'); pickBody() }
function pkBack() { const f = pk && pk.from == 'day'; pk = null; pkMode = false; pkSel = new Set(); if (f) rgView(); else { shMode = 'route'; shopsView() } }
function pkStart(k) { if (pkMode || !pk || !k) return; const b = shopById(k); if (!b || pkIn(b)) return; pkMode = true; pkSel = new Set([k]); try { navigator.vibrate && navigator.vibrate(15) } catch (_) {} drawShops() }
function pkExit() { if (!pkMode && !pkSel.size) return; pkMode = false; pkSel = new Set(); if (view == 'pick') drawShops() }
function pkAdd(xs) { xs = xs.filter(b => b && !pkIn(b)); if (!xs.length) return;
  const tr = pk.tr, d = pk.d, put = on => { if (!pk || pk.tr != tr || pk.d != d) { const ps = pk; pk = { tr, d }; xs.forEach(b => pkPut(b, on)); pk = ps } else xs.forEach(b => pkPut(b, on)) };
  put(true); const where = (norm(tr) == norm(me) ? '' : tr + ', ') + fdl(d);
  cSaved(xs.length == 1 ? 'Добавлена: «' + xs[0].n + '» · ' + where : 'Добавлено ' + xs.length + ' ' + pl3(xs.length, 'точка', 'точки', 'точек') + ' · ' + where, () => { put(false); if (view == 'pick') drawShops(); else if (view == 'rall') rgView(); else if (view == 'shops') drawShops() }) }
// v39.2: телефоны из поля «Телефон»: два номера — две кнопки, добавочный и подписи не приклеиваются. d — для набора, t — как записан
function tels(s) { const L = []; (String(s || '').match(/\+?\d[\d\s()\-–.]{3,}\d/g) || []).forEach(m => { const d = m.replace(/\D/g, ''), many = d.length > 12 && d.length % 11 == 0;
    (many ? d.match(/.{11}/g) : [d]).forEach(x => { if (x.length < 5) return; L.push({ d: x.length == 11 && /^[78]/.test(x) ? '+7' + x.slice(1) : x.length == 10 && x[0] == '7' ? '+7' + x : (/^\+/.test(m) && !many ? '+' : '') + x, t: many ? x : m.trim() }) }) });
  if (!L.length) { const d = String(s || '').replace(/[^\d+]/g, ''); if (d) L.push({ d, t: String(s).trim() }) } return L }
const waNum = s => { const d = String(s || '').replace(/\D/g, ''); return d.length == 11 && d[0] == '8' ? '7' + d.slice(1) : d.length == 10 && d[0] == '7' ? '7' + d : d };   // v39.2: WhatsApp понимает только код страны: 8 777… → 7 777…
const shopById = v => String(v).startsWith('n:') ? base.find(b => b.n == v.slice(2)) : byId(v);
let cVO = false, cOpen = new Set((Array.isArray(LS('copen')) ? LS('copen') : []).map(String));   // cVO — открыта отметка визита; cOpen — какие разделы карточки раскрыты (запоминается)
const feedSub = x => { const ev = feed(x); return ev === null ? (cLog === false ? 'не загрузилась' : 'загружается…') : ev.length ? 'последнее: ' + ft(ev[0].ts) : 'событий пока нет' };
function shopCard(v) {
  const x = shopById(v) || cSh; if (!x) return shopsView();
  if (cKey != (x.id || x.n)) { cKey = x.id || x.n; cLog = null; cMine = 0; cTot = 0; evF = 'all'; evEd = ''; cErr = ''; cSt = x.st || '-'; cVO = false; cRt = { tr: me, d: today() }; loadLog(x) } cSh = x;
  if (view != 'shopc' && view != 'shop') { const sh0 = document.getElementById('sheet'); RET = ['shops', 'rall', 'rplan'].includes(view) ? { v: view, y: sh0 ? sh0.scrollTop : 0 } : null }   // v37.7: список, из которого пришли, и его прокрутка
  openSheet('shopc', ''); const wk = WD.filter((d, i) => inWeek(x, i));
  const sec = (id, title, sub, body, ic) => `<details class="sc cs" data-s="${id}"${(id == 'rt' ? !cOpen.has('rt0') : cOpen.has(id)) ? ' open' : ''}><summary>${ic ? ico(ic, 22) : ''}<span class="cst">${title}<small class="m"${id == 'feed' ? ' id="fsub"' : ''}>${sub}<em class="svm" id="sv-${id}">${secMark(x, id)}</em></small></span></summary>${body}</details>`;
  const visit = cVO ? `<div class="sum rv" style="margin-top:10px"><b>Результат визита</b><p class="m" style="margin:4px 0 8px">Нажмите результат — визит запишется. Комментарий — по желанию.</p><input id="vn" maxlength="500" placeholder="Комментарий (для «Другое» — обязательно)" style="margin:0 0 10px"><div class="vg vg2">${VO.map((t, i) => `<button data-a="vis" data-v="${i}"${(c0 => c0 && c0.val == t ? ' class="on" aria-pressed="true"' : '')(myToday(x))}>${t}</button>`).join('')}</div>
    <details class="mini" style="margin-top:10px"><summary>Визит был раньше — указать дату и время</summary><div class="vdt"><input type="date" id="vd" max="${today()}" value="${today()}" aria-label="Дата визита"><input type="time" id="vt" value="${hhmm(Date.now())}" data-t0="${hhmm(Date.now())}" aria-label="Время визита"></div></details>
    <div class="m" id="myl" style="margin-top:8px">${myLast(x) ? 'Ваш последний визит сюда: ' + ft(myLast(x)) : 'Вы здесь ещё не отмечались'}</div></div>` : '';
  const stBody = `<div class="sg"><button data-a="sst" data-v="-" class="${cSt == '-' ? 'on' : ''}" style="grid-column:1/3">Не были (без статуса)</button>${Object.keys(ST).map(k => `<button data-a="sst" data-v="${k}" class="${cSt == k ? 'on' : ''}">${ST[k][0]}</button>`).join('')}</div>
    <div id="stw" ${cSt == '-' ? 'hidden' : ''}><input id="stn" maxlength="500" placeholder="${stPh(cSt)}" value="${esc(x.nt || '')}" style="margin:10px 0 0"><div class="rsn"${cSt == 'ref' ? '' : ' hidden'}><p class="m" style="margin:8px 0 6px">Причина — по желанию. Частые:</p>${RSN.map(r => `<button data-a="rsn" data-v="${esc(r)}">${esc(r)}</button>`).join('')}<button data-a="rsn" data-v="">Без причины</button></div></div><div class="m" style="margin-top:10px">Действует с (необязательно — если статус был установлен раньше)</div><input type="date" id="sef" max="${today()}" style="margin-top:4px"><button class="send" style="margin-top:10px" data-a="sstsave">Сохранить статус</button>`;
  const plBody = `<div class="pr2"><input type="date" id="pld" min="${today()}" value="${x.pl ? isoDay(x.pl) : today()}" aria-label="Дата визита по плану"><button data-a="plan">${x.pl ? 'Перенести' : 'Запланировать'}</button>${x.pl ? '<button class="ghost2" data-a="planx">Убрать</button>' : ''}</div>
    <input id="fqi" maxlength="500" placeholder="Открытый вопрос / что не забыть" value="${esc(x.fq || '')}" style="margin:10px 0 0"><div class="pr2"><button data-a="fqs">Сохранить вопрос</button>${x.fq ? '<button class="ghost2" data-a="fqx">Решён</button>' : ''}</div>`;
  const ctBody = `<input id="ict" maxlength="100" placeholder="Имя, должность" value="${esc(x.ct || '')}" style="margin:4px 0 8px"><input id="itl" maxlength="40" inputmode="tel" placeholder="Телефон" value="${esc(x.tl || '')}" style="margin:0 0 8px"><input id="iul" maxlength="120" placeholder="Юрлицо: ИП или ТОО (как в документах)" value="${esc(x.ul || '')}" style="margin:0 0 8px"><button class="ghost" style="margin-top:0" data-a="sinfo">${ico('save', 18)} Сохранить контакт</button>`;
  const own0 = CFG.API_URL && srvV >= 31 ? `<span class="pl nt">${x.ow ? (norm(x.ow) == norm(me) ? 'Ваша точка' : 'Ответственный: ' + esc(x.ow)) : 'Точка свободна'}</span>` : '';
  $('#sb').innerHTML = `<div class="shh"><div class="shr"><div class="shk">${esc([x.ty || 'точка', x.c].filter(Boolean).join(' · ').toUpperCase())}</div><button class="ghost shed" data-a="sedit2">${ico('edit', 18)} Изменить</button></div>
    <div class="shn">${esc(x.n)}</div><div class="gom">${esc(x.a || 'без адреса')}</div>${x.ul ? `<div class="shul">${esc(x.ul)}</div>` : ''}
    <div class="shp">${pillOf(x) || '<span class="pl nt">Без статуса</span>'}${own0}${x.pl ? `<span class="pl wait">Визит по плану: ${fd(isoDay(x.pl))}</span>` : ''}</div>
    ${x.sb ? `<div class="m">Статус поставил ${esc(x.sb)}, ${fd(isoDay(x.sa))}</div>` : ''}${x.nt ? `<div class="shnt">${esc(x.nt)}</div>` : ''}</div>
  <div class="sht3" id="sml">${sumTiles(x)}</div>
  ${x.fq ? `<div class="shq"><small>ОТКРЫТЫЙ ВОПРОС</small><b>${esc(x.fq)}</b></div>` : ''}${x.nb ? `<div class="shnb"><small>ЗАМЕТКИ</small><div>${esc(x.nb)}</div></div>` : ''}
  <div class="cta"><button class="send alt${cVO ? ' on' : ''}" data-a="cvis">${ico(cVO ? 'x' : 'check', 22)} ${cVO ? 'Закрыть' : 'Визит'}</button><button class="send" data-a="sord" data-v="${esc(x.id || '')}">${ico('bag', 22)} Заявка</button></div>
  ${visit}
  ${x.tl || gq(x) ? `<div class="cta2">${tels(x.tl).map((n, i, T) => `<a class="ghost" href="tel:${esc(n.d)}">${ico('phone', 18)} ${T.length > 1 ? esc(n.t) : 'Позвонить'}</a>`).join('')}${gq(x) ? `<a class="ghost" href="${esc(geoUrl(x))}" target="_blank" rel="noopener" data-a="navgo" data-v="${esc(skey(x))}">${ico('nav', 18)} Как проехать</a>` : ''}</div>` : ''}
  <div class="scs">
  ${rtSec(x, sec)}
  ${sec('days', 'Дни маршрута', wk.length ? wk.join(', ') : 'не заданы', `<div class="m">${canDays(x) ? 'В эти дни магазин сам попадает в маршрут на сегодня' + (x.ow ? '' : ' (у всех торговых, пока точка свободна)') : 'Точка закреплена за «' + esc(x.ow) + '»: дни меняет он или администратор'}</div><div class="wk" style="margin:8px 0 0">${WD.map((d, i) => `<button data-a="rwd" data-v="${i}" class="${inWeek(x, i) ? 'on' : ''}"${canDays(x) ? '' : ' disabled'}>${d}</button>`).join('')}</div>`, 'cal')}
  ${CFG.API_URL && srvV >= 31 ? sec('own', 'Ответственный', x.ow ? esc(x.ow) + (norm(x.ow) == norm(me) ? ' (вы)' : '') : 'свободная точка', ownBody(x), 'user') : ''}
  ${sec('vat', 'Цены для магазина', vatSub(x), vatBody(x), 'tag')}
  ${x.id && CFG.API_URL ? sec('nb', 'Заметки', x.nb ? esc(x.nb.split('\n')[0].slice(0, 40)) + (x.nb.length > 40 || x.nb.includes('\n') ? '…' : '') : 'нет', `<textarea id="inb" maxlength="2000" rows="4" placeholder="Что важно знать о точке: как подъехать, кого спросить, когда принимают товар">${esc(x.nb || '')}</textarea><div class="pr2 nbb"><button class="ghost" data-a="snb">${ico('save', 18)} Сохранить заметку</button>${x.nb ? `<button class="ghost bad" data-a="snbc">${ico('trash', 18)} Очистить</button>` : ''}</div>`, 'edit') : ''}
  ${sec('ct', 'Контакт и юрлицо', esc([x.ct, x.tl, x.ul].filter(Boolean).join(' · ')) || 'не указаны', ctBody, 'phone')}
  ${sec('geo', 'Место точки', geoTxt(x), geoBody(x), 'pin')}
  ${sec('plan', 'План и вопрос', [x.pl ? 'визит ' + fd(isoDay(x.pl)) : '', x.fq ? 'есть вопрос' : ''].filter(Boolean).join(' · ') || 'не заданы', plBody, 'clock')}
  ${sec('feed', 'Лента событий', feedSub(x), `<div class="m">Заказы, визиты и статусы. Время события и время внесения показаны отдельно, если различаются.</div><div id="feed">${feedHtml(x)}</div>`, 'list')}
  ${sec('st', 'Статус', x.st && ST[x.st] ? ST[x.st][0] : 'не задан', stBody, 'check')}
  </div>
`;
}
/* v37.4. Карточка магазина → «В маршрут»: 7 дней (сегодня и 6 вперёд) с числом точек в дне; зелёная рамка — точка уже в дне. Администратор выбирает, в чей маршрут */
function rtSec(x, sec) {
  const adm = role == 'admin', t0 = today(); if (!adm || !cRt.tr) cRt.tr = me; if (!cRt.d || cRt.d < t0) cRt.d = t0;
  const tr = cRt.tr, d = cRt.d, ds = Array.from({ length: 7 }, (_, i) => addD(t0, i)), isMe = norm(tr) == norm(me), who = isMe ? '' : tr, can = !!x.id || (isMe && d == t0), on = inDay(x, tr, d);
  const trList = adm ? [...new Set([me, ...trs].filter(Boolean))] : [];
  const inD = ds.filter(z => inDay(x, tr, z)), sub = (isMe ? 'в вашем маршруте' : 'в маршруте «' + esc(tr) + '»') + (inD.length ? ': ' + inD.map(z => z == t0 ? 'сегодня' : fd(z)).join(', ') : ' на ближайшие 7 дней нет');
  const chips = adm && trList.length > 1 ? `<div class="eyebrow">В чей маршрут</div><div class="chips" style="margin:0 0 10px">${trList.map(t => `<button class="chip${norm(t) == norm(tr) ? ' on' : ''}" data-a="rttr" data-v="${esc(t)}" aria-pressed="${norm(t) == norm(tr)}">${norm(t) == norm(me) ? 'Мой' : esc(t)}</button>`).join('')}</div>` : '';
  const days = `<div class="wk rtw" role="group" aria-label="День маршрута">${ds.map((z, i) => { const n = base.filter(b => inDay(b, tr, z)).length, here = inDay(x, tr, z); return `<button data-a="rtdy" data-v="${z}" class="${here ? 'in' : ''}${z == d ? ' on' : ''}" aria-pressed="${z == d}" aria-label="${esc(fdl(z))}: ${n} ${pl3(n, 'точка', 'точки', 'точек')}${here ? ', магазин уже в дне' : ''}"><small>${i == 0 ? 'СЕГ' : WD[wdOfD(z)].toUpperCase()}</small>${+z.slice(8)}<em>${n}</em></button>` }).join('')}</div>`;
  const lbl = on ? (isMe ? 'Убрать ' + (d == t0 ? 'из маршрута на сегодня' : 'с ' + fdl(d)) : 'Убрать из маршрута «' + esc(tr) + '» ' + (d == t0 ? 'на сегодня' : 'с ' + fdl(d))) : (isMe ? 'Добавить на ' : 'Добавить в маршрут «' + esc(tr) + '» на ') + (d == t0 ? 'сегодня' : fdl(d));   // имена не склоняем
  return sec('rt', 'В маршрут', sub, `${chips}${days}<p class="m rth">Зелёная рамка — магазин уже в этом дне. Число — сколько точек в дне. Дни недели, по которым магазин ездит всегда, — в разделе «Дни маршрута».</p>${can ? `<button class="${on ? 'ghost' : 'send'}" data-a="rtgo" style="margin-top:0">${on ? ico('x', 18) : ico('plus', 20)} ${lbl}</button>` : '<p class="m">У точки ещё нет ID — добавить её можно только в свой маршрут на сегодня.</p>'}`, 'nav') }
const vatSub = x => { const vp = vmOf(x), nm = vatNorm(x); return vp ? ML[vp] + ' (выбрано)' : 'по последней заявке: ' + (nm ? ML[nmK(nm)] : 'заявок пока нет') };
const vatBody = x => { const vp = vmOf(x); return `<div class="seg sg3" style="margin:4px 0 8px">${[['vat', 'С НДС'], ['net', 'Без НДС'], ['', 'По последней заявке']].map(([k, t]) => `<button data-a="svat" data-v="${k}" class="${vp == k ? 'on' : ''}">${t}</button>`).join('')}</div>
  <p class="m" style="margin:0">Если режим заявки будет другим, приложение спросит при отправке. ${CFG.API_URL && srvV >= 31 ? 'Выбор общий для всех торговых.' : 'Выбор хранится только на этом телефоне.'}</p>` };
function ownBody(x) { // v31: ответственный за точку. Свободную берёт любой, свою отдаёт сам, чужую передаёт администратор
  const o = x.ow, mine = !!o && norm(o) == norm(me), adm = role == 'admin';
  let h = `<p class="m" style="margin:0 0 8px">${!o ? 'Свободная точка: в дни маршрута она у всех торговых, дни может менять любой.' : mine ? 'Точка закреплена за вами: она только в вашем маршруте, дни меняете вы (и администратор).' : 'Точка закреплена за «' + esc(o) + '»: она в его маршруте, дни меняет он или администратор. Разово добавить её себе можно в разделе «В маршрут».'}</p>`;
  if (!o) h += `<button class="send" style="margin-top:0" data-a="own" data-v="take">${ico('user', 20)} Беру точку</button>`;
  else if (mine || adm) h += `<button class="ghost" data-a="own" data-v="release">Освободить точку</button>`;
  if (adm) { const t = trs.filter(n => !o || norm(n) != norm(o)); if (t.length) h += `<p class="m" style="margin:12px 0 6px">Передать точку торговому:</p><div class="vg vg2">${t.map(n => `<button data-a="own" data-v="set" data-n="${esc(n)}">${esc(n)}</button>`).join('')}</div>` }
  return h }
/* v31. Место точки (GPS): только по кнопке или по предложению после визита «прямо сейчас». До 10 секунд уточнения, без отказа; хуже 100 м — вопрос.
   Хранится в таблице: широта, долгота, точность, кто и когда. «Нет» на предложение — запоминается на этом телефоне для этой точки */
let GEO_MS = 1e4, geoNo = new Set((Array.isArray(LS('geono')) ? LS('geono') : []).map(String)), geoBusy = false;
const geoDist = (p, q) => { const R = 6371e3, r = Math.PI / 180, dl = (q.la - p.la) * r, dn = (q.ln - p.ln) * r, h = Math.sin(dl / 2) ** 2 + Math.cos(p.la * r) * Math.cos(q.la * r) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)) };   // метры
const gq = x => !!x && x.la != null && x.ln != null && isFinite(x.la) && isFinite(x.ln);
const geoTxt = x => gq(x) ? (nz(x.ac) <= 100 ? 'точно' : 'приблизительно') + ' (±' + nz(x.ac) + ' м)' : 'не записано';
const geoUrl = x => 'https://www.google.com/maps/dir/?api=1&destination=' + nz(x.la) + ',' + nz(x.ln);   // официальный формат ссылок Google Maps: на телефоне открывает приложение карт
/* v37.6. «Как проехать»: по умолчанию 2ГИС, в «Профиле»/«Настройках» можно выбрать «Карты телефона» (прежняя ссылка Google Maps — телефон открывает свои карты).
   Android: intent на приложение 2ГИС, нет приложения — Chrome сам откроет browser_fallback_url (карты, как раньше). Другие телефоны: схема dgis://, не открылась за NAV_MS — карты.
   Компьютер: сразу карты (2ГИС там не открыть). Схема маршрута — документация 2ГИС: dgis://2gis.ru/routeSearch/rsType/car/to/<долгота>,<широта>. Не проверено на телефоне */
let NAV_MS = 1800, navT = 0;
const dgisPath = x => `2gis.ru/routeSearch/rsType/car/to/${nz(x.ln)},${nz(x.la)}`;
function navOpen(x) { const web = geoUrl(x), ua = navigator.userAgent || '';
  if (!gq(x)) return; clearTimeout(navT); navT = 0;
  if (/Android/i.test(ua)) { leaving = true; location.href = `intent://${dgisPath(x)}#Intent;scheme=dgis;package=ru.dublgis.dgismobile;S.browser_fallback_url=${encodeURIComponent(web)};end`; navT = setTimeout(() => { navT = 0; leaving = false }, NAV_MS); return }
  if (/iPhone|iPad|iPod/i.test(ua)) { location.href = 'dgis://' + dgisPath(x); navT = setTimeout(() => { navT = 0; if (!document.hidden) location.href = web }, NAV_MS); return }
  window.open(web, '_blank', 'noopener') }
const geoBody = x => `${gq(x) ? `<p class="m" style="margin:0 0 8px">Записал${x.gb ? ': ' + esc(x.gb) : 'и'}${x.ga ? ', ' + ft(x.ga) : ''}. ${nz(x.ac) > 100 ? 'Место приблизительное — уточните, когда будете на точке.' : ''}</p>` : `<p class="m" style="margin:0 0 8px">Нажмите, когда стоите у магазина: место поможет доехать по кнопке «Как проехать», а позже — строить маршрут.</p>`}
  <div class="m" id="geost" style="min-height:1.2em;margin-bottom:6px"></div><button class="ghost" style="margin-top:0" data-a="geo">${ico('pin', 18)} ${gq(x) ? 'Обновить место' : 'Записать место'}</button>${gq(x) && role == 'admin' && x.id ? `<button class="ghost" style="color:var(--danger);border-color:var(--danger)" data-a="geodel">${ico('trash', 18)} Удалить место</button>` : ''}`;   // v32: удалить место — только администратор
async function geoDel(x) { // v32: удалить записанное место. Только администратор (сервер проверяет сам); в журнал пишется, какое место было
  if (!x || !gq(x) || role != 'admin' || !x.id) return;
  if (!await ask('Удалить записанное место точки «' + x.n + '»?\nКнопка «Как проехать» пропадёт, пока место не запишут заново.', 'Удалить', 'Отмена', true)) return;
  Object.assign(x, { la: null, ln: null, ac: 0, gb: '', ga: 0 }); LS('base', base);
  if (CFG.API_URL) { shopq.push({ op: 'geodel', id: x.id, n: x.n, c: x.c || '', a: x.a || '' }); LS('shopq', shopq); sync() }
  toast('Место точки удалено'); if (view == 'shopc' && cSh === x) shopCard(skey(x)) }
function geoProg(t) { const e = document.getElementById('geost'); if (e) e.textContent = t }
function geoGet() { // лучшее из того, что телефон определит за 10 секунд (раньше — если точность 20 м и лучше)
  return new Promise((res, rej) => { const g = navigator.geolocation; if (!g) return rej({ code: -1 }); let best = null, w = null, t = null;
    const end = e => { if (w != null) g.clearWatch(w); clearTimeout(t); best ? res(best) : rej(e || { code: 3 }) };
    w = g.watchPosition(p => { const c = p.coords, ac = Math.round(c.accuracy); if (!best || ac < best.ac) best = { la: c.latitude, ln: c.longitude, ac }; geoProg('Определяю место… ±' + best.ac + ' м'); if (best.ac <= 20) end() },
      e => { if (e && e.code == 1) end(e) }, { enableHighAccuracy: true, maximumAge: 0, timeout: GEO_MS });
    t = setTimeout(() => end(), GEO_MS) }) }
async function geoSave(x, again) {
  if (geoBusy || !x) return; if (!again && gq(x) && !await ask('Заменить записанное место точки «' + x.n + '»?', 'Заменить')) return;
  geoBusy = true; geoProg('Определяю место…'); let g;
  try { g = await geoGet() } catch (e) { geoBusy = false; geoProg(''); return say(e && e.code == 1 ? 'Нет разрешения на местоположение. Разрешите его для этого сайта в настройках браузера и нажмите ещё раз.' : e && e.code == -1 ? 'Этот телефон или браузер не умеет определять место.' : 'Не удалось определить место. Выйдите на улицу и нажмите ещё раз.') }
  geoBusy = false; geoProg('');
  if (g.ac > 100 && !await ask('Место определилось приблизительно (±' + g.ac + ' м).\nСохранить так или попробовать ещё раз на улице?', 'Сохранить так', 'Попробовать ещё раз')) return geoSave(x, true);
  { const nb = base.filter(b => b !== x && gq(b)).map(b => [b, geoDist(b, g)]).filter(z => z[1] <= Math.max(30, g.ac)).sort((p, q) => p[1] - q[1])[0];   // v35: рядом уже записана другая точка — может, это дубль
    if (nb && !await ask('Рядом (' + Math.round(nb[1]) + ' м) уже записана точка «' + nb[0].n + '»' + (nb[0].a ? ' · ' + nb[0].a : '') + '.\nЭто не один и тот же магазин? Записать место для «' + x.n + '»?', 'Записать', 'Отмена')) return }
  Object.assign(x, g, { gb: me, ga: Date.now() }); LS('base', base);
  if (CFG.API_URL && srvV >= 31 && x.id) { shopq.push({ op: 'geo', id: x.id, n: x.n, c: x.c || '', a: x.a || '', la: g.la, ln: g.ln, ac: g.ac }); LS('shopq', shopq); sync() }
  toast('Место точки записано (±' + g.ac + ' м)'); if (view == 'shopc' && cSh === x) shopCard(skey(x)) }
function geoOffer(x) { // после визита «прямо сейчас»: один раз предложить записать место
  if (!x || gq(x) || geoNo.has(skey(x)) || !navigator.geolocation || !CFG.API_URL || srvV < 31) return;
  ask('Вы сейчас в «' + x.n + '»?\nЗапишите место точки — потом по кнопке «Как проехать» до неё сможете доехать и вы, и коллеги.', 'Записать место', 'Нет').then(y => { if (y) geoSave(x); else { geoNo.add(skey(x)); LS('geono', [...geoNo]) } }) }
async function loadLog(x) {
  const k = x.id || x.n, redraw = () => { if (cKey == k && view == 'shopc') drawFeed(x) };
  if (!CFG.API_URL) { cLog = false; cErr = 'общая база не подключена'; return }
  if (!navigator.onLine) { if (!Array.isArray(cLog)) { cLog = false; cErr = 'нет интернета'; redraw() } return }
  try { const r = await call({ q: 'timeline', sid: x.id || '', name: x.n, limit: 60 });
    if (cKey == k) { cLog = r.events || []; cTot = +r.total || cLog.length; cMine = +r.mine || 0; redraw() } }
  catch (e) { if (cKey == k && !Array.isArray(cLog)) { cLog = false; cErr = e.message || 'ошибка'; redraw() } }
}
const stPh = st => st == 'no' ? 'Причина (обязательно)' : st == 'ref' ? 'Другая причина (необязательно)' : 'Заметка';
const myLast = x => Math.max(cMine || 0, x.lw == me ? x.lv || 0 : 0);   // когда этот профиль последний раз отмечал визит в магазине
/* v34. Сохранения в карточке магазина — по одному правилу: сообщение «… · отправляется» (с «Отменить», где можно) и пометка у раздела: «ждёт отправки» → «сохранено ЧЧ:ММ» после ответа сервера */
const SEC_OP = { note: 'nb', info: 'ct', meta: 'plan', days: 'days', rday: 'rt', owner: 'own', vat: 'vat', status: 'st', geo: 'geo', geodel: 'geo' };   // операция очереди → раздел карточки
let svAt = {};   // когда сервер подтвердил сохранение раздела: { 'ID|раздел': время } (только в памяти)
const secKey = (x, sc) => (x.id || 'n:' + x.n) + '|' + sc;
const secMark = (x, sc) => !CFG.API_URL ? '' : shopq.some(q => SEC_OP[q.op] == sc && (x.id ? q.id == x.id : q.n == x.n)) ? ' · ждёт отправки' : svAt[secKey(x, sc)] ? ' · сохранено ' + hhmm(svAt[secKey(x, sc)]) : '';
function drawMarks(x) { if (!x) return; Object.values(SEC_OP).forEach(sc => { const e = document.getElementById('sv-' + sc); if (e) e.textContent = secMark(x, sc) }) }   // после ответа сервера — без перерисовки карточки (не сбивает ввод)
const cSaved = (t, undo) => toast(t + (CFG.API_URL ? ' · отправляется' : ' на этом устройстве'), undo);
// v40: f — что именно изменили (ty, pl, fq): Code.gs 40 пишет только это. Раньше вместе с планом уходила старая копия вопроса и типа и затирала то, что записали с другого телефона
function saveMeta(x, f) { LS('base', base); if (CFG.API_URL) { shopq.push({ op: 'meta', id: x.id || '', n: x.n, c: x.c, a: x.a, ty: x.ty || '', pl: x.pl || 0, fq: x.fq || '', ...(f ? { f } : {}) }); LS('shopq', shopq); sync() } }
function setShopStatus(x, st, nt, at0) { // статус магазина: локально сразу, на сервер через очередь; прежние отметки остаются в журнале. at0 — «действует с» (необязательно)
  const reg = Date.now(), at = at0 || reg, rid = 'r' + reg.toString(36) + Math.random().toString(36).slice(2, 6);
  if (at >= (x.sa || 0)) { x.st = st; x.nt = nt; x.sb = me; x.sa = at } LS('base', base); shopWarn();   // отметка «задним числом» не затирает более новый статус (так же решает сервер)
  if (CFG.API_URL) { shopq.push({ op: 'status', id: x.id || '', n: x.n, c: x.c, a: x.a, st, nt, by: me, at, rid }); LS('shopq', shopq); sync() } }
// --- лента магазина: события с сервера + то, что ещё ждёт отправки (поверх, с пометкой) ---
const tsOf = (d, t) => { if (!d) return 0; const [y, m, dd] = d.split('-').map(Number), [h, mi] = (t || '00:00').split(':').map(Number); return new Date(y, m - 1, dd, h || 0, mi || 0).getTime() };
const hhmm = ms => { const d = new Date(ms), z = k => String(k).padStart(2, '0'); return z(d.getHours()) + ':' + z(d.getMinutes()) };
const tsErr = ts => !ts ? 'Укажите дату и время' : ts > Date.now() + 10 * 6e4 ? 'Время визита не может быть в будущем' : ts < Date.now() - 400 * 864e5 ? 'Дата визита слишком старая (больше года назад)' : '';
const FAILR = { future: 'время в будущем', too_old: 'слишком старая дата', invalid: 'данные не прошли проверку на сервере', not_owner: 'это чужая запись', no_owner: 'у записи нет торгового', trader_mismatch: 'запись сделана под другим профилем', cancelled: 'визит уже отменён — сначала восстановите его', act: 'неизвестная операция', ambiguous: 'не удалось однозначно определить магазин' , taken: 'точку уже взял другой торговый', not_found: 'магазин ещё не дошёл до сервера или удалён', unknown_trader: 'такого торгового нет', forbidden: 'нужны права администратора'};
const visitFail = (v, r) => (v.act ? 'Изменение визита' : v.cancel ? 'Отмена визита' : 'Визит «' + (v.val || '') + '»') + ' в «' + (v.shop || '') + '» не принято сервером: ' + (FAILR[r] || r || '—') + '.';
function visIn(ev, q, own, pend) { // отметка, правка или отмена визита из очереди — в список событий точки. true — добавлено новое событие
  if (q.cancel) return; if (!q.act) { if (!own || ev.some(e => e.id == q.id)) return; ev.push({ k: 'visit', id: q.id, ts: q.ts, reg: q.ts, who: q.trader, val: q.val, nt: q.note || '', state: '', hist: [], ...(pend ? { pend: 1 } : {}) }); return true }
  const e = ev.find(y => y.id == q.id); if (!e) return; if (pend) e.pend = 1;
  if (q.act == 'cancel') e.state = 'cancelled'; else if (q.act == 'restore') e.state = ''; else { if (q.ts != null) e.ts = q.ts; if (q.val != null) e.val = q.val; if (q.nt != null) e.nt = q.nt } }
function feed(x) { // null — лента ещё не загружена
  if (!Array.isArray(cLog)) return null;
  const sid = x.id || '', mineQ = q => (q.sid || '') == sid || (!q.sid && q.shop == x.n), ev = cLog.map(e => ({ ...e }));
  visq.forEach(q => visIn(ev, q, mineQ(q), 1));
  shopq.forEach(q => { if (q.op == 'status' && mineQ(q) && !ev.some(e => e.id == q.rid)) ev.push({ k: 'status', id: q.rid, ts: q.at, reg: q.at, who: q.by, val: q.st, nt: q.nt || '', state: '', pend: 1 }) });
  outbox.forEach(o => { const h = o.h || {}; if (!o.ed && ((h.sid && h.sid == sid) || (!h.sid && norm(h.s) == norm(x.n))) && !ev.some(e => e.oid == o.id)) ev.push({ k: 'order_create', id: 'oc:' + o.id, oid: o.id, ts: o.ts, reg: o.ts, who: o.trader, val: o.sum, nt: 'на ' + h.d, state: '', pend: 1, cur: null }) });
  return ev.sort((a, b) => b.ts - a.ts || (b.reg || 0) - (a.reg || 0));
}
function recalcLocal(x) { // локальная сводка визитов из ленты (сервер потом пересчитает и подтвердит сам)
  const ev = feed(x); if (!ev) return; const v = ev.filter(e => e.k == 'visit' && !e.state), a = v.slice().sort((p, q) => q.ts - p.ts)[0], full = cTot <= cLog.length;
  if (a) { x.lv = a.ts; x.lb = a.val; x.lw = a.who } else if (full) { x.lv = 0; x.lb = ''; x.lw = '' }
  const mine = v.filter(e => e.who == me).map(e => e.ts); if (mine.length || full) cMine = Math.max(0, ...mine); LS('base', base) }
const sumTiles = x => { const vp = vmOf(x), nm = vatNorm(x), m = vp || (nm && nmK(nm)), t = (l, v, s) => `<div class="stl"><span>${l}</span><b>${v}</b>${s ? `<small>${s}</small>` : ''}</div>`;   // v33: три плитки сводки
  const a2 = ms => ago(ms).replace(' назад', '');   // в плитке коротко: «3 дн.»
  return t('Заявка', x.lo ? a2(x.lo) : 'не было', '') + t('Визит', x.lv ? a2(x.lv) : 'не было', x.lb ? esc(x.lb) + (x.lw && norm(x.lw) != norm(me) ? ', ' + esc(x.lw) : '') : '') + t('Цены', m ? ML[m] : '—', vp ? 'выбрано' : m ? 'по заявке' : '') };
const pendChip = () => `<span class="pnd${syncErr ? ' er' : ''}">${syncErr ? 'Не отправлено' : 'Ожидает отправки'}</span>`;
const EF = [['all', 'Все'], ['order', 'Заказы'], ['visit', 'Визиты'], ['status', 'Статусы']], efOf = k => /^order_/.test(k) ? 'order' : k;
function evHtml(e, x) {
  const my = e.who == me, tm = `${ft(e.ts)} · ${esc(e.who || '—')}${e.reg && Math.abs(e.reg - e.ts) > 10 * 6e4 ? ' · внесено ' + ft(e.reg) : ''}`, ch = e.pend ? ' ' + pendChip() : '', cx = e.state == 'cancelled';
  const dd = t => String(t || '').replace(/(\d{4})-(\d{2})-(\d{2})/, (m, y, mo, d) => +d + '.' + +mo);
  if (e.k == 'visit') {
    if (evEd == e.id) return `<div class="ev"><div class="vdt"><input type="date" id="evd" max="${today()}" value="${isoDay(e.ts)}"><input type="time" id="evt" value="${hhmm(e.ts)}"></div><select id="evr" style="margin-top:8px">${[...new Set([...VO, e.val])].map(t => `<option ${t == e.val ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select><input id="evn" maxlength="500" placeholder="Комментарий" value="${esc(e.nt || '')}" style="margin-top:8px"><div class="pr2"><button data-a="evsave" data-v="${esc(e.id)}">Сохранить</button><button class="ghost2" data-a="evx">Отмена</button></div></div>`
    const ed = (e.hist || []).filter(h => h.k == 'edit').length;
    return `<div class="ev${cx ? ' cx' : ''}"><div class="m">${tm}${ch}</div><div class="t">Визит: ${esc(e.val)}${e.nt ? ' — ' + esc(e.nt) : ''}</div>${cx ? '<div class="m">Отменён' + (e.by ? ' · ' + esc(e.by) + (e.at ? ', ' + ft(e.at) : '') : '') + '</div>' : ed ? '<div class="m">Исправлялся: ' + ed + ' р.</div>' : ''}${my ? `<div class="evb">${cx ? `<button data-a="evres" data-v="${esc(e.id)}">Восстановить</button>` : `<button data-a="eved" data-v="${esc(e.id)}">Изменить</button><button data-a="evcan" data-v="${esc(e.id)}">Отменить</button>`}</div>` : ''}</div>` }
  if (e.k == 'status') return `<div class="ev"><div class="m">${tm}${ch}</div><div class="t">${e.val ? 'Статус: ' + esc((ST[e.val] || [e.val])[0]) : 'Статус снят (не были)'}${e.nt ? ' — ' + esc(e.nt) : ''}</div></div>`;
  const cur = e.cur, nowS = cur ? (cur.del ? 'сейчас удалена' : '') : '', lab = ({ order_create: 'Заказ создан', order_edit: 'Заказ изменён', order_cancel: 'Заказ удалён', order_restore: 'Заказ восстановлен' }[e.k] || esc(e.k)) + (e.by && e.by != e.who && /cancel|restore/.test(e.k) ? ' (' + esc(e.by) + ')' : ''), can = !!histById(e.oid);
  const pv = e.prev ? ` · было ${tg(e.prev.sum)}, поставка ${esc(dd(e.prev.d))}` : '', mv = e.mv == 'out' ? '<div class="m">Перенесён в другой магазин</div>' : e.mv == 'in' ? '<div class="m">Перенесён из другого магазина</div>' : '';
  return `<div class="ev"><div class="m">${tm}${ch}${e.legacy ? ' · по данным заявки' : ''}</div><div class="t">${lab}${nz(e.val) ? ' · ' + tg(e.val) : ''}${e.nt ? ' · ' + esc(dd(e.nt)) : ''}${pv}</div>${mv}${nowS ? '<div class="m">' + nowS + '</div>' : ''}${can ? `<div class="evb"><button data-a="hd" data-v="${esc(e.oid)}">Открыть заявку</button></div>` : ''}</div>`;
}
function feedHtml(x) {
  const ev = feed(x);
  if (ev === null) return cLog === false ? `<div class="m" style="margin-top:6px">Лента не загрузилась: ${esc(cErr)}.${/не смог связаться/.test(cErr) ? ' Если заявки и магазины при этом работают, значит, скрипт упал именно на этом запросе. Обновите Code.gs до версии ' + NEED + '; точную причину видно в Apps Script → «Выполнения».' : /action|старая версия|не данные/.test(cErr) ? ' Скорее всего, Code.gs не обновлён до версии ' + NEED + ': в Apps Script нужно «Развернуть → Управление развёртываниями → ✏️ → Новая версия».' : ''}</div><button class="ghost" data-a="slog">Повторить</button>` : '<div class="m" style="margin-top:6px">Загружаю…</div>';
  const L = ev.filter(e => evF == 'all' || efOf(e.k) == evF), pend = ev.some(e => e.pend);
  return `<div class="seg ef">${EF.map(([k, t]) => `<button data-a="evf" data-v="${k}" class="${evF == k ? 'on' : ''}">${t}</button>`).join('')}</div>${pend && syncErr ? '<button class="ghost" style="margin:8px 0 0" data-a="sretry">Повторить отправку</button>' : ''}`
    + (L.map(e => evHtml(e, x)).join('') || '<div class="m" style="margin-top:8px">Событий пока нет</div>') + (cTot > cLog.length && evF == 'all' ? `<div class="m" style="margin-top:8px">Показаны последние ${cLog.length} из ${cTot}</div>` : '');
}
function drawFeed(x) { const f = document.getElementById('feed'); if (!f || cSh !== x) return; recalcLocal(x); f.innerHTML = feedHtml(x); const fs = document.getElementById('fsub'); if (fs) fs.textContent = feedSub(x); const m = document.getElementById('sml'); if (m) m.innerHTML = sumTiles(x); const y = document.getElementById('myl'); if (y) y.textContent = myLast(x) ? 'Ваш последний визит сюда: ' + ft(myLast(x)) : 'Вы здесь ещё не отмечались' }
function visOp(x, act, e, extra) { // правка / отмена / восстановление визита по ID события. Возвращает функцию «обратно» для кнопки «Отменить»
  const q = visq.find(y => !y.act && !y.cancel && y.id == e.id && !y.tried); let back;
  if (q && act == 'cancel') { visq = visq.filter(y => y !== q); back = () => { visq.push(q) } }                      // на сервер ещё не уходил — просто убираем
  else if (q && act == 'edit') { const o = { ts: q.ts, val: q.val, note: q.note }; q.ts = extra.ts; q.val = extra.val; q.note = extra.nt; back = () => { Object.assign(q, o) } }
  else { const op = { act, id: e.id, opId: 'o' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), by: me, at: Date.now(), shop: x.n, sid: x.id || '', ...extra }; visq.push(op);
    back = () => { const o2 = { restore: 'cancel', cancel: 'restore', edit: 'edit' }[act]; visOp(x, o2, e, act == 'edit' ? { ts: e.ts, val: e.val, nt: e.nt || '' } : {}) } }
  LS('visq', visq); if (CFG.API_URL) sync(); return back;
}
const afterVis = x => { recalcLocal(x); drawFeed(x); const m = document.getElementById('sml'); if (m) m.innerHTML = sumTiles(x) };
const nwBtn = q => { const n = String(q || '').trim().replace(/\s+/g, ' ').slice(0, 120); return n.length < 2 ? '' : `<button class="ghost nwq" data-a="shnq" data-q="${esc(n)}">${ico('plus', 18)} Создать «${esc(n)}»</button>` };   // v36.5: предложение создать точку из того, что вписали в поиск
const rgField = (id, v, c) => `<input id="${id}" maxlength="100" list="rgl" autocomplete="off" placeholder="Например: Центр" value="${esc(v || '')}"><datalist id="rgl">${rgList(c).map(r => `<option value="${esc(r)}"></option>`).join('')}</datalist>`;   // v37.7: «Район» рядом с адресом (колонка K «Район», подсказки — введённые районы города)
function shopNew(nm) {
  openSheet('shopn', 'Новый магазин');
  $('#sb').innerHTML = `<p class="m" style="margin:0 2px 12px">Точка сразу появится у всех торговых. Дни маршрута, контакт и место можно задать потом в её карточке.</p>
  <div class="sum frm"><label><b>Название</b><input id="nn" maxlength="120" placeholder="Например: Магнум №3" value="${esc(nm || '')}"></label><label><b>Город</b><select id="nc">${S.cities.map(c => `<option ${c == (shCity || H.c) ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
  <label><b>Адрес</b><input id="na" maxlength="300" list="stl" autocomplete="off" placeholder="Улица, дом"></label><label><b>Район <span class="m">— необязательно</span></b>${rgField("nrg", "", shCity || H.c)}</label><label><b>Тип точки</b><select id="nty">${tyOpts('')}</select></label><label><b>Юрлицо <span class="m">— необязательно</span></b><input id="nul" maxlength="120" placeholder="ИП или ТОО, как в документах"></label></div>
  <button class="send" data-a="shns">${ico('plus', 22)} Создать точку</button>`;
}

/* v37. Режим выбора точек в маршрутном листе: долгое нажатие на точку → галочки → «Убрать с сегодня (N)». Выход: «Отмена», «назад» телефона, закрытие страницы */
let rAll = [];
function selExit(redraw = true) { if (!selMode && !selSet.size) return; selMode = false; selSet = new Set(); if (redraw && (view == 'shops' || view == 'rplan')) drawShops() }
function selStart(k) { if (view == 'pick') return pkStart(k); if (selMode || rtDay >= 0 || !k || (view != 'shops' && view != 'rplan') || !shopById(k)) return; selMode = true; selSet = new Set([k]); try { navigator.vibrate && navigator.vibrate(15) } catch (_) {} drawShops() }
function selRemove() { const xs = [...selSet].map(shopById).filter(Boolean); if (!xs.length) return selExit(); xs.forEach(x => setToday(x, false)); selExit(false); drawShops();
  toast('Изменено: убрано из листа на сегодня — ' + xs.length + ' ' + pl3(xs.length, 'точка', 'точки', 'точек'), () => { xs.forEach(x => setToday(x, true)); if (view == 'shops') drawShops() }) }
{ let lp = 0, sx = 0, sy = 0; const stop = () => { if (lp) { clearTimeout(lp); lp = 0 } };
  document.addEventListener('pointerdown', e => { stop(); const r = !selMode && !pkMode && e.target && e.target.closest && e.target.closest('.rrow[data-a="rgo"], .shrow[data-a="pkrow"]'); if (!r || e.button > 0) return; sx = e.clientX; sy = e.clientY; const k = r.dataset.v;
    lp = setTimeout(() => { lp = 0; selSup = Infinity; selStart(k) }, 500) }, true);
  document.addEventListener('pointermove', e => { if (lp && Math.hypot(e.clientX - sx, e.clientY - sy) > 10) stop() }, true);
  ['pointerup', 'pointercancel'].forEach(n => document.addEventListener(n, () => { stop(); if (selSup === Infinity) selSup = Date.now() + 400 }, true));   // клик, который идёт следом за долгим нажатием, гасим
  document.addEventListener('scroll', stop, true);
  document.addEventListener('contextmenu', e => { if (e.target.closest && e.target.closest('.rrow, .shrow[data-a="pkrow"]')) e.preventDefault() }) }

/* ============ 8. СОБЫТИЯ ============ */
document.addEventListener('click', async e => {   // async: вопросы (ask) ждут ответа в своём окне
  const b = e.target.closest('[data-a]'); if (!b) return;
  const a = b.dataset.a, id = b.dataset.id, p = id && find(id), v = b.dataset.v;
  if (a == 'winre') { leaving = true; return location.reload() } if (!winOk()) return;   // v39.2: приложение открыли в другом окне — здесь ничего не делаем
  if (selSup && (a == 'rgo' || a == 'rsel' || a == 'pkrow')) { const w = selSup > Date.now(); selSup = 0; if (w) return }   // v37: отпускание после долгого нажатия — не нажатие
  if (a == 'rsel') { if (selSet.has(v)) selSet.delete(v); else selSet.add(v); if (!selSet.size) selMode = false; return drawShops() }
  if (a == 'navgo') { if (UI.nav == 'maps') return; const x = shopById(v); if (!x || !gq(x)) return; e.preventDefault(); return navOpen(x) }   // v37.6: 2ГИС; «Карты телефона» — обычная ссылка
  if (a == 'pkrow') { const x = shopById(v); if (!x || !pk) return; if (pkMode) { if (pkSel.has(v)) pkSel.delete(v); else pkSel.add(v); if (!pkSel.size) pkMode = false; return drawShops() } pkAdd([x]); return drawShops() }   // v37.4
  if (a == 'pkall') { pkSel = pkVis.length && pkVis.every(k => pkSel.has(k)) ? new Set() : new Set([...pkSel, ...pkVis]); if (!pkSel.size) pkMode = false; return drawShops() }
  if (a == 'pkgo') { const xs = [...pkSel].map(shopById).filter(Boolean); pkMode = false; pkSel = new Set(); pkAdd(xs); return drawShops() }
  if (a == 'pkx') return pkExit();
  if (a == 'rselx') return selExit();
  if (a == 'rselrm') return selRemove();
  if (a == 'rselall') { selSet = selSet.size >= rAll.length ? new Set() : new Set(rAll); if (!selSet.size) selMode = false; return drawShops() }   // v37.3: «Выбрать все» / «Снять все»
  if (a == 'dlg') { if (dlgDone) dlgDone(+v); return }
  if (/^(nroute|nmain|nmore|hopen)$/.test(a) && view == 'auth' && needLogin()) return;   // без входа разделы не открываются
  if (a == 'nroute') return goHome(); if (a == 'nmain') { closeSheet(); drawList(); return } if (a == 'nmore') return moreView();
  if (a == 'back') { const f = BACK[view]; if (f) f(); else { closeSheet(); drawList() } return }
  if (a == 'rplan') { rtDay = -1; rtAdd = false; rvK = ''; return planView() }
  if (a == 'shrt') { const on = v == '1'; if (on == cfgShare) return; const r = await admDo({ op: 'cfg', share: on }); if (r) { cfgShare = on; LS('cfgsh', on); toast(on ? 'Маршруты других торговых видны торговым' : 'Маршруты других торговых — только администраторам') } if (view == 'set') setView(); return }   // v35: сразу на сервер (нужна связь)
  if (a == 'shst') { shSt = v == shSt ? '' : v || ''; return drawShops() }   // v35: статус — кнопкой; v36: «Любого» нет — повторное нажатие снимает выбор
  if (a == 'rgall') { rgD = today(); rgTr = ''; return rgView(true) }   // v37.7: «Другой день» открывается на сегодня (в 37.4 — на завтра)
  if (a == 'rgprev' || a == 'rgnext') { const n = addD(rgD, a == 'rgnext' ? 1 : -1); if (n < addD(today(), -PDMAX) || n > addD(today(), PDMAX)) return; rgD = n; return rgView(true) }   // v37.4: от сегодня − 14 до сегодня + 14
  if (a == 'pdt') { shMode = 'route'; return shopsView() }   // v37.4: переключатель «Сегодня»
  if (a == 'pdtr') { rgTr = v || ''; return rgView(true) }   // v37.4: чей маршрут
  if (a == 'rgretry') { delete rgC[rgD]; return rgView() }
  if (a == 'rgopen') return pickView(b.dataset.t || me, rgD, 'day')   // v37.4: общий экран выбора магазинов
  if (a == 'rgrm' || a == 'rgadd') { const x = byId(v), tr = b.dataset.t || '', d = rgD; if (!x || !tr || d < today() || (role != 'admin' && (!me || norm(tr) != norm(me)))) return; const on = a == 'rgadd'; rdSet(x, tr, d, on); rgView();   // v35: администратор ставит маршрут торговому
    return cSaved((on ? 'Добавлена' : 'Убрана') + ': «' + x.n + '» · ' + tr + ', ' + fd(d), () => { rdSet(x, tr, d, !on); if (view == 'rall') rgView() }) }
  if (a == 'cvis') { cVO = !cVO; return shopCard(skey(cSh)) }
  if (a == 'cat') { cat = v; drawChips(); drawList() }
  else if (a == 'fav') { fav = isFav(p) ? fav.filter(k => k != id) : [...fav, id]; LS('fav', fav); drawChips(); if (cat == FAV) drawList(); else b.classList.toggle('on', isFav(p)) }
  else if (a == 'm') setQ(p, nxQ(p, -1)); else if (a == 'p') setQ(p, nxQ(p, 1));
  else if (a == 'pdall') { pdAll = true; $('#pdl').innerHTML = prodList() }   // v39.2: раньше после 80-го товара — только поиск
  else if (a == 'pcok') { pcm = ''; LS('pcm', pcm); cartView() }
  else if (a == 'lrm') { const z = snap(); lost().forEach(k => delete cart[k]); save(); bar(); cartView(); toast('Изменено: убраны товары, которых нет в прайсе', () => unsnap(z)) }   // v38.4
  else if (a == 'rm') { const prev = cart[id]; delete cart[id]; save(); bar(); cartView(); drawList(); toast('Изменено: «' + (p ? p.n : 'товар') + '» убран', () => { cart[id] = prev; save(); bar(); drawList(); if (view == 'cart') cartView() }) }
  else if (a == 'splr') { prodP = load(); splash() }   // загрузочный экран: «Повторить» при первом запуске без интернета
  else if (a == 'undo') { const f = toastFn; toastFn = null; toastM = ''; $('#toast').className = ''; if (f) f() }
  else if (a == 'mode') setMode(v == 'vat' && S.mode == 'vat' ? cm() : v); else if (a == 'rt') setMode(v == '1' ? 'vatr' : 'vat'); else if (a == 'cart') cartView(); else if (a == 'hist') histView(); else if (a == 'set') setView();
  else if (a == 'x') { if (e.target == b || b.classList.contains('grab')) { closeSheet(); drawList() } }
  else if (a == 'zoom') { const im = $('#lb img'); if (im) { im.dataset.f = ''; im.dataset.o = b.dataset.o || ''; im.onerror = () => imgFb(im); im.src = b.dataset.src } $('#lb').classList.add('on') }
  else if (a == 'lbx') $('#lb').classList.remove('on');
  else if (a == 'reset') { delete cart[id].p; save(); bar(); cartView() }
  else if (a == 'disc') { disc = +v; save(); bar(); cartView() }
  else if (a == 'new') { const z = snap(); cart = {}; disc = 0; endOrd(); save(); fill(); closeSheet(); drawList(); toast('Изменено: заявка очищена', () => unsnap(z)) }
  else if (a == 'send' || a == 'esave') {                  // правка заявки сохраняется сразу, в WhatsApp не отправляется
    if (CFG.API_URL && (!me || !tok)) { authView('login'); return say('Сначала войдите в свой профиль: заявка записывается от вашего имени.') }
    if (a == 'esave' && !eo) return;
    if (a == 'send' && dayRoll()) return say('Наступил новый день: поставка теперь ' + fdw(H.d) + '.\nПроверьте дату и отправьте ещё раз.');   // v39.2
    if (!H.s || !lines().length) return say('Укажите магазин и добавьте товары');
    if (!H.d) { H.dm = 0; fixDate(); fill() }
    { const ot = H.t > 0 && H.t <= Date.now() ? H.t : eo ? nz((histById(eo) || {}).ts) || Date.now() : Date.now(), od = locIso(ot);   // v34: поставка — не раньше дня заявки; в прошлом — только с подтверждением
      if (!eo && !(H.t > 0) && H.d < od) { const y = await ask('Дата поставки ' + fd(H.d) + ' уже прошла, а время заявки — «сейчас».\nЕсли заявку приняли раньше — укажите «Время заявки», и эту дату поставки можно оставить.', 'Указать время заявки', 'Поставить ближайшую пятницу');
        if (y) tOpen = true; else { H.dm = 0; fixDate(); save(); fill() } return cartView() }
      if (H.d < od) return say('Дата поставки (' + fd(H.d) + ') раньше дня заявки (' + fd(od) + '). Исправьте дату поставки или «Время заявки».') }
    if (disc > DASK && !await ask('Скидка ' + disc + '% — больше обычной. Всё верно?', 'Да, ' + disc + '%')) return;   // v36.3: защита от опечатки (50 вместо 5)
    const sh = curShop(); if (sh && sh.st == 'no' && !await ask('⚠ Магазин помечен «Не заходить»' + (sh.nt ? ': ' + sh.nt : '') + '.\nВсё равно отправить заявку?', 'Отправить')) return;
    { const nm = vatNorm(sh, eo), vd = nmMis(nm), vs = !!msw && msw != cm();   // v30: режим цен не совпадает с нормой точки или его переключали во время заявки — один вопрос
      if (vd || vs) { const o = vd ? (nm.set ? nm.m : nmK(nm)) : msw, r = await askVat(vatMsg(sh, nm, vd, vs), (a == 'esave' ? 'Сохранить ' : 'Отправить ') + ML[cm()], 'Переключить на ' + ML[o]);   // o — режим, на который предлагаем переключиться: норма точки или тот, что был до переключения
        if (r == 'switch') { await setMode(o, 1); cartView(); const sv = document.getElementById('sheet'); if (sv) sv.scrollTop = 0; return }   // после переключения — наверх, к режиму цен и новым ценам
        if (r != 'send') return } }
    { const ls = lost(); if (ls.length && !await ask('Нет в прайсе: ' + lostT(ls) + '\nВ заявку ' + (ls.length > 1 ? 'эти товары не войдут' : 'этот товар не войдёт') + '.', (a == 'esave' ? 'Сохранить' : 'Отправить') + ' без ' + (ls.length > 1 ? 'них' : 'него'), 'Вернуться к заявке')) return cartView() }   // v38.4: раньше такие позиции пропадали молча
    let old = eo && histById(eo);
    if (eo && (!old || old.del || !canEdit(old))) { eo = ''; save(); say('Срок правки истёк (' + CFG.EDIT_HOURS + ' ч) или заявка удалена — это будет новая заявка. Нажмите «Отправить» ещё раз.'); return cartView() }
    const dup = !eo && allHist().find(x => !x.del && isMine(x) && norm(x.h.s || '') == norm(H.s) && x.sum == final() && Date.now() - (x.ts || 0) < 10 * 6e4);   // защита от двойной отправки
    if (dup && !await ask('Похожая заявка («' + H.s + '», ' + tg(final()) + ') уже создана ' + Math.max(1, Math.round((Date.now() - dup.ts) / 6e4)) + ' мин назад.\nОтправить ещё раз?', 'Отправить ещё раз')) return;
    const rc = rcPick(), num2 = waNum(rc.p || S.op); if (!num2 && !eo) return say('Не указан номер получателя: заполните лист «Получатели» или номер в настройках');
    const tx = text();
    const o = { id: eo || Date.now().toString(36) + Math.random().toString(36).slice(2, 6), ts: H.t > 0 && H.t <= Date.now() ? H.t : eo ? old.ts : Date.now(), trader: eo ? old.trader || me : me, h: { d: H.d, c: H.c, s: H.s, a: H.a, sid: H.sid || '' }, cart: Object.fromEntries(lines().map(p => [pid(p), { ...cart[pid(p)] }])), disc, sum: final(), m: S.mode, ...(rtOn() ? { rt: 1 } : {}), rc: eo && old.rc && old.rc.p ? old.rc : { n: rc.n, p: num2 }, text: tx, items: lines().map(p => ({ n: p.n, g: p.g, u: p.u, q: qty(p), p: price(p), o: p.pr, ...(noRt(p) ? { nr: 1 } : {}) })) };   // v38: rt — заявка с ретро-ценами; nr — у позиции ретро-цены нет, взята обычная
    if (eo) { o.ed = Date.now(); if (old.rg) o.rg = old.rg; if (eob != null) o.bed = eob } else o.rg = Date.now();
    { const as = asSel(old); if (as && norm(as) != norm(eo ? old.trader || '' : me)) o.as = as }   // v36: администратор — «от имени» торгового (сервер проверяет права и имя)   // rg — когда заявка записана: от него считается срок правки (сервер это поле не принимает и считает сам)
    if (eo) { commitOrder(o); return toast('Изменение сохранено') }
    LS('pending', o); waOpen(num2, o.text); }
  else if (a == 'eoc' || (a == 'clr' && eo)) { const z = snap(); cart = {}; disc = 0; clrShop(); endOrd(); save(); fill(); closeSheet(); drawList(); bar(); toast('Правка отменена, заявка осталась как была', () => unsnap(z)) }
  else if (a == 'hedit') { const x = histById(v); if (!x || !canEdit(x)) return say('Изменить можно свою заявку в течение ' + CFG.EDIT_HOURS + ' ч после создания. Более старые и чужие заявки правит администратор.');
    if (lines().length) { if (!await stashAsk('правку')) return; if (!eo) stash() }
    adoptMode(x.m, x.rt);
    cart = JSON.parse(JSON.stringify(x.cart || {})); disc = x.disc || 0; H = { ...x.h, dm: 1, r: x.rc && x.rc.n || '', t: nz(x.ts), as: trOf(x) || '' }; setUndo(null); eo = x.id; eit = { id: x.id, m: x.m, rt: x.rt ? 1 : 0, items: Array.isArray(x.items) ? x.items : [] }; LS('eit', eit); msw = ''; { const pe = outbox.find(y => y.id == x.id); eob = pe ? (typeof pe.bed == 'number' ? pe.bed : null) : nz(x.ed) } save(); fill(); closeSheet(); drawList(); cartView();
    if (x.m == S.mode && eit.rt == (rtOn() ? 1 : 0)) priceMoved({ sum: Math.round(eit.items.reduce((q, i) => q + nz(i.p) * nz(i.q), 0)), m: Object.fromEntries(eit.items.map(i => [pid({ n: i.n, g: i.g || '', u: i.u || '' }), nz(i.p)])) }, 'С момента заявки прайс изменился') }   // v34: eob — версия, с которой начата правка (у неотправленной правки — её исходная); сервер откажет, если заявку тем временем изменили
  else if (a == 'clr') { const z = snap(); cart = {}; disc = 0; endOrd(); save(); fill(); bar(); drawList(); toast('Изменено: корзина очищена', () => unsnap(z)) }
  else if (a == 'hd') histDetail(v);
  else if (a == 'htab') { histTab = v; LS('htab', v); histView() }
  else if (a == 'hdel') { const x = histById(v); if (x && canDel(x) && await ask('Удалить заявку «' + (x.h.s || '—') + '» на ' + tg(x.sum) + (isMine(x) ? '' : ' (торговый ' + x.trader + ')') + '?\nЕё можно будет вернуть в течение ' + CFG.UNDO_HOURS + ' ч.', 'Удалить', '', true)) { delOrder(v, Date.now()); histView(); visitAfterDel(x) } }
  else if (a == 'hres') { delOrder(v, 0); histView() }
  else if (a == 'hcopy') { const x = histById(v); if (x) say(await copyT(x.text || '') ? 'Текст скопирован' : 'Не удалось скопировать: телефон не дал доступ к буферу обмена.') }
  else if (a == 'hopen') { histDay = 0; histView() }
  else if (a == 'dprev') { histDay = pShift(hP, histDay || Date.now(), -1); histView() }
  else if (a == 'dnext') { histDay = Math.min(pShift(hP, histDay || Date.now(), 1), pRange(hP, Date.now())[0]); histView() }
  else if (a == 'dtoday') { histDay = 0; histView() }
  else if (a == 'hp') { if (HP.some(x => x[0] == v)) { const cur = !histDay || histDay == pRange(hP, Date.now())[0]; hP = v; LS('hp', v); histDay = cur ? 0 : pRange(v, histDay)[0]; histView() } }   // был текущий период — остаёмся в текущем (неделя → сегодня), иначе — период с той же даты   // v35: период истории
  else if (a == 'hpm') { hP = 'm'; LS('hp', 'm'); histDay = +v; histView() }   // год → месяц
  else if (a == 'dretry') { dayErr = 0; histView() }
  else if (a == 'inst') { if (instEv) { instEv.prompt(); instEv.userChoice.finally(() => { instEv = null; hideInst() }) } else say('Android (Chrome): меню ⋮ → «Установить приложение» или «Добавить на главный экран».\niPhone (Safari): «Поделиться» → «На экран Домой».') }
  else if (a == 'instx') { LS('instx', 1); hideInst() }
  else if (a == 'hxp') xpOpen();   // 37.11: выгрузка в Excel (вместо CSV из «Настроек»)
  else if (a == 'hxq') { const now = Date.now(), r = v == 'pm' ? pRange('m', pShift('m', pRange('m', now)[0], -1)) : pRange(v, now); xpSet(r[0], r[1]) }
  else if (a == 'hxw') { if (!XP.busy) { XP.mine = v == '1'; if (XP.mine) XP.tr = ''; XP.err = ''; XP.done = null; hxView() } }
  else if (a == 'hxgo') xpGo();
  else if (a == 'hxdl') xpDl();
  else if (a == 'hxcp') xpCopy();
  else if (a == 'hxsh') xpShare();
  else if (a == 'sedit') { cKey = ''; shopCard(ddL[+v].id || 'n:' + ddL[+v].n); $('#sl').hidden = true }
  else if (a == 'shops') shopsView(); else if (a == 'shm') { shMode = v; shopsView() }
  else if (a == 'scard') { cKey = ''; shopCard(v) } else if (a == 'sedit2') shopEditView(cSh)
  else if (a == 'dgtg') { LS('diag', true); diagLoad(() => window.DIAG && DIAG.open()) }   // v36.5: временная диагностика (diag.js)
  else if (a == 'shn') shopNew()
  else if (a == 'shnq') shopNew(b.dataset.q || '')
  else if (a == 'rday') { if (+v == -2) { rtDay = 7; rtAdd = false; return drawShops() } rtDay = +v; rvK = ''; rtAdd = false; if (rtDay >= 0) planView(); else shopsView() }
  else if (a == 'radd') { if (rtDay < 0) pickView(me, today(), 'today'); else { rtAdd = !rtAdd; drawShops() } }   // v37.4: на сегодня — общий экран выбора
  else if (a == 'rvis') { rvK = rvK == v ? '' : v; if (rtDay < 0) setGo(v); drawShops() }   // v33: отметка визита из ленты — это и есть «еду сюда»
  else if (a == 'rgo') { setGo(v); rvK = ''; rtAdd = false; drawShops(); const sh = document.getElementById('sheet'); if (sh) sh.scrollTop = 0 }   // v33: «Еду сюда»
  else if (a == 'shf') { shF = v == shF ? 'all' : v; drawShops() }   // v33: вкладки «Все магазины»; v36: повторное нажатие — обратно к «Все»
  else if (a == 'rgox') { setGo(''); rvK = ''; drawShops() }
  else if (a == 'syn') { CFG.API_URL && !tok ? authView() : sync() }
  else if (a == 'rres') { const x = shopById(rvK), nt = $('#rvn').value.trim(), val = VO[+v]; if (!x || !val) return; if (val == 'Другое' && !nt) return say('Для результата «Другое» напишите комментарий'); rvK = ''; const rec = await visitSwitch(x, val, nt); if (rec && rtDay < 0 && DEFER.includes(val)) setGo(skey(x), true); if (view == 'shops' || view == 'rplan') drawShops() }   // отложили — точка уходит вниз, снова «Куда дальше?»
  else if (a == 'rord') orderAt(shopById(v))
  else if (a == 'rrm') { const x = shopById(v); if (!x) return; setToday(x, false); drawShops(); toast('Изменено: «' + x.n + '» убран из листа на сегодня', () => { setToday(x, true); if (view == 'shops') drawShops() }) }   // убрать из листа на сегодня (v30: кнопка «Не зайду» у отложенной точки; план остаётся — завтра точка в подсказках)
  else if (a == 'rwrm') { const x = shopById(v), i = rtDay; if (!x || i < 0) return; if (!canDays(x)) return daysDeny(x); setWeek(x, i, false); drawShops(); toast('Изменено: «' + x.n + '» убран из маршрута (' + WDF[i] + ')', () => { setWeek(x, i, true); if (view == 'shops') drawShops() }) }
  else if (a == 'rpick') { const x = shopById(v); if (!x) return; if (rtDay >= 0 && !canDays(x)) return daysDeny(x); if (rtDay < 0) setToday(x, true); else setWeek(x, rtDay, true); drawShops() }
  else if (a == 'rwd') { const x = cSh; if (!x) return; if (!canDays(x)) return daysDeny(x); const i = +v, was = inWeek(x, i); setWeek(x, i, !was); shopCard(skey(x));
    cSaved('Дни маршрута: ' + (WD.filter((d, k) => inWeek(x, k)).join(', ') || 'не заданы'), () => { setWeek(x, i, was); if (view == 'shopc' && cSh === x) shopCard(skey(x)) }) }
  else if (a == 'own') { const x = cSh; if (!x || !x.id || !CFG.API_URL || srvV < 31) return; const act = v == 'take' || v == 'release' || v == 'set' ? v : '', nm = act == 'set' ? String(b.dataset.n || '') : ''; if (!act) return;   // v31: ответственный
    if (act == 'set' && !await ask('Передать точку «' + x.n + '» торговому «' + nm + '»?', 'Передать')) return;
    if (act == 'release' && x.ow && norm(x.ow) != norm(me) && !await ask('Освободить точку «' + x.n + '»? Сейчас она закреплена за «' + x.ow + '».', 'Освободить')) return;
    const prev = x.ow || ''; x.ow = act == 'take' ? me : act == 'release' ? '' : nm; LS('base', base);
    shopq.push({ op: 'owner', id: x.id, n: x.n, c: x.c || '', a: x.a || '', act, name: nm, rid: 'o' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) }); LS('shopq', shopq); sync(); shopCard(skey(x));
    toast(act == 'take' ? 'Точка закреплена за вами' : act == 'release' ? 'Точка свободна' : 'Точка передана: ' + nm); void prev }
  else if (a == 'geo') geoSave(cSh)
  else if (a == 'geodel') geoDel(cSh)
  else if (a == 'prods') { if (role != 'admin') return; pdF = 'all'; pdQ = ''; pdAll = false; prodsView() }
  else if (a == 'pdf') { pdF = v; $('#pdl').innerHTML = prodList() }
  else if (a == 'pnew') { if (canP()) prodEd('', v) }
  else if (a == 'pe') { if (canP()) prodEd(id, v) }
  else if (a == 'psave') prodSave(); else if (a == 'poff') prodOff(); else if (a == 'pon') prodOn(id)
  else if (a == 'prm') { if (prBusy || role != 'admin' || !id) return; prBusy = true;
    try { const r = await call({ admin: { op: 'promo', key: id, on: v == '1' } }); if (r && Array.isArray(r.promo)) { promoL = r.promo.map(String); LS('promo', promoL); applyFlags(); drawChips(); toast(v == '1' ? 'Товар продвигается' : 'Отметка снята') } else say('Не сохранилось: ' + (FAILR[r && r.reason] || (r && r.reason) || 'ошибка')) }
    catch (e) { say(e && e.auth ? 'Нужно войти заново.' : 'Нет связи: отметка не сохранена. Попробуйте ещё раз.') } finally { prBusy = false }
    if (view == 'prods') $('#pdl').innerHTML = prodList() }
  else if (a == 'rsn') { const e = $('#stn'); e.value = v || ''; document.querySelectorAll('.rsn button').forEach(q => q.classList.toggle('on', q.dataset.v == (v || ''))) }   // v31: причина «Отказались» одним нажатием
  else if (a == 'rtdy') { if (!v) return; cRt.d = v; shopCard(skey(cSh)) }
  else if (a == 'rttr') { if (role != 'admin') return; cRt.tr = v || me; shopCard(skey(cSh)) }
  else if (a == 'rtgo') { const x = cSh; if (!x) return; const tr = cRt.tr || me, d = cRt.d || today(); if (role != 'admin' && norm(tr) != norm(me)) return; const on = !inDay(x, tr, d); if (!x.id && !(norm(tr) == norm(me) && d == today())) return;
    const put = v2 => { if (norm(tr) == norm(me) && d == today()) setToday(x, v2); else rdSet(x, tr, d, v2) }, where = (norm(tr) == norm(me) ? '' : tr + ', ') + (d == today() ? 'сегодня' : fdl(d)); put(on); shopCard(skey(x));
    cSaved((on ? 'Добавлена: «' : 'Убрана: «') + x.n + '» · ' + where, () => { put(!on); if (view == 'shopc' && cSh === x) shopCard(skey(x)) }) }
  else if (a == 'shns') { const n = $('#nn').value.trim().replace(/\s+/g, ' '), c = $('#nc').value, ad = $('#na').value.trim(), ty = $('#nty').value; if (!n) return;
    { const r = await dupAsk(n, c, ad); if (!r) return; if (r !== 'new') { cKey = ''; return shopCard(skey(r)) } }   // v35: одноимённый — «это он?», новый — только с адресом
    const ul = String($('#nul').value || '').trim().slice(0, 120), rg = $('#nrg').value.trim().slice(0, 100), o = upShop(n, c, ad, newSid()); o.ty = ty; if (ul) o.ul = ul; if (rg) o.rg = rg; LS('base', base);
    if (CFG.API_URL) { shopq.push({ n, c, a: ad, id: o.id, ty }); if (ul || rg) shopq.push({ op: 'info', id: o.id, n, c, a: ad, ct: '', tl: '', rg, ul }); LS('shopq', shopq); sync() } cKey = ''; shopCard(o.id) }   // v33: юрлицо (v37.7: и район) — отдельной операцией после создания
  else if (a == 'sord') orderAt(cSh)
  else if (a == 'sst') { cSt = v; document.querySelectorAll('.sg button').forEach(e => e.classList.toggle('on', e.dataset.v == v)); $('#stw').hidden = v == '-'; $('#stn').placeholder = stPh(v); document.querySelectorAll('.rsn').forEach(e => { e.hidden = v != 'ref' }) }
  else if (a == 'sstsave') { const x = cSh, none = cSt == '-', st = none ? '' : cSt, nt = none ? '' : $('#stn').value.trim(); if (!cSt) return say('Выберите статус');
    if (st == 'no' && !nt) return say('Для статуса «Не заходить» укажите причину в заметке');
    const sef = $('#sef').value, at = !sef || sef == today() ? 0 : tsOf(sef, '12:00'); if (at > Date.now()) return say('Дата «действует с» не может быть в будущем');
    const prev = { st: x.st || '', nt: x.nt || '' }, old = at && at < (x.sa || 0); setShopStatus(x, st, nt, at);
    toast(old ? 'Записано в историю с датой ' + fd(isoDay(at)) + '; текущий статус новее и не изменён' : 'Статус ' + (st ? '«' + ST[st][0] + '» сохранён' : 'снят') + (CFG.API_URL ? ' · отправляется' : ''), old ? undefined : () => { setShopStatus(x, prev.st, prev.nt); if (view == 'shopc' && cKey == (x.id || x.n)) { cSt = prev.st || '-'; shopCard(x.id || 'n:' + x.n) } });
    shopCard(x.id || 'n:' + x.n) }
  else if (a == 'snb' || a == 'snbc') { const x = cSh; if (!x || !x.id) return; const pv = x.nb || '', nb = a == 'snbc' ? '' : String($('#inb').value || '').trim().slice(0, 2000); if (nb == pv) return toast('Заметка не изменилась');   // v35: заметки о точке — колонка AB; v36: «Очистить» — с вопросом и «Отменить»
    if (a == 'snbc' && !await ask('Очистить заметку о «' + x.n + '»? Её увидят пустой все торговые.', 'Очистить', '', true)) return;
    const put = v => { x.nb = v; LS('base', base); shopq.push({ op: 'note', id: x.id, n: x.n, c: x.c || '', a: x.a || '', nb: v }); LS('shopq', shopq); sync() };
    put(nb); shopCard(skey(x)); cSaved(nb ? 'Заметка сохранена' : 'Заметка очищена', () => { put(pv); if (view == 'shopc' && cSh === x) shopCard(skey(x)) }) }
  else if (a == 'sinfo') { const x = cSh, pv = { ct: x.ct || '', tl: x.tl || '', rg: x.rg || '', ul: x.ul || '' }; let ch = []; const put = () => { if (CFG.API_URL) { shopq.push({ op: 'info', id: x.id || '', n: x.n, c: x.c, a: x.a, ct: x.ct, tl: x.tl, rg: x.rg, ul: x.ul, f: ch }); LS('shopq', shopq); sync() } }; x.ct = $('#ict').value.trim(); x.tl = $('#itl').value.trim(); x.ul = String($('#iul').value || '').trim().slice(0, 120); LS('base', base);
    ch = ['ct', 'tl', 'ul'].filter(k => (x[k] || '') != pv[k]); if (!ch.length) return toast('Контакт не изменился');   // v40: пишем только изменённое
    put(); shopCard(x.id || 'n:' + x.n); cSaved('Контакт и юрлицо сохранены', () => { ch.forEach(k => { x[k] = pv[k] }); LS('base', base); put(); if (view == 'shopc' && cSh === x) shopCard(skey(x)) }) }
  else if (a == 'vis') { cVO = false; const x = cSh, nt = $('#vn').value.trim(), val = VO[+v], vt = $('#vt'), fresh = $('#vd').value == today() && vt.value == vt.dataset.t0, ts = fresh ? Date.now() : tsOf($('#vd').value, vt.value), my = myLast(x);   // время не трогали — берём момент нажатия
    const er = tsErr(ts); if (er) return say(er); if (val == 'Другое' && !nt) return say('Для результата «Другое» напишите комментарий');
    if (fresh && CFG.API_URL && (myToday(x) || (val == VO[0] && srvAuto()))) { await visitSwitch(x, val, nt); if (view == 'shopc') shopCard(x.id || 'n:' + x.n); return }   // v37: «Взяли заказ» — через заявку (визит сервер запишет сам); сегодня визит уже есть — заменить, отменить или добавить по правилам маршрута
    if (my && dayMs(my) == dayMs(ts) && !await ask('Вы уже отмечали визит в этот магазин в этот день (' + new Date(my).toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' }) + ').\nОтметить ещё раз?', 'Отметить ещё раз')) return;
    const vid = 'v' + ts.toString(36) + Math.random().toString(36).slice(2, 6), pl0 = x.pl, pv0 = { lv: x.lv, lb: x.lb, lw: x.lw, m: cMine }; if (x.pl && x.pl <= ts) x.pl = 0;
    if (CFG.API_URL) { visq.push({ id: vid, shop: x.n, sid: x.id || '', c: x.c, a: x.a, trader: me, ts, val, note: nt }); LS('visq', visq); if (Array.isArray(cLog)) recalcLocal(x); else if (ts >= (x.lv || 0)) { x.lv = ts; x.lb = val; x.lw = me; cMine = Math.max(cMine, ts) } sync() }
    else { x.lv = ts; x.lb = val; x.lw = me; cMine = ts }
    const pc = planAfter(x, val, ts); LS('base', base); if (fresh) setTimeout(() => geoOffer(x), 0);   // v31: визит «прямо сейчас» — предложить записать место точки
    toast('Визит «' + val + '» ' + (CFG.API_URL ? 'записан · ожидает отправки' : 'записан на этом устройстве'), () => { const e = { id: vid, ts, val, nt }; visOp(x, 'cancel', e, {}); x.pl = pl0; if (pc) saveMeta(x, ['pl']); if (!Array.isArray(cLog)) { Object.assign(x, { lv: pv0.lv, lb: pv0.lb, lw: pv0.lw }); cMine = pv0.m } LS('base', base); if (view == 'shopc' && cKey == (x.id || x.n)) { afterVis(x); shopCard(x.id || 'n:' + x.n) } });   // «Отменить» — настоящая операция по ID визита
    shopCard(x.id || 'n:' + x.n) }
  else if (a == 'evf') { evF = v; drawFeed(cSh) }
  else if (a == 'sretry') sync()
  else if (a == 'eved') { evEd = v; drawFeed(cSh) } else if (a == 'evx') { evEd = ''; drawFeed(cSh) }
  else if (a == 'evsave') { const x = cSh, e = feed(x).find(y => y.id == v); if (!e) return; const ts = tsOf($('#evd').value, $('#evt').value), val = $('#evr').value, nt = $('#evn').value.trim(), er = tsErr(ts);
    if (er) return say(er); if (val == 'Другое' && !nt) return say('Для результата «Другое» напишите комментарий');
    if (ts == e.ts && val == e.val && nt == (e.nt || '')) { evEd = ''; return drawFeed(x) }
    const back = visOp(x, 'edit', e, { ts, val, nt }); evEd = ''; afterVis(x); toast('Визит изменён · ожидает отправки', () => { back(); afterVis(x) }) }
  else if (a == 'evcan' || a == 'evres') { const x = cSh, e = feed(x).find(y => y.id == v); if (!e) return; const act = a == 'evcan' ? 'cancel' : 'restore', back = visOp(x, act, e, {}); afterVis(x);
    toast(act == 'cancel' ? 'Визит отменён (запись сохраняется, можно восстановить) · ожидает отправки' : 'Визит восстановлен · ожидает отправки', () => { back(); afterVis(x) }) }
  else if (a == 'plan' || a == 'planx' || a == 'fqs' || a == 'fqx') { const x = cSh, pv = { pl: x.pl || 0, fq: x.fq || '' };
    if (a == 'plan') { const v2 = $('#pld').value; if (!v2 || v2 < today()) return say('Выберите сегодняшнюю или будущую дату'); const [y, m, d] = v2.split('-').map(Number); x.pl = new Date(y, m - 1, d).getTime() }
    else if (a == 'planx') x.pl = 0; else if (a == 'fqs') x.fq = $('#fqi').value.trim(); else x.fq = '';
    if ((x.pl || 0) == pv.pl && (x.fq || '') == pv.fq) return toast('Без изменений');
    const mf = [/^plan/.test(a) ? 'pl' : 'fq']; saveMeta(x, mf); shopCard(x.id || 'n:' + x.n); cSaved({ plan: 'Визит по плану на ' + fd(isoDay(x.pl || Date.now())) + ' сохранён', planx: 'План визита убран', fqs: 'Вопрос сохранён', fqx: 'Вопрос отмечен решённым' }[a], () => { x[mf[0]] = pv[mf[0]]; saveMeta(x, mf); if (view == 'shopc' && cSh === x) shopCard(skey(x)) }) }
  else if (a == 'slog') { cLog = null; cErr = ''; shopCard(cSh.id || 'n:' + cSh.n); loadLog(cSh) }
  else if (a == 'ssave') { const n = $('#en').value.trim().replace(/\s+/g, ' '), c = $('#ec').value, ad = $('#ea').value.trim(), rg = $('#er').value.trim().slice(0, 100), ty = $('#ety').value; if (!n) return;
    { const m = sameName(n, c, eSh); if (m.length && (!ad || m.some(b => norm(b.a) == norm(ad)))) return say(ad ? '«' + n + '» по этому адресу в этом городе уже есть' : 'В этом городе уже есть «' + n + '» — укажите адрес, чтобы их различать') }   // v35: одноимённые — только с разными адресами
    const old = eSh.n, rg0 = eSh.rg || ''; eSh.n = n; eSh.c = c; eSh.a = ad; eSh.ty = ty; eSh.rg = rg; LS('base', base);
    if (curShop() === eSh || (H.sid && H.sid == eSh.id)) { H.s = n; H.a = ad; H.c = c; cities(); $('#s').value = n; $('#a').value = ad; save() }
    if (CFG.API_URL) { shopq.push({ op: 'edit', id: eSh.id || '', old, n, c, a: ad, ty }); if (rg != rg0) shopq.push({ op: 'info', id: eSh.id || '', n, c, a: ad, ct: eSh.ct || '', tl: eSh.tl || '', rg, ul: eSh.ul || '', f: ['rg'] }); LS('shopq', shopq); sync() } cKey = ''; shopCard(eSh.id || 'n:' + n); cSaved('Название, адрес, район и тип сохранены') }   // v37.7: район пишет операция info с текущими контактом, телефоном и юрлицом (иначе они бы стёрлись)
  else if (a == 'sdel') { const un = !CFG.API_URL || srvV >= 40;   // v40: удалённый магазин можно вернуть
    if (!await ask('Удалить магазин «' + eSh.n + '» из общей базы?\nСтарые заявки и журнал сохранятся.' + (un && CFG.API_URL ? ' Вернуть магазин сможет администратор: «Доступ и профили» → «Удалённые магазины».' : ''), 'Удалить', '', true)) return;
    const x = eSh, del = { op: 'del', id: x.id || '', old: x.n }; base = base.filter(b => b !== x); LS('base', base);
    if (H.sid && H.sid == x.id || norm(H.s) == norm(x.n)) { clrShop(); $('#s').value = ''; $('#a').value = ''; save(); shopWarn() }
    if (CFG.API_URL) { shopq.push(del); LS('shopq', shopq); sync() } cSh = null; cKey = ''; shopsView();
    toast('Магазин «' + x.n + '» удалён', un ? () => { if (!base.some(b => b.id && b.id == x.id)) base.push(x); LS('base', base);
      if (CFG.API_URL) { if (!syncing && shopq.includes(del)) shopq = shopq.filter(q => q !== del); else shopq.push({ op: 'undel', id: x.id || '', n: x.n }); LS('shopq', shopq); sync() } if (view == 'shops') drawShops() } : undefined) }
  else if (a == 'sdl') { b.disabled = true; try { const r = await call({ q: 'sdel' }); sdL = Array.isArray(r.list) ? r.list : [] } catch (er) { b.disabled = false; if (!er.auth) say('Список не загрузился: ' + er.message); return } b.hidden = true; $('#sdl').innerHTML = sdHtml() }
  else if (a == 'sback') { const x = sdL.find(y => y.id == v); if (!x || !await ask('Вернуть магазин «' + x.n + '»?\nОн вернётся со всеми данными и появится у всех торговых.', 'Вернуть')) return;
    sdL = sdL.filter(y => y !== x); shopq.push({ op: 'undel', id: x.id, n: x.n }); LS('shopq', shopq); sync(); $('#sdl').innerHTML = sdHtml(); cSaved('Магазин «' + x.n + '» возвращён') }
  else if (a == 'pick') { selShop(ddL[v]); $('#sl').hidden = true }
  else if (a == 'hfch' || a == 'ochg') { if (view) { closeSheet(); drawList() } hfC = false; drawHf(); if (typeof scrollTo == 'function') scrollTo(0, 0); const s = document.getElementById('s'); if (s && s.focus) try { s.focus() } catch (_) {} }   // v33: «Сменить» — на главном экране и в оформлении
  else if (a == 'hfund') shopBack()
  else if (a == 'asop') { asOpen = true; cartView() }
  else if (a == 'hfok') { hfC = true; $('#sl').hidden = true; drawHf() }
  else if (a == 'padd') { const n = $('#s').value.trim().replace(/\s+/g, ' '); if (!n) return; H.a = ($('#a').value || '').trim(); const r = await dupAsk(n, H.c, H.a); if (!r) return; $('#sl').hidden = true; if (r !== 'new') return selShop(r);   // v35: «Продукты» уже есть — спрашиваем
    H.s = n; $('#s').value = n; addShop(n); save(); shopWarn() }
  else if (a == 'pyes') { const o = LS('pending'); LSrm('pending'); if (!o) return; const gx = o.h && o.h.sid ? shopById(o.h.sid) : null, near = !o.ed && !o.as && isMine(o) && Date.now() - nz(o.ts) < 3 * 36e5; commitOrder(o); goHome(); if (gx && near) setTimeout(() => geoOffer(gx), 300) }   // заявка ушла — обратно к маршруту, к следующей точке. v37.7: после возврата из WhatsApp — один раз спросить место точки, если его нет (раньше вопрос задавала только отметка визита; «Взяли заказ» с 37.0 идёт через заявку)
  else if (a == 'pno') { LSrm('pending'); closeSheet() }
  else if (a == 'drafts') draftView(); else if (a == 'dsave') draftSave();
  else if (a == 'dopen') { const st = lines().length; if (st && !await stashAsk('черновик')) return;
    { const k0 = Object.keys(cleanCart(drafts[v] && drafts[v].cart)), have = new Set(P.map(pid)); if (P.length && k0.length && !k0.some(k => have.has(k))) return say('Ни одного товара из черновика нет в прайсе.\nЧерновик оставлен как есть.') }   // v38.4
    { const z = drafts[v] && drafts[v].e0 && histById(drafts[v].e0);   // v39.2: правка, которую сервер не принял: отправленная заново станет второй заявкой
      if (z && !z.del && !await ask('Это правка заявки «' + (z.h.s || '—') + '» от ' + ft(z.ts) + ', сервер её не принял.\nЕсли отправить черновик, в таблице будет две заявки. Чтобы исправить прежнюю, откройте её в «Истории».', 'Открыть как новую')) return }
    const x = drafts.splice(v, 1)[0]; LS('drafts', drafts); if (st && !eo) stash(); adoptMode(x.m, x.rt)
    cart = cleanCart(x.cart); disc = Math.min(100, Math.max(0, nz(x.disc))); eo = ''; msw = ''; H = { ...x.H }; setUndo(null); save(); fill(); closeSheet(); drawList(); bar(); draftBadge(); lostSay() }
  else if (a == 'ddel') { drafts.splice(v, 1); LS('drafts', drafts); draftBadge(); draftView() }
  else if (a == 'auth') authView('login'); else if (a == 'amode') authView(v == 'invite' ? 'invite' : 'login'); else if (a == 'lgn' || a == 'rdm') doAuth()
  else if (a == 'pwsee') { const show = $('#aup').type == 'password'; ['#aup', '#aup2'].forEach(q => { const el = $(q); if (el) el.type = show ? 'text' : 'password' }); b.innerHTML = ico(show ? 'eyeoff' : 'eye', 22); if (b.setAttribute) b.setAttribute('aria-label', show ? 'Скрыть пароль' : 'Показать пароль') }
  else if (a == 'out') { const n = qN(); if (LS('pending')) return say('Сначала ответьте, отправлена ли последняя заявка: она записана от имени «' + me + '».'); if (n) return say('Выйти пока нельзя: ждут отправки ' + n + ' операц. Они записаны от имени «' + me + '», и под другим профилем сервер их не примет.\nПодключитесь к интернету и подождите: когда всё уйдёт, в «Служебной информации» будет «Ждут отправки: 0», и выйти можно.');
    if (await ask('Выйти из профиля «' + me + '»? Черновики и корзина останутся на устройстве.', 'Выйти')) logout() }
  else if (a == 'adm') { admOw = null; admView(true) }
  else if (a == 'ainv') { if (!await ask('Выдать приглашение для «' + v + '»?' + (b.dataset.s == 'active' ? '\nНынешний пароль этого профиля и все его входы перестанут действовать.' : ''))) return;
    admDo({ op: 'invite', profile: v }).then(r => { if (r) admCode = { profile: String(r.profile), code: String(r.code), until: r.until }; if (view == 'adm') { admView(true).then(() => { document.getElementById('sheet').scrollTop = 0 }) } }) }
  else if (a == 'arev') { if (await ask('Отозвать доступ у «' + v + '»? Войти он не сможет, пока вы не выдадите новое приглашение.', 'Отозвать', '', true)) admDo({ op: 'revoke', profile: v }).then(() => { if (view == 'adm') admView(true) }) }
  else if (a == 'arole') { const r = b.dataset.r == 'admin' ? 'admin' : 'trader'; if (await ask((r == 'admin' ? 'Сделать администратором' : 'Сделать торговым') + ' профиль «' + v + '»? Ему придётся войти заново.')) admDo({ op: 'role', profile: v, role: r }).then(() => { if (view == 'adm') admView(true) }) }
  else if (a == 'aadd') { const n = $('#adn').value.trim().replace(/\s+/g, ' '); if (!n) return; admDo({ op: 'add', name: n }).then(() => { if (view == 'adm') admView(true) }) }
  else if (a == 'adel') { if (await ask('Удалить профиль «' + v + '»?\nВойти под ним больше будет нельзя. Его заявки останутся в таблице под этим именем.', 'Удалить', '', true)) admDo({ op: 'delete', profile: v }).then(() => { if (view == 'adm') admView(true) }) }
  else if (a == 'afix') { if (admBusy) return; admBusy = true; if (view == 'adm') admView(false); (async () => { let r = null, w = null;   // одна проверка: связи с магазинами, сводки и заявки без торгового. v36: пока идёт — «Проверяю…», повторное нажатие не запускает вторую
    try { r = await admDo({ op: 'recDry' }); w = r && await admDo({ op: 'ownersDry' }) } finally { admBusy = false }
    if (r) admRec = { apply: false, changes: r.changes, counts: r.counts }; if (w) admOw = w; if (view == 'adm') admView(false); if (r && w) toast('Проверка закончена: ' + (nz(r.changes) ? 'можно исправить записей — ' + nz(r.changes) : 'исправлять нечего') + (nz(w.count) ? ' · заявок без торгового — ' + nz(w.count) : '')) })() }
  else if (a == 'arecapply') { if (!await ask('Исправить данные?\nИзменятся листы «Заявки», «Визиты» и «Магазины». Записи, с которыми не всё однозначно, останутся как есть. Отчёт — на листе «Сверка».')) return;
    admDo({ op: 'recApply', confirm: true }).then(r => { if (r) admRec = { apply: true, changes: r.changes, counts: r.counts }; if (view == 'adm') admView(false); if (r) sync() }) }
  else if (a == 'aoapply') { const w = admOw, own = $('#aow').value; if (!w || !nz(w.count)) return; if (!own) return say('Выберите торгового'); if (!$('#aoc').checked) return say('Отметьте, что вы проверили список');
    if (!await ask('Назначить «' + own + '» владельцем ' + nz(w.count) + ' заявок без торгового?\nЭто изменит лист «Заявки». Копия листа будет создана автоматически.')) return;
    admDo({ op: 'ownersApply', owner: own, expect: nz(w.count), confirm: 'НАЗНАЧИТЬ' }).then(r => { if (!r) return; admOw = null; say('Готово. Назначено заявок: ' + nz(r.updated) + '.' + (r.backup ? '\nКопия прежнего состояния: лист «' + r.backup + '».' : '')); if (view == 'adm') admView(false); sync() }) }
  else if (a == 'rep') { const x = histById(v); if (!x) return; const n = lines().length;   // v34: «Заказать снова» — не затирает корзину и правку молча
    if (n && !await ask((eo ? 'Сейчас открыта правка заявки — она закроется без сохранения.\n' : '') + 'В заявке ' + n + ' ' + pl3(n, 'позиция', 'позиции', 'позиций') + (H.s ? ' для «' + H.s + '»' : '') + '.\nЗаменить их товарами из заявки «' + (x.h.s || '—') + '»?', 'Заменить')) return;
    const z = snap(); adoptMode(x.m, x.rt); cart = JSON.parse(JSON.stringify(x.cart || {})); disc = nz(x.disc); eo = ''; msw = ''; H = { ...x.h, dm: 0, r: '', t: 0 }; setUndo(null); save(); fill(); closeSheet(); drawList(); bar();
    toast('Товары из заявки «' + (x.h.s || '—') + '» — в корзине' + (disc > 0 ? ' · скидка ' + disc + '% тоже' : ''), () => unsnap(z)); lostSay() }
  else if (a == 'uith') { if (TH.some(t => t[0] == v)) setUI('th', v) }
  else if (a == 'uifs') { const n = +v; if ([0, 1, 2].includes(n)) setUI('fs', n) }
  else if (a == 'svat') { if (!cSh) return; const x = cSh, k = skey(x), m = v == 'vat' || v == 'net' ? v : '';
    if (CFG.API_URL && srvV >= 31 && x.id) { x.vm = m; delete VATP[k]; LS('vatp', VATP); LS('base', base); shopq.push({ op: 'vat', id: x.id, n: x.n, c: x.c || '', a: x.a || '', m }); LS('shopq', shopq); sync() }   // v31: в таблицу
    else { if (m) VATP[k] = m; else delete VATP[k]; LS('vatp', VATP) } shopCard(k); cSaved('Цены для магазина: ' + (m ? ML[m] : 'по последней заявке')) }
  else if (a == 'uinv') { if (NV.some(t => t[0] == v)) setUI('nav', v) }
  else if (a == 'uicv') { if (CV.some(t => t[0] == v)) setUI('cv', v) }
  else if (a == 'cv') setUI('cv', UI.cv == 'list' ? 'grid' : 'list')
  else if (a == 'rl') { closeSheet(); drawList(); toast('Обновляю прайс…'); load().then(er => toast(er ? 'Прайс не обновился: ' + (navigator.onLine ? er : 'нет интернета') : 'Прайс обновлён: ' + P.length + ' ' + pl3(P.length, 'товар', 'товара', 'товаров'))) }
  else if (a == 'bak') exportBackup(); else if (a == 'imp') $('#impf').click()
});
document.addEventListener('change', e => { const t = e.target;
  if (t.id == 'ct' || t.id == 'op') return saveSet();   // v37.2
  if (t.dataset.q !== undefined) { const p = find(t.dataset.q); if (!p) return; let v = num(t.value), m = '';   // v36.3: ввод количества — те же границы, что у сервера
    if (v < 0) { v = 0 } if (v > QMAX) { v = QMAX; m = 'Не больше 100 000 ' + p.u } else if (!fine(p) && v > 0) { const s = step(p), r = Math.max(s, Math.round(v / s) * s); if (v != r) { v = r; m = s < 1 ? 'В «' + p.u + '» — шаг ' + qf(s) + ': ' + qf(v) + ' ' + p.u : 'В «' + p.u + '» — только целые: ' + qf(v) + ' ' + p.u } }   // v38.3: «кг» — на сетку 0,5; «шт» — на целые; 0 по-прежнему убирает позицию
    setQ(p, v); if (m) toast(m) }
  else if (t.id == 'dc') { const v0 = num(t.value), v = Math.min(DMAX, Math.max(0, Math.round(v0 * 10) / 10)); disc = v; save(); bar(); cartView(); if (v != v0) toast(v0 < 0 ? 'Скидка не может быть меньше 0' : 'Скидка — не больше ' + DMAX + '%') }   // v36.3: было без нижней границы (−5 % увеличивало итог)
  else if (t.id == 'rch') { H.r = t.value; save() }
  else if (t.id == 'ots') { const v = t.value ? new Date(t.value).getTime() : 0, o = eo && histById(eo);   // когда заявка сделана: не в будущем и не старше года
    if (!v) H.t = o ? nz(o.ts) : 0; else if (v > Date.now() + 6e4) say('Дату заявки нельзя поставить в будущее.'); else if (v < Date.now() - 365 * 864e5) say('Слишком давняя дата.'); else { H.t = v; if (H.dm && H.d < locIso(ordT())) { H.dm = 0; toast('Поставка была раньше дня заявки — поставлена ' + fd(nextFri(ordT()))) } } fixDate(); save(); fill(); cartView() }   // v34: поставка не раньше дня заявки   // v34: автоматическая поставка пересчитывается от времени заявки
  else if (t.id == 'cd') { pickD(t.value); save(); fill(); cartView() }
  else if (t.id == 'cas') { H.as = t.value; save(); cartView() }   // v36: «От имени» (администратор)
  else if (t.id == 'htr') { hTr = t.value; histView() }
  else if (t.id == 'hxtr') { if (XP && !XP.busy) { XP.tr = t.value; XP.err = ''; XP.done = null; hxView() } }
  else if (t.id == 'hxa' || t.id == 'hxb') { if (XP && !XP.busy) { const A = xIso(($('#hxa') || {}).value), B = xIso(($('#hxb') || {}).value); if (!A || !B) return hxView();   // 37.11: «с» позже «по» — меняем местами; длина — не больше года
    const lo = Math.min(A, B), hi = Math.max(A, B), e = dayMs(hi + 36 * 36e5); if ((e - lo) / XD > XMAX + 0.5) { toast('Не больше года за раз'); return hxView() } xpSet(lo, e) } }
  else if (t.id == 'tys') { cSh.ty = t.value; saveMeta(cSh, ['ty']); cSaved('Тип точки сохранён') }
  else if (t.id == 'sht') { shT = t.value; if (view == 'pick') pickBody(); else shopsView() }
  else if (/^rt(p|v|o|q|vd|od)$/.test(t.id)) { const k = { rtp: 'plan', rtv: 'visit', rto: 'order', rtq: 'q', rtvd: 'vd', rtod: 'od' }[t.id]; RT[k] = t.type == 'checkbox' ? t.checked : Math.max(1, Math.min(365, +t.value || RT0[k])); LS('rt', RT); drawShops() }
  else if (t.id == 'shc') { shCity = t.value; if (view == 'pick') pickBody(); else shopsView() } else if (t.id == 'shr') { shRg = t.value; drawShops() } else if (t.id == 'rgdp') { if (/^\d{4}-\d\d-\d\d$/.test(t.value)) { rgD = t.value; rgView(true) } }
  else if (t.id == 'impf') importBackup(t.files[0]); });
document.addEventListener('toggle', e => { const d = e.target; if (!d || !d.matches || !d.matches('details.cs') || !d.dataset || !d.dataset.s) return;   // v30: раскрытые разделы карточки запоминаются (раньше сворачивались при любом нажатии внутри)
  const k = d.dataset.s == 'rt' ? 'rt0' : d.dataset.s, on = d.dataset.s == 'rt' ? !d.open : d.open; if (on) cOpen.add(k); else cOpen.delete(k); LS('copen', [...cOpen]) }, true);   // v37.4: «В маршрут» раскрыт, пока сам не свернёшь (запоминается как «rt0»)
document.addEventListener('input', e => { if (e.target.id == 'shq') { shQ = e.target.value; if (view == 'rplan') drawWeekAdd(); else drawShops() } else if (e.target.id == 'pdq') { pdQ = e.target.value; $('#pdl').innerHTML = prodList() } });
$('#q').oninput = e => { Q = e.target.value; drawList() };
['d', 's', 'a'].forEach(k => $('#' + k).addEventListener('change', e => { if (k == 'd') { pickD(e.target.value); $('#d').value = H.d; drawD(); drawHf(); return save() } H[k] = e.target.value;
  if (k == 's') { // название магазина приводим к записи из общей базы (сначала тот же город), подставляем город, адрес и ID
    const v = H.s.trim().replace(/\s+/g, ' '), any = base.filter(x => norm(x.n) == norm(v)), cur = byId(H.sid), b = cur && norm(cur.n) == norm(v) ? cur : findBase(v, H.c, H.a) || (any.length == 1 ? any[0] : null);   // v35: одноимённые — без угадывания: выбрать из списка (выбранный из списка магазин не меняем)
    H.s = b ? b.n : v; $('#s').value = H.s; H.sid = b ? b.id || '' : ''; if (P.length) { drawChips(); drawList() }   // v39.2: с v35 эта строка по ошибке стояла внутри комментария — вписанный руками магазин не привязывался к карточке
    if (b) { H.a = b.a || H.a; if (b.c) { H.c = b.c; H.r = ''; cities() } $('#a').value = H.a || '' } shopWarn() }
  save() }));
$('#c').onchange = async e => { H.r = ''; if (e.target.value == '+') { const n = (await askText('Название нового города', 'Например: Кокшетау')).slice(0, 60); if (n) { S.cities.push(n); LS('set', S); H.c = n } cities() } else H.c = e.target.value; save() };

/* ============ 9. СТАРТ ============ */
// Защита от случайного выхода: кнопка «назад» сначала закрывает шторку/фото, а при непустой корзине просит нажать ещё раз; закрытие вкладки на ноутбуке — с вопросом
history.replaceState({ ab: 0 }, '');
const arm = () => { if (!history.state || history.state.ab !== 1) history.pushState({ ab: 1 }, '') };   // запись «страж» добавляем по касанию: браузер пропускает записи истории, созданные без действий пользователя
document.addEventListener('pointerdown', arm, true);
window.addEventListener('popstate', () => {
  const keep = () => history.pushState({ ab: 1 }, '');
  if (pkMode && !dlgDone) { pkExit(); return keep() }
  if (selMode && !dlgDone) { selExit(); return keep() }                                             // v37: «назад» выходит из выбора точек
  if (dlgDone) { dlgDone(dlgBk); return keep() }                                                    // открыто окно вопроса — «назад» = «Отмена»
  if ($('#lb').classList.contains('on')) { $('#lb').classList.remove('on'); return keep() }
  if (document.body.classList.contains('sh')) { const f = BACK[view]; if (f) f(); else { closeSheet(); drawList() } return keep() }   // страница — на уровень выше
  if (lines().length && Date.now() - lastBack > 2500) { lastBack = Date.now(); keep(); return toast('Нажмите «назад» ещё раз, чтобы выйти. Корзина сохранится.') }
  leaving = true; history.back();
});
window.addEventListener('beforeunload', e => { if (!leaving && (lines().length || LS('pending'))) { e.preventDefault(); e.returnValue = '' } });
window.addEventListener('pageshow', () => { leaving = false });
$('#s').addEventListener('focus', drawDD); $('#s').addEventListener('input', e => { H.s = e.target.value; H.sid = ''; save(); drawDD(); shopWarn(); drawHf() });
// Установка на главный экран: плашка (Android Chrome) и кнопка в настройках
let instEv = null; const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const hideInst = () => { const e = document.getElementById('inst'); if (e) e.remove() };
function showInst() { if (standalone || LS('instx') || !instEv || document.getElementById('inst')) return; const d = document.createElement('div'); d.id = 'inst'; d.className = 'inst';
  d.innerHTML = `<span>Установите приложение на главный экран</span><button data-a="inst">Установить</button><button class="ix" data-a="instx" aria-label="Скрыть">${ico('x', 16)}</button>`; document.body.prepend(d) }
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); instEv = e; showInst() });
window.addEventListener('appinstalled', () => { instEv = null; hideInst() });
/* 37.11. Выгрузка истории в Excel (.xlsx) за выбранный период — по образцу Money Manager: период → «Собрать файл» → «Поделиться» / «Скачать».
   Три листа: «Заявки» (строка — заявка), «Позиции» (строка — товар), «Итоги» (всего, по дням, торговым, магазинам, товарам). Строки — по времени оформления (ts), от старых к новым.
   Заявки старше загруженного окна — с сервера кусками по 40 дней (q: 'range', как «История»; Code.gs не менялся); затем allHist() — как на экране «История» (неотправленные с устройства тоже входят, удалённые — нет).
   Файл собирается на устройстве без библиотек: zip без сжатия + XML. Строки в файле — только текстом (shared strings), формулой не становятся */
const XD = 864e5, XMAX = 366;   // длина периода — не больше года за раз
let XP = null;   // { a, e — [начало, конец) в мс, mine, tr, busy, pg: [i, n], err, show — показать текст в поле (если буфер не дался), done: { blob, name, text, n, sum, pend } }
const xIso = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(String(s || '')); return m ? new Date(+m[1], +m[2] - 1, +m[3]).getTime() : 0 };   // «2026-11-03» → полночь по местному времени
const xDs = t => { const d = new Date(t), z = k => String(k).padStart(2, '0'); return z(d.getDate()) + '.' + z(d.getMonth() + 1) + '.' + d.getFullYear() };   // 03.11.2026
const xSer = t => { const d = new Date(t); return (t - d.getTimezoneOffset() * 6e4) / XD + 25569 };   // мс → дата Excel (дни с 30.12.1899, местное время)
const xTm = t => { const d = new Date(t); return (d.getHours() * 60 + d.getMinutes() + 1 / 120) / 1440 };   // время суток для Excel; +полсекунды, чтобы 09:05 не показывалось как 09:04 (LibreOffice отбрасывает доли)
const XLAT = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya', ә: 'a', ғ: 'g', қ: 'k', ң: 'n', ө: 'o', ұ: 'u', ү: 'u', һ: 'h', і: 'i' };
const xLat = s => String(s).split('').map(c => { const l = c.toLowerCase(), t = XLAT[l]; return t == null ? c : c == l ? t : t.charAt(0).toUpperCase() + t.slice(1) }).join('').replace(/[^A-Za-z0-9.\-]+/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');   // «Заявки Айгуль 01.10-31.10.2026» → «Zayavki_Aygul_01.10-31.10.2026»
const xLast = (x = XP) => Math.min(x.e - XD, dayMs(Date.now()));   // последний день периода для поля «по» (не позже сегодня)
function xpOpen() { const mine = !CFG.API_URL || histTab == 'mine', [a, e] = pRange(hP, histDay || Date.now());   // по умолчанию — то, что открыто в «Истории»
  XP = { a, e, mine, tr: mine ? '' : hTr, busy: 0, pg: null, err: '', done: null, show: 0 }; hxView() }
function xpSet(a, e) { if (XP.busy) return; XP.a = a; XP.e = e; XP.err = ''; XP.done = null; hxView() }
function xpWho(x = XP) { return x.mine ? (CFG.API_URL ? 'мои заявки' + (me ? ' (' + me + ')' : '') : 'заявки этого телефона') : x.tr ? 'торговый ' + x.tr : 'все торговые' }
function hxView() { if (!XP) return xpOpen(); openSheet('hx', 'Выгрузка заявок'); const x = XP, now = Date.now(), t0 = dayMs(now);
  const q = [['w', 'Эта неделя', pRange('w', now)], ['m', 'Этот месяц', pRange('m', now)], ['pm', 'Прошлый месяц', pRange('m', pShift('m', pRange('m', now)[0], -1))], ['y', 'Этот год', pRange('y', now)]];
  const names = [...new Set([...trs, ...allHist().map(trOf)].filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ru'));
  const who = CFG.API_URL ? `<div class="seg htab">${[[1, 'Мои'], [0, 'Все заявки']].map(([k, t]) => `<button data-a="hxw" data-v="${k}" class="${+x.mine == k ? 'on' : ''}" ${x.busy ? 'disabled' : ''}>${t}</button>`).join('')}</div>`
    + (x.mine ? '' : `<select id="hxtr" class="htrs" ${x.busy ? 'disabled' : ''}><option value="">Все торговые</option>${names.map(n => `<option ${n == x.tr ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>`) : '';
  const per = `<div class="seg sg4 hps hxq">${q.map(([k, t, r]) => `<button data-a="hxq" data-v="${k}" class="${r[0] == x.a && r[1] == x.e ? 'on' : ''}" ${x.busy ? 'disabled' : ''}>${t}</button>`).join('')}</div>`
    + `<div class="hxd"><label><span class="m">С</span><input type="date" id="hxa" value="${isoDay(x.a)}" max="${isoDay(t0)}" ${x.busy ? 'disabled' : ''}></label><label><span class="m">По</span><input type="date" id="hxb" value="${isoDay(xLast())}" max="${isoDay(t0)}" ${x.busy ? 'disabled' : ''}></label></div>`;
  const days = Math.round((Math.min(x.e, t0 + XD) - x.a) / XD), info = `<p class="m hxi">${xDs(x.a)} – ${xDs(xLast())} · ${days} ${days % 10 == 1 && days % 100 != 11 ? 'день' : [2, 3, 4].includes(days % 10) && ![12, 13, 14].includes(days % 100) ? 'дня' : 'дней'} · ${esc(xpWho())}</p>`;
  const sh = 'navigator' in window && navigator.canShare && x.done && (() => { try { return navigator.canShare({ files: [new File([x.done.blob], x.done.name, { type: x.done.blob.type })] }) } catch (e) { return false } })();
  const act = x.busy ? `<button class="send" disabled>${x.pg ? 'Загружаю заявки: ' + x.pg[0] + ' из ' + x.pg[1] + '…' : 'Собираю…'}</button>`
    : x.done ? `<div class="hxr"><b>Готово: ${x.done.n} ${plZ(x.done.n)} · ${tg(x.done.sum)}</b><span class="m">${esc(x.done.name)}</span>${x.done.pend ? `<span class="m">Из них ещё не отправлены с этого телефона: ${x.done.pend}</span>` : ''}</div>`
      + `<button class="send" data-a="hxcp">${ico('menu', 20)} Скопировать текстом</button>`   // 38.2
      + (x.show ? `<textarea class="hxt" readonly rows="9" onfocus="this.select()">${esc(x.done.text)}</textarea>` : '')
      + (sh ? `<button class="ghost" data-a="hxsh">${ico('send', 18)} Поделиться файлом</button><button class="ghost" data-a="hxdl">${ico('down', 18)} Скачать Excel</button>` : `<button class="ghost" data-a="hxdl">${ico('down', 18)} Скачать Excel</button>`)
    : `${x.err ? `<p class="m hxe">${esc(x.err)}</p>` : ''}<button class="send" data-a="hxgo">${ico('file', 20)} ${x.err ? 'Повторить' : 'Собрать'}</button>`;
  $('#sb').innerHTML = who + per + info + act + `<p class="m hxn">Текстом — список заявок: магазин, дата, сумма и итог. В файле три листа: «Заявки» — строка на заявку, «Позиции» — строка на товар, «Итоги» — по дням, торговым, магазинам и товарам. Порядок — по времени заявки, сверху вниз. Удалённые заявки не входят.</p>` }
async function xpLoad() { // заявки периода, которых нет в загруженном окне (свои — 30 дн., чужие — 7 дн.), — с сервера кусками по 40 дней
  if (!CFG.API_URL || !tok) return; const end = Math.min(XP.e, winFrom(XP.mine)); if (XP.a >= end) return;
  const parts = []; for (let t = XP.a; t < end; t += 40 * XD) parts.push([t, Math.min(t + 40 * XD, end)]);
  const need = parts.filter(([a, b]) => !(dayC['x:' + a + ':' + b] && Date.now() - dayC['x:' + a + ':' + b].t < 12e4)); if (!need.length) return;
  if (!navigator.onLine) throw new Error('Нет связи: заявки старше ' + xDs(end) + ' хранятся на сервере. Подключитесь к интернету и повторите.');
  for (let i = 0; i < need.length; i++) { XP.pg = [i + 1, need.length]; if (view == 'hx') hxView(); const [a, b] = need[i];
    const r = await call({ q: 'range', from: a, to: b, undo: CFG.UNDO_HOURS }); if (!r || r.error) throw new Error('Сервер не отдал заявки' + (r && r.error ? ' (' + r.error + ')' : '') + '. Повторите позже.');
    dayC['x:' + a + ':' + b] = { t: Date.now(), hist: safeL(r.hist) } } }
async function xpGo() { if (!XP || XP.busy) return; XP.busy = 1; XP.err = ''; XP.done = null; XP.show = 0; hxView();
  try { await xpLoad(); XP.pg = null; if (view == 'hx') hxView(); const x = XP, pend = new Set(outbox.map(o => o.id));
    const L = allHist().filter(o => !o.del && (o.ts || 0) >= x.a && (o.ts || 0) < x.e && (x.mine ? isMine(o) : !x.tr || trOf(o) == x.tr)).sort((p, q) => (p.ts || 0) - (q.ts || 0));
    if (!L.length) throw new Error('За этот период заявок нет — файл не собран.');
    const blob = xlsxBlob(xpSheets(L, x)), y0 = new Date(x.a).getFullYear(), y1 = new Date(xLast()).getFullYear(), ds = t => xDs(t).slice(0, 5);
    const name = xLat('Zayavki ' + (x.mine ? (CFG.API_URL && me ? me + ' ' : '') : x.tr ? x.tr + ' ' : '') + (y0 == y1 ? ds(x.a) + '-' + xDs(xLast()) : xDs(x.a) + '-' + xDs(xLast()))) + '.xlsx';   // имя латиницей: Chromium теряет имя файла с кириллицей при скачивании (проверено в Chromium 37.11) — файл назывался бы «download»
    x.done = { blob, name, text: xpText(L), n: L.length, sum: L.reduce((s, o) => s + nz(o.sum), 0), pend: L.filter(o => pend.has(o.id)).length } }
  catch (e) { XP.err = e && e.message || 'Не получилось собрать файл'; XP.pg = null } finally { XP.busy = 0; if (view == 'hx') hxView() } }
// 38.2. Итог текстом (в мессенджер): заявка — три строки «номер) магазин / дата / сумма», в конце одна строка «Итого». Список L — тот же, что в файле, поэтому «Итого» равно сумме в Excel
function xpText(L) { const tot = L.reduce((s, o) => s + nz(o.sum), 0);
  return L.map((o, i) => (i + 1) + ') ' + ((o.h && o.h.s) || 'без названия') + '\n' + xDs(o.ts || 0) + '\n' + tg(o.sum)).join('\n\n') + '\n\nИтого: ' + L.length + ' ' + plZ(L.length) + ', ' + tg(tot) }
async function copyT(t) { // v39.2: true — текст в буфере. Телефон не дал доступ — пробуем старым способом через поле ввода; раньше отказ проходил молча
  try { await navigator.clipboard.writeText(t); return true } catch (_) {}
  try { const f = document.createElement('textarea'); f.value = t; f.style.cssText = 'position:fixed;left:0;top:0;opacity:0'; document.body.appendChild(f); f.select(); const ok = document.execCommand('copy'); f.remove(); return !!ok } catch (_) { return false } }
async function xpCopy() { const d = XP && XP.done; if (!d) return;
  if (await copyT(d.text)) { XP.show = 0; toast('Текст скопирован') }
  else { XP.show = 1; if (view == 'hx') hxView(); toast('Не удалось скопировать: выделите текст ниже') } }   // нет буфера или браузер не разрешил — показываем текст в поле
function xpDl() { const d = XP && XP.done; if (!d) return; const a = document.createElement('a'); a.href = URL.createObjectURL(d.blob); a.download = d.name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 4e4); toast('Файл сохранён в «Загрузки»') }
async function xpShare() { const d = XP && XP.done; if (!d) return;
  try { await navigator.share({ files: [new File([d.blob], d.name, { type: d.blob.type })], title: d.name }) } catch (e) { if (e && e.name == 'AbortError') return; xpDl() } }   // телефон не дал поделиться — просто скачиваем
// Доля скидки по позициям: сумма «со скидкой» по позициям в точности равна сумме заявки (метод наибольших остатков)
function xpAlloc(o) { const it = o.items || [], s = it.map(i => Math.round(nz(i.p) * nz(i.q))), S = s.reduce((a, b) => a + b, 0), T = Math.round(nz(o.sum));
  if (!(S > 0)) return s.map(() => 0); const raw = s.map(v => T * v / S), r = raw.map(Math.floor); let k = T - r.reduce((a, b) => a + b, 0);
  raw.map((v, i) => [v - r[i], i]).sort((p, q) => q[0] - p[0]).forEach(([, i]) => { if (k > 0) { r[i]++; k-- } }); return r }
// Листы книги. Ячейка: null — пусто; число или строка; { v, s } — со стилем (номера стилей — xlsxStyles: 1 шапка, 2 дата, 3 время, 4 сумма, 5/6/12 итог, 7 заголовок, 8 пояснение, 9 доля, 10 раздел)
function xpSheets(L, x) { const C = (v, s) => ({ v, s }), H = a => a.map(t => C(t, 1)), dd = t => C(Math.round(xSer(dayMs(t))), 2);
  const fromAs = L.some(o => o.as || (o.by && o.by != trOf(o))), oby = o => o.as ? me : o.by && o.by != trOf(o) ? o.by : '';
  const nIt = o => o.items && o.items.length ? o.items.length : Object.keys(o.cart || {}).length, shopK = o => o.h && o.h.sid || [o.h && o.h.s, o.h && o.h.c, o.h && o.h.a].join('|');
  // «Заявки»
  const h1 = ['№', 'Дата', 'Время', 'Торговый', ...(fromAs ? ['Оформил'] : []), 'Город', 'Магазин', 'Адрес', 'Поставка', 'Цены', 'Позиций', 'Скидка, %', 'Сумма, ₸'];
  const r1 = [H(h1)], tot = L.reduce((s, o) => s + nz(o.sum), 0);
  L.forEach((o, i) => { const h = o.h || {}, dv = xIso(h.d);
    r1.push([i + 1, dd(o.ts || 0), C(xTm(o.ts || 0), 3), trOf(o) || 'без торгового', ...(fromAs ? [oby(o)] : []), h.c || '', h.s || '', h.a || '', dv ? dd(dv) : h.d || '', o.m == 'vat' ? (o.rt ? 'с НДС, ретро' : 'с НДС') : 'без НДС', nIt(o), nz(o.disc) || null, C(nz(o.sum), 4)]) });
  const w1 = h1.length, fl1 = r1.length; r1.push([]);
  const t1 = Array.from({ length: w1 }, () => C('', 5)); t1[0] = C('Итого', 5); t1[1] = C(L.length + ' ' + plZ(L.length), 5); t1[w1 - 3] = C(L.reduce((s, o) => s + nIt(o), 0), 12); t1[w1 - 1] = C(tot, 6); r1.push(t1);
  // «Позиции»
  const h2 = ['№ заявки', 'Дата', 'Магазин', 'Город', 'Торговый', 'Товар', 'Граммовка', 'Ед.', 'Кол-во', 'Цена, ₸', 'Сумма, ₸', 'Со скидкой, ₸'], r2 = [H(h2)], prod = new Map(); let s2 = 0, s3 = 0;
  L.forEach((o, i) => { const h = o.h || {}, head = [i + 1, dd(o.ts || 0), h.s || '', h.c || '', trOf(o) || ''];
    if (!o.items || !o.items.length) { r2.push([...head, 'позиции не сохранены', '', '', null, null, null, C(nz(o.sum), 4)]); s3 += nz(o.sum); return }
    const al = xpAlloc(o); o.items.forEach((it, j) => { const sm = Math.round(nz(it.p) * nz(it.q)); s2 += sm; s3 += al[j];
      r2.push([...head, it.n || '', it.g || '', it.u || '', nz(it.q), C(nz(it.p), 4), C(sm, 4), C(al[j], 4)]);
      const k = [it.n, it.g, it.u].join('|'), z = prod.get(k) || { n: it.n || '', g: it.g || '', u: it.u || '', q: 0, s: 0 }; z.q += nz(it.q); z.s += al[j]; prod.set(k, z) }) });
  const fl2 = r2.length; r2.push([]); const t2 = Array.from({ length: h2.length }, () => C('', 5)); t2[0] = C('Итого', 5); t2[10] = C(s2, 6); t2[11] = C(s3, 6); r2.push(t2);
  r2.push([]); r2.push([C('«Со скидкой» — скидка заявки, разделённая между её позициями; итог по колонке равен сумме заявок.', 8)]);
  // «Итоги»
  const wF = x.mine ? (CFG.API_URL && me ? 'Торговый: ' + me : '') : x.tr ? 'Торговый: ' + x.tr : 'Торговые: все', at = xDs(Date.now()) + ' ' + new Date().toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' });   // файл уходит оператору — от третьего лица, без «мои» (решение владельца 03.11.2026)
  const r3 = [[C('Итоги', 7)], [C('Период: ' + xDs(x.a) + ' – ' + xDs(xLast(x)), 8)], ...(wF ? [[C(wF, 8)]] : []), [C(me ? 'Выгрузил: ' + me + ', ' + at : 'Выгружено: ' + at, 8)], [C('Удалённые заявки не входят', 8)]];
  const pend = L.filter(o => outbox.some(y => y.id == o.id)).length; if (pend) r3.push([C('Ещё не дошли до сервера (в файле есть): ' + pend, 8)]);
  const blk = (t, h, rows) => { r3.push([]); r3.push([C(t, 10)]); r3.push(H(h)); rows.forEach(r => r3.push(r)) };
  blk('Всего', ['Заявок', 'Сумма, ₸', 'Средний чек, ₸'], [[L.length, C(tot, 4), C(Math.round(tot / L.length), 4)]]);
  const byD = new Map(); L.forEach(o => { const d = dayMs(o.ts || 0), z = byD.get(d) || { n: 0, s: 0 }; z.n++; z.s += nz(o.sum); byD.set(d, z) });
  blk('По дням', ['Дата', 'Заявок', 'Сумма, ₸'], [...byD].map(([d, z]) => [dd(d), z.n, C(z.s, 4)]));
  const byT = new Map(); L.forEach(o => { const t = trOf(o) || 'без торгового', z = byT.get(t) || { n: 0, s: 0 }; z.n++; z.s += nz(o.sum); byT.set(t, z) });
  blk('По торговым', ['Торговый', 'Заявок', 'Сумма, ₸', 'Доля'], [...byT].sort((p, q) => q[1].s - p[1].s).map(([t, z]) => [t, z.n, C(z.s, 4), C(tot ? z.s / tot : 0, 9)]));
  const byS = new Map(); L.forEach(o => { const k = shopK(o), h = o.h || {}, z = byS.get(k) || { n: 0, s: 0 }; z.n++; z.s += nz(o.sum); z.t = o.ts || 0; z.nm = h.s || ''; z.c = h.c || ''; z.a = h.a || ''; byS.set(k, z) });   // название — из последней заявки (L по времени)
  blk('По магазинам', ['Магазин', 'Город', 'Адрес', 'Заявок', 'Сумма, ₸', 'Последняя заявка'], [...byS.values()].sort((p, q) => q.s - p.s).map(z => [z.nm, z.c, z.a, z.n, C(z.s, 4), dd(z.t)]));
  blk('По товарам', ['Товар', 'Граммовка', 'Ед.', 'Кол-во', 'Сумма со скидкой, ₸'], [...prod.values()].sort((p, q) => q.s - p.s).map(z => [z.n, z.g, z.u, Math.round(z.q * 1000) / 1000, C(z.s, 4)]));
  const W1 = [6, 12, 7, 16, ...(fromAs ? [16] : []), 16, 26, 26, 12, 10, 9, 10, 14];
  return [{ n: 'Заявки', w: W1, r: r1, fz: 1, fl: [w1, fl1] }, { n: 'Позиции', w: [9, 12, 26, 16, 16, 34, 11, 6, 9, 11, 12, 14], r: r2, fz: 1, fl: [h2.length, fl2] }, { n: 'Итоги', w: [32, 16, 22, 12, 18, 18], r: r3 }] }
// Книга .xlsx: XML-части → zip без сжатия (метод 0). Проверено разбором в openpyxl и LibreOffice (37.11)
const xEsc = s => String(s).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F￾￿]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const xCol = i => { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26) } return s };
const xlsxStyles = () => '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
  + '<numFmts count="3"><numFmt numFmtId="164" formatCode="dd.mm.yyyy"/><numFmt numFmtId="165" formatCode="hh:mm"/><numFmt numFmtId="166" formatCode="#,##0"/></numFmts>'
  + '<fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="14"/><name val="Calibri"/></font><font><i/><sz val="10"/><color rgb="FF6B6B6B"/><name val="Calibri"/></font></fonts>'
  + '<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEDEDED"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFF2CC"/><bgColor indexed="64"/></patternFill></fill></fills>'
  + '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color rgb="FF9E9E9E"/></bottom><diagonal/></border></borders>'
  + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="13">'
  + '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
  + '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>'
  + '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="center"/></xf>'
  + '<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="center"/></xf>'
  + '<xf numFmtId="166" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>'
  + '<xf numFmtId="0" fontId="1" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1"/>'
  + '<xf numFmtId="166" fontId="1" fillId="3" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"/>'
  + '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>'
  + '<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/>'
  + '<xf numFmtId="9" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>'
  + '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>'
  + '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
  + '<xf numFmtId="166" fontId="1" fillId="3" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"/>'
  + '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
function xlsxParts(sheets) { const ss = [], si = new Map(), sx = s => { s = String(s); if (!si.has(s)) { si.set(s, ss.length); ss.push(s) } return si.get(s) };
  const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"', X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const ws = sheets.map((sh, k) => { const rows = sh.r.map((r, i) => '<row r="' + (i + 1) + '">' + r.map((c, j) => { if (c == null) return ''; const o = typeof c == 'object' ? c : { v: c }, ref = xCol(j) + (i + 1), st = o.s ? ' s="' + o.s + '"' : '';
      if (typeof o.v == 'number') return Number.isFinite(o.v) ? '<c r="' + ref + '"' + st + '><v>' + o.v + '</v></c>' : '';
      if (o.v == null || o.v === '') return o.s ? '<c r="' + ref + '"' + st + '/>' : '';
      return '<c r="' + ref + '"' + st + ' t="s"><v>' + sx(o.v) + '</v></c>' }).join('') + '</row>').join('');
    const view = '<sheetViews><sheetView workbookViewId="0"' + (k ? '' : ' tabSelected="1"') + '>' + (sh.fz ? '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/>' : '') + '</sheetView></sheetViews>';
    return X + '<worksheet ' + NS + '>' + view + '<sheetFormatPr defaultRowHeight="15"/><cols>' + sh.w.map((w, j) => '<col min="' + (j + 1) + '" max="' + (j + 1) + '" width="' + w + '" customWidth="1"/>').join('') + '</cols><sheetData>' + rows + '</sheetData>'
      + (sh.fl ? '<autoFilter ref="A1:' + xCol(sh.fl[0] - 1) + sh.fl[1] + '"/>' : '') + '</worksheet>' });
  const dn = sheets.map((sh, k) => sh.fl ? '<definedName name="_xlnm._FilterDatabase" localSheetId="' + k + '" hidden="1">\'' + xEsc(sh.n) + '\'!$A$1:$' + xCol(sh.fl[0] - 1) + '$' + sh.fl[1] + '</definedName>' : '').join('');
  const P = { '[Content_Types].xml': X + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
      + sheets.map((s, k) => '<Override PartName="/xl/worksheets/sheet' + (k + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')
      + '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/></Types>',
    '_rels/.rels': X + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/workbook.xml': X + '<workbook ' + NS + '><bookViews><workbookView activeTab="0"/></bookViews><sheets>' + sheets.map((s, k) => '<sheet name="' + xEsc(s.n) + '" sheetId="' + (k + 1) + '" r:id="rId' + (k + 1) + '"/>').join('') + '</sheets>' + (dn ? '<definedNames>' + dn + '</definedNames>' : '') + '</workbook>',
    'xl/_rels/workbook.xml.rels': X + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + sheets.map((s, k) => '<Relationship Id="rId' + (k + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (k + 1) + '.xml"/>').join('')
      + '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId' + (sheets.length + 2) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/></Relationships>',
    'xl/styles.xml': xlsxStyles() };
  ws.forEach((x, k) => { P['xl/worksheets/sheet' + (k + 1) + '.xml'] = x });
  P['xl/sharedStrings.xml'] = X + '<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="' + ss.length + '" uniqueCount="' + ss.length + '">' + ss.map(s => '<si><t xml:space="preserve">' + xEsc(s) + '</t></si>').join('') + '</sst>';
  return P }
let xCrcT = null;
function xCrc(b) { if (!xCrcT) { xCrcT = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; xCrcT[n] = c >>> 0 } }
  let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = xCrcT[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0 }
function xZip(files) { // zip без сжатия: локальные заголовки + данные, центральный каталог, конец каталога
  const te = new TextEncoder(), loc = [], cen = []; let off = 0;
  Object.keys(files).forEach(nm => { const n = te.encode(nm), d = te.encode(files[nm]), crc = xCrc(d), h = new DataView(new ArrayBuffer(30)), c = new DataView(new ArrayBuffer(46));
    [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x0800, 2], [8, 0, 2], [10, 0, 2], [12, 0x21, 2], [14, crc, 4], [18, d.length, 4], [22, d.length, 4], [26, n.length, 2], [28, 0, 2]].forEach(([p, v, s]) => s == 4 ? h.setUint32(p, v, true) : h.setUint16(p, v, true));
    [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x0800, 2], [10, 0, 2], [12, 0, 2], [14, 0x21, 2], [16, crc, 4], [20, d.length, 4], [24, d.length, 4], [28, n.length, 2], [30, 0, 2], [32, 0, 2], [34, 0, 2], [36, 0, 2], [38, 0, 4], [42, off, 4]].forEach(([p, v, s]) => s == 4 ? c.setUint32(p, v, true) : c.setUint16(p, v, true));
    loc.push(new Uint8Array(h.buffer), n, d); cen.push(new Uint8Array(c.buffer), n); off += 30 + n.length + d.length });
  const cs = cen.reduce((s, x) => s + x.length, 0), e = new DataView(new ArrayBuffer(22)), k = Object.keys(files).length;
  [[0, 0x06054b50, 4], [4, 0, 2], [6, 0, 2], [8, k, 2], [10, k, 2], [12, cs, 4], [16, off, 4], [20, 0, 2]].forEach(([p, v, s]) => s == 4 ? e.setUint32(p, v, true) : e.setUint16(p, v, true));
  return [...loc, ...cen, new Uint8Array(e.buffer)] }
const xlsxBlob = sheets => new Blob(xZip(xlsxParts(sheets)), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
// Резервная копия данных этого устройства (черновики, избранное, очередь отправки, настройки) — для нового телефона и переезда на другой хостинг.
// Токена входа, роли и пароля в ней нет (ключей tok и role нет в списке BAK): на новом устройстве нужно войти заново
const BAK = ['cart', 'disc', 'hdr', 'set', 'me', 'fav', 'drafts', 'hist', 'outbox', 'shopq', 'visq', 'delq', 'eo', 'eit', 'msw', 'rw', 'rd', 'vatp', 'geono'];   // vatp — режим цен магазинов (v30); вид приложения (ui) не переносится: он под конкретный телефон
function exportBackup() {
  const d = { app: 'alibaba', ver: VER, at: new Date().toISOString(), data: {} }; BAK.forEach(k => { const v = LS(k); if (v != null) d.data[k] = v });
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(d)], { type: 'application/json' })); a.download = 'alibaba-backup-' + today() + '.json';
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 1500) }
function importBackup(f) {
  if (!f) return; const r = new FileReader();
  r.onload = async () => { let d; try { d = JSON.parse(r.result) } catch (e) { return say('Файл повреждён: это не резервная копия') }
    if (!d || d.app != 'alibaba' || !d.data) return say('Это не файл резервной копии «Али-Баба»');
    const x = d.data, fm = typeof x.me == 'string' ? x.me : '', other = !!(fm && me && norm(fm) != norm(me));   // очередь из файла принадлежит профилю, под которым её записали
    if (!await ask('Загрузить данные из файла (копия от ' + String(d.at || '').slice(0, 10) + (fm ? ', профиль «' + fm + '»' : '') + ')?\nЧерновики, избранное, дни маршрута и режимы цен магазинов будут объединены с текущими, настройки заменены.' + (other ? '\nОчередь отправки из файла загружена НЕ будет: она записана под другим профилем.' : '\nОчередь отправки будет объединена с текущей.'))) return;
    const arr = v => Array.isArray(v) ? v : [], mg = (k, key) => { const m = new Map(); [...arr(LS(k)), ...arr(x[k])].filter(e => e != null).forEach((e, i) => m.set(key ? e[key] : JSON.stringify(e), e)); LS(k, [...m.values()]) };
    mg('fav'); mg('drafts'); mg('hist', 'id'); if (!other) { mg('shopq'); mg('visq'); mg('delq', 'id'); mg('outbox', 'id') }
    if (x.set) LS('set', x.set); if (!me && fm) LS('me', fm); if (!lines().length && x.cart) { LS('cart', x.cart); LS('disc', x.disc || 0); LS('hdr', x.hdr || H); LS('eo', x.eo || ''); LS('eit', x.eit || null); LS('msw', x.msw || '') }
    const om = (k) => { const o = v => v && typeof v == 'object' && !Array.isArray(v) ? v : null, f = o(x[k]); if (f) LS(k, { ...(o(LS(k)) || {}), ...f }) };   // маршрут и режимы цен магазинов: объединяем, при совпадении — как в файле
    om('rw'); om('rd'); om('vatp');
    say('Данные загружены. Приложение перезапустится.'); leaving = true; location.reload() };
  r.readAsText(f) }
document.addEventListener('change', e => { if (e.target.id == 'dp' && e.target.value) { const [y, m, d] = e.target.value.split('-').map(Number); histDay = new Date(y, m - 1, d).getTime(); histView() } });   // выбор дня в календаре
$('#sl').addEventListener('pointerdown', e => e.preventDefault());   // не терять фокус поля при тапе по списку
document.addEventListener('click', e => { if (!e.target.closest('.cb')) $('#sl').hidden = true });
document.addEventListener('click', e => { const t = e.target; if (t.matches && t.matches('input[type=date]') && t.showPicker) { try { t.showPicker() } catch (_) {} } });   // на ноутбуке календарь открывается по клику на поле, а не только по значку
document.addEventListener('visibilitychange', () => { if (document.hidden) waBlur = true; else if (winOk()) { checkPending(); dayRoll(); verNow(); sync() } });
window.addEventListener('blur', () => { waBlur = true });   // v32: WhatsApp в плавающем окне забрал фокус — страница при этом видна
window.addEventListener('focus', () => { if (!waT) checkPending() });   // вернулись из плавающего окна — вопрос «Отправлено?»
window.addEventListener('storage', e => { if (e.key == 'win') { winOk(); return } if (winOff || (e.key != 'tok' && e.key != 'me')) return;   // в другой вкладке вошли, вышли или сменили профиль. Память у вкладок общая, поэтому эта вкладка перечитывает состояние целиком
  const t = LS('tok'), m = String(LS('me') || ''); if ((typeof t == 'string' ? t : '') === tok && m === me) return; leaving = true; location.reload() });
window.addEventListener('online', () => sync()); window.addEventListener('offline', () => { syncErr = true; syncStatus(); if (view == 'shopc' && cSh) drawFeed(cSh) });
$('#sy').addEventListener('click', () => CFG.API_URL && !tok ? authView() : sync());
/* ============ v33. ЗАГРУЗОЧНЫЙ ЭКРАН (DECISIONS п. 46): если прайс уже сохранён — сеть не ждём; показываем не меньше 0,8 с, чтобы не мигал ============ */
const SPL0 = Date.now(), plE = n => n % 10 == 1 && n % 100 != 11 ? '' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'а' : 'ов';   // окончание: товар / товара / товаров
function splStep(n, st, txt) { const e = $('#sp' + n); e.className = st; const m = e.querySelector ? e.querySelector('em') : null; if (m) m.textContent = txt || '' }
function splHide() { const el = $('#splash'); if (el.hidden) return; mk('ab-splash'); setTimeout(() => { el.classList.add('out'); setTimeout(() => { el.hidden = true }, 260) }, Math.max(0, 800 - (Date.now() - SPL0))) }
async function splash() {
  try { window.__splOwn = true } catch (_) {}   // запасной таймер в index.html больше не нужен
  $('#spv').textContent = 'Версия ' + VER; $('#splash').classList.remove('off'); $('#spo').hidden = true;
  const ent = !CFG.API_URL || !!tok; $('#sp2').hidden = !ent; $('#sp3').hidden = !ent;   // без входа магазинов и заявок на устройстве нет
  if (ent) { splStep(2, 'ok', base.length ? base.length + ' магазин' + plE(base.length) : ''); splStep(3, 'ok') }
  if (!CFG.SHEET_CSV || Array.isArray(LS('prod2'))) { const n = toProducts(LS('prod2') || [[], ...DEMO]).length; splStep(1, 'ok', n + ' товар' + plE(n)); return splHide() }
  splStep(1, 'on', 'загружаю…'); const err = await prodP;   // первый запуск: прайса на телефоне ещё нет
  if (!err) { splStep(1, 'ok', P.length + ' товар' + plE(P.length)); return splHide() }
  const on = navigator.onLine; $('#splash').classList.add('off'); $('#spo').hidden = false;
  $('#spot').textContent = on ? 'Прайс не загрузился' : 'Нет интернета';
  $('#spom').textContent = on ? 'Причина: ' + err + '.' : 'Для первого запуска нужен интернет: прайс ещё не сохранён на этом телефоне. Дальше приложение работает и без связи.';
}
drawSeg(); drawCv(); fill(); shops(); draftBadge(); syncStatus(); let prodP = load(); splash(); checkPending();
if (CFG.API_URL && !tok) { authNeed = true; syncStatus(); if (!LS('pending')) authView('login') } else { sync(); if (!LS('pending') && !Object.keys(cart).length && !eo) goHome() }   // старт — с маршрута; если в корзине есть товары — с заявки (корзину смотрим по сохранённым позициям: прайс к этому моменту ещё грузится)   // без входа к базе не обращаемся; каталог и корзина работают и так
/* v39.2. Обновление версии. Service worker отдаёт файлы сайта из своего кэша одним набором и не ждёт сеть при запуске; новую версию он целиком скачивает в фоне и присылает её номер.
   Приложение перезапускается само, только если ничего не начато и открыт обычный раздел: сразу после запуска или при возврате. Иначе новая версия откроется при следующем запуске */
let newVer = '', verAt = 0;
const verIdle = () => ['', 'shops', 'hist', 'more'].includes(view) && !lines().length && !eo && !LS('pending') && !dlgDone && !selMode && !syncing && !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '');
function verNow() { if (!('serviceWorker' in navigator)) return; if (newVer && newVer != VER) { if (verIdle()) { leaving = true; location.reload() } return }
  if (Date.now() - verAt > 18e5 && navigator.serviceWorker.getRegistration) { verAt = Date.now(); navigator.serviceWorker.getRegistration().then(r => r && r.update()).catch(() => {}) } }   // приложение не закрывали — раз в полчаса при возврате спрашиваем, нет ли новой версии
if ('serviceWorker' in navigator) { if (navigator.serviceWorker.addEventListener) navigator.serviceWorker.addEventListener('message', e => { const v = e.data && e.data.ver; if (!v || String(v) == VER) return; newVer = String(v);
    const go = n => { if (n > 20) return; if (verIdle()) verNow(); else { const t = setTimeout(() => go(n + 1), 1000); if (t && t.unref) t.unref() } }; if (Date.now() - SPL0 < 15000 || document.hidden) go(0) });   // только что запустили (или приложение свёрнуто): ждём до 20 с, пока закончится синхронизация
  verAt = Date.now(); navigator.serviceWorker.register('sw.js').catch(() => {}) }
function diagLoad(then) { // v36.5: ВРЕМЕННАЯ диагностика грузится отдельным файлом и только если включена в «Настройках»; пока выключена — на работу приложения не влияет
  if (window.DIAG) return then && then(); const s = document.createElement('script'); s.src = 'diag.js?v=' + VER; s.onload = () => then && then(); s.onerror = () => toast('Диагностика не загрузилась (нужен интернет)'); document.head.appendChild(s) }
if (LS('diag')) diagLoad();
