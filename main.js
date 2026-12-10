const { app, BrowserWindow, session, desktopCapturer, shell, Menu, Notification, protocol, net } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

// === ADDRESS OF THE SITE ===
const SITE = 'https://writingbyhermano.pavelpodkayfom1.workers.dev';
const HOST = new URL(SITE).host;
const MIN_SPLASH = 2800; // ms the logo animation stays on screen

app.setAppUserModelId('com.writo.desktop');
// prevents black window when it is partly covered (Windows)
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');

if (!app.requestSingleInstanceLock()) { app.quit(); }

let win = null;
let splash = null;
const t0 = Date.now();
let revealed = false;
let updNote = null; // keeps the "update ready" notification alive until it is clicked

// === SHARP BACKGROUND PICTURES ===
// Real high-resolution photos (Unsplash). The app downloads them once on first start,
// keeps them in the user data folder and shows them instead of the blurry site pictures.
// If the download fails nothing changes: the site pictures stay.
protocol.registerSchemesAsPrivileged([
  { scheme: 'writo', privileges: { standard: true, secure: true, supportFetchAPI: true, bypassCSP: true } }
]);
const PICS = {
  'hall.jpg': 'https://images.unsplash.com/photo-1639133037499-31d957fad7fd?w=2600&q=92&fm=jpg&fit=crop',
  'bigben.jpg': 'https://images.unsplash.com/photo-1582332766571-17ee0568025d?w=2200&q=92&fm=jpg&fit=crop'
};
const PIC_CSS =
  '.qsb{content:url(writo://p/bigben.jpg)!important;object-fit:cover!important;object-position:50% 30%!important;mix-blend-mode:normal!important;opacity:1!important;filter:none!important}' +
  ':root[data-th=light] .hbgimg{display:block!important;content:url(writo://p/hall.jpg)!important;position:fixed!important;top:0!important;left:290px!important;right:auto!important;bottom:auto!important;width:calc(100vw - 290px)!important;height:100vh!important;max-width:none!important;max-height:none!important;transform:none!important;border-radius:0!important;object-fit:cover!important;object-position:60% 25%!important;mix-blend-mode:multiply;opacity:.8!important;filter:grayscale(.35) sepia(.25) contrast(1.05);pointer-events:none;' +
  '-webkit-mask-image:linear-gradient(90deg,transparent 12%,rgba(0,0,0,.55) 42%,#000 72%),linear-gradient(180deg,#000 35%,transparent 92%);-webkit-mask-composite:source-in;mask-image:linear-gradient(90deg,transparent 12%,rgba(0,0,0,.55) 42%,#000 72%),linear-gradient(180deg,#000 35%,transparent 92%);mask-composite:intersect}';
const SB_CSS =
  /* dark theme: the W is drawn as a big image; make it the same size as the light-theme W so the menu starts at the same height */
  ':root:not([data-th=light]) body.app .sb .sblogo img{display:block!important;width:78px!important;height:58px!important;margin:-8px auto -6px!important;object-fit:contain!important}' +
  /* light theme: only ONE logo (the brown W). Hide the silver image and the picture at the bottom of the sidebar */
  ':root[data-th=light] body.app .sb .sblogo img{display:none!important}' +
  ':root[data-th=light] body.app .sb{background-image:none!important}' +
  ':root[data-th=light] body.app .sb::before,:root[data-th=light] body.app .sb::after,:root[data-th=light] body.app .sb>img,:root[data-th=light] body.app .sb [class*=sbimg],:root[data-th=light] body.app .sb [class*=sbbg],:root[data-th=light] body.app .sb [class*=sbpic],:root[data-th=light] body.app .sb [class*=mount],:root[data-th=light] body.app .sb [class*=bgimg]{display:none!important;background-image:none!important}' +
  'body.app .sb .sblogo svg,body.app .sb .sblogo .fe{background:none!important;box-shadow:none!important;border:0!important;border-radius:0!important;outline:0!important}';
let picsReady = false;
const picDir = () => path.join(app.getPath('userData'), 'pics-v2');

async function fetchPics() {
  const dir = picDir();
  try { fs.mkdirSync(dir, { recursive: true }); } catch (e) { return false; }
  let ok = true;
  for (const name of Object.keys(PICS)) {
    const f = path.join(dir, name);
    try { if (fs.statSync(f).size > 50000) continue; } catch (e) { /* not downloaded yet */ }
    try {
      const r = await net.fetch(PICS[name]);
      if (!r.ok) throw new Error('http ' + r.status);
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length < 50000) throw new Error('too small');
      fs.writeFileSync(f, buf);
    } catch (e) { ok = false; }
  }
  return ok;
}

function applyPics() {
  if (!win || win.isDestroyed()) return;
  win.webContents.insertCSS(SB_CSS).catch(() => {});
  try { win.webContents.insertCSS(fs.readFileSync(path.join(__dirname, 'room.css'), 'utf8')).catch(() => {}); } catch (e) { /* ignore */ }
  if (picsReady) win.webContents.insertCSS(PIC_CSS).catch(() => {});
}

function setupPics() {
  protocol.handle('writo', (req) => {
    const name = path.basename(new URL(req.url).pathname);
    if (!PICS[name]) return new Response('', { status: 404 });
    return net.fetch(pathToFileURL(path.join(picDir(), name)).toString());
  });
  fetchPics().then((ok) => { picsReady = ok; applyPics(); }).catch(() => {});
}

// === "WHAT'S NEW" CARD ===
// Shown once, the first time the app is opened after an update. Texts live in whatsnew.json
// (edit that file for every release). Start the app with --whatsnew to see it any time.
const stateFile = () => path.join(app.getPath('userData'), 'state.json');
function readState() { try { return JSON.parse(fs.readFileSync(stateFile(), 'utf8')); } catch (e) { return {}; } }
function writeState(o) { try { fs.writeFileSync(stateFile(), JSON.stringify(o)); } catch (e) { /* ignore */ } }

function maybeShowWhatsNew() {
  const cur = app.getVersion();
  const st = readState();
  const force = process.argv.includes('--whatsnew');
  const updated = st.lastVersion && st.lastVersion !== cur;
  if (st.lastVersion !== cur) writeState(Object.assign({}, st, { lastVersion: cur }));
  if (!updated && !force) return;
  let data;
  try { data = JSON.parse(fs.readFileSync(path.join(__dirname, 'whatsnew.json'), 'utf8')); } catch (e) { return; }
  data.version = cur;
  const js = '(' + WN_UI.toString() + ')(' + JSON.stringify(data) + ',' + JSON.stringify(WN_LOGO) + ')';
  setTimeout(() => { if (win && !win.isDestroyed()) win.webContents.executeJavaScript(js).catch(() => {}); }, MIN_SPLASH + 1200);
}

const WN_LOGO = 'M99.5 1.3L97.2 0L84.4 0.8L82.4 2.5L69.8 30.2L67.1 33.9L64.6 32.7L55.5 14.8L52.5 11.3L50.5 10.6L37.7 10.6L35.4 11.3L34.4 14.8L40.2 28.1L34.2 40.7L32.2 42.5L30.7 42.2L28.1 38.9L21.4 23.4L13.6 9.5L10.6 8L2.8 11.8L0 15.8L0.5 20.4L5.5 31.9L14.8 49.2L19.1 60.1L18.1 62.8L9.3 70.4L8.8 74.1L12.8 74.9L34.7 71.1L38.2 66.8L47 48.5L48.7 47L51.8 49.7L61.1 68.3L64.1 70.4L67.3 70.4L70.6 68.8L75.1 61.6L77.4 54.8L94.5 19.1L99.7 4.3Z';

// runs inside the page; everything is drawn inside a shadow root so site styles cannot break it
// Liquid Glass look: frosted translucent card, specular highlight, colourful sticker icons
function WN_UI(data, logo) {
  if (document.getElementById('writo-wn')) return;
  var saved = ''; try { saved = localStorage.getItem('lang') || ''; } catch (e) { /* ignore */ }
  var lang = (saved || document.documentElement.lang || navigator.language || 'ru').slice(0, 2).toLowerCase();
  if (['ru', 'en', 'uz'].indexOf(lang) < 0) lang = 'ru';
  var tr = function (o) { return (o && (o[lang] || o.en || o.ru)) || ''; };
  var light = document.documentElement.getAttribute('data-th') === 'light';
  var host = document.createElement('div');
  host.id = 'writo-wn';
  host.style.cssText = 'position:fixed;inset:0;z-index:2147483647';
  var root = host.attachShadow({ mode: 'open' });
  var c = light
    ? { bg: 'rgba(70,52,28,.30)', glass: 'rgba(255,252,244,.52)', fg: '#241b10', mu: '#5d4e38', edge: 'rgba(255,255,255,.85)', edge2: 'rgba(120,95,55,.25)', row: 'rgba(255,255,255,.45)', btn: 'linear-gradient(180deg,#2b241c,#0f0c09)', btnf: '#fff', logo: '#5a4630', o1: '#ffb36b', o2: '#7fb5ff', o3: '#ff8fb1' }
    : { bg: 'rgba(4,4,10,.55)', glass: 'rgba(40,40,56,.42)', fg: '#f6f3ec', mu: '#b4b0a6', edge: 'rgba(255,255,255,.38)', edge2: 'rgba(255,255,255,.08)', row: 'rgba(255,255,255,.08)', btn: 'linear-gradient(180deg,#fbf8f0,#d9d3c2)', btnf: '#14110c', logo: '#f1ead7', o1: '#ff8a4c', o2: '#5b8cff', o3: '#ff5fa2' };
  var pal = [['#ffb199', '#ff6a88'], ['#a1c4fd', '#6f7bff'], ['#ffe08a', '#ff9552'], ['#8ef0c0', '#2fb9a6']];
  var css = '*{box-sizing:border-box}' +
    '.bg{position:absolute;inset:0;background:' + c.bg + ';backdrop-filter:blur(14px) saturate(140%);-webkit-backdrop-filter:blur(14px) saturate(140%);animation:f .4s ease;overflow:hidden}' +
    '.o{position:absolute;border-radius:50%;filter:blur(70px);opacity:.55;animation:d 9s ease-in-out infinite alternate}' +
    '.o1{width:360px;height:360px;left:calc(50% - 330px);top:calc(50% - 260px);background:' + c.o1 + '}' +
    '.o2{width:380px;height:380px;left:calc(50% - 40px);top:calc(50% - 120px);background:' + c.o2 + ';animation-delay:-3s}' +
    '.o3{width:300px;height:300px;left:calc(50% - 150px);top:calc(50% + 40px);background:' + c.o3 + ';animation-delay:-6s}' +
    '.wrap{position:absolute;left:50%;top:50%;width:min(500px,92vw);transform:translate(-50%,-50%);animation:p .6s cubic-bezier(.2,.9,.25,1.15)}' +
    '.card{position:relative;max-height:86vh;overflow:auto;padding:34px 28px 24px;border-radius:32px;color:' + c.fg + ';font-family:Inter,system-ui,Segoe UI,Arial,sans-serif;' +
    'background:linear-gradient(145deg,' + c.glass + ',rgba(255,255,255,.06));backdrop-filter:blur(30px) saturate(190%);-webkit-backdrop-filter:blur(30px) saturate(190%);' +
    'border:1px solid ' + c.edge2 + ';box-shadow:inset 0 1.5px 0 ' + c.edge + ',inset 0 -1px 0 ' + c.edge2 + ',inset 1.5px 0 0 rgba(255,255,255,.18),0 30px 80px rgba(0,0,0,.35),0 4px 18px rgba(0,0,0,.18);scrollbar-width:none}' +
    '.card::-webkit-scrollbar{display:none}' +
    '.card::before{content:"";position:absolute;left:-30%;top:-60%;width:90%;height:120%;pointer-events:none;background:radial-gradient(closest-side,rgba(255,255,255,.35),transparent 70%);transform:rotate(-18deg)}' +
    '.card::after{content:"";position:absolute;top:0;bottom:0;width:60px;left:-90px;pointer-events:none;background:linear-gradient(100deg,transparent,rgba(255,255,255,.35),transparent);animation:s 5.5s ease-in-out 1.1s infinite}' +
    '.card>*{position:relative}' +
    '.lg{display:flex;justify-content:center;margin-bottom:12px;filter:drop-shadow(0 6px 10px rgba(0,0,0,.25))}' +
    'h2{margin:0;text-align:center;font-size:27px;font-weight:700;letter-spacing:-.015em}' +
    '.v{display:block;width:max-content;margin:11px auto 22px;padding:5px 15px;border-radius:99px;font-size:12.5px;font-weight:600;letter-spacing:.04em;color:' + c.fg + ';' +
    'background:rgba(255,255,255,.22);border:1px solid ' + c.edge2 + ';box-shadow:inset 0 1px 0 ' + c.edge + '}' +
    '.it{display:flex;gap:15px;align-items:center;padding:13px 15px;margin-bottom:11px;border-radius:20px;background:' + c.row + ';border:1px solid ' + c.edge2 + ';box-shadow:inset 0 1px 0 ' + c.edge + ';animation:u .55s cubic-bezier(.2,.9,.3,1.1) both}' +
    '.st{flex:none;width:52px;height:52px;display:flex;align-items:center;justify-content:center;font-size:27px;border-radius:17px;border:3px solid #fff;' +
    'box-shadow:0 6px 14px rgba(0,0,0,.28),inset 0 -6px 10px rgba(0,0,0,.12),inset 0 3px 6px rgba(255,255,255,.55);text-shadow:0 2px 4px rgba(0,0,0,.25)}' +
    '.t{font-weight:650;font-size:15px;margin-bottom:3px}.d{font-size:13.5px;line-height:1.45;color:' + c.mu + '}' +
    'button{display:block;width:100%;margin-top:18px;padding:15px;border:0;border-radius:99px;background:' + c.btn + ';color:' + c.btnf + ';font-size:15px;font-weight:650;cursor:pointer;font-family:inherit;' +
    'box-shadow:inset 0 1.5px 0 rgba(255,255,255,.55),0 10px 24px rgba(0,0,0,.3);transition:transform .15s,filter .15s}' +
    'button:hover{transform:translateY(-1px);filter:brightness(1.08)}button:active{transform:scale(.98)}' +
    '.fs{position:absolute;font-size:44px;line-height:1;pointer-events:none;z-index:2;filter:drop-shadow(0 6px 8px rgba(0,0,0,.3));' +
    'text-shadow:2px 0 #fff,-2px 0 #fff,0 2px #fff,0 -2px #fff,2px 2px #fff,-2px -2px #fff,2px -2px #fff,-2px 2px #fff;animation:fl 4.5s ease-in-out infinite alternate}' +
    '.f1{left:-16px;top:-18px;transform:rotate(-16deg)}.f2{right:-12px;top:-14px;font-size:40px;transform:rotate(14deg);animation-delay:-1.5s}' +
    '.f3{right:-18px;bottom:36px;font-size:42px;transform:rotate(10deg);animation-delay:-3s}' +
    '.out .wrap{transition:.32s;opacity:0;transform:translate(-50%,-46%) scale(.95)}.out .bg{transition:.32s;opacity:0}' +
    '@keyframes f{from{opacity:0}}@keyframes p{from{opacity:0;transform:translate(-50%,-42%) scale(.9)}}@keyframes u{from{opacity:0;transform:translateY(14px) scale(.97)}}' +
    '@keyframes d{to{transform:translate(40px,-30px) scale(1.15)}}@keyframes s{0%,55%{left:-90px}100%{left:110%}}@keyframes fl{to{translate:0 -8px}}';
  root.innerHTML = '<style>' + css + '</style><div id="w"><div class="bg"><i class="o o1"></i><i class="o o2"></i><i class="o o3"></i></div>' +
    '<div class="wrap"><span class="fs f1">🎉</span><span class="fs f2">✨</span><span class="fs f3">🚀</span>' +
    '<div class="card"><div class="lg"><svg width="66" height="50" viewBox="-4 -4 108 84"><path d="' + logo + '" fill="' + c.logo + '"/></svg></div>' +
    '<h2></h2><span class="v"></span><div id="l"></div><button></button></div></div></div>';
  var q = function (sel) { return root.querySelector(sel); };
  q('h2').textContent = tr(data.title);
  q('.v').textContent = 'v' + data.version;
  q('button').textContent = tr(data.button);
  var list = q('#l');
  (data.items || []).forEach(function (it, i) {
    var g = it.color || pal[i % pal.length];
    var r = document.createElement('div'); r.className = 'it'; r.style.animationDelay = (0.3 + i * 0.13) + 's';
    var a = document.createElement('div'); a.className = 'st'; a.textContent = it.icon || '⭐';
    a.style.background = 'linear-gradient(145deg,' + g[0] + ',' + g[1] + ')';
    a.style.transform = 'rotate(' + (i % 2 ? 5 : -5) + 'deg)';
    var b = document.createElement('div');
    var t = document.createElement('div'); t.className = 't'; t.textContent = tr(it.t);
    var d = document.createElement('div'); d.className = 'd'; d.textContent = tr(it.d);
    b.appendChild(t); b.appendChild(d); r.appendChild(a); r.appendChild(b); list.appendChild(r);
  });
  var onKey = function (e) { if (e.key === 'Escape' || e.key === 'Enter') close(); };
  var close = function () {
    q('#w').classList.add('out');
    document.removeEventListener('keydown', onKey);
    setTimeout(function () { host.remove(); }, 340);
  };
  document.addEventListener('keydown', onKey);
  q('button').onclick = close;
  q('.bg').onclick = close;
  document.body.appendChild(host);
}

function openOutside(url) {
  try {
    const u = new URL(url);
    if (['http:', 'https:', 'tg:', 'mailto:'].includes(u.protocol)) shell.openExternal(url);
  } catch (e) { /* ignore */ }
}

function makeSplash() {
  splash = new BrowserWindow({
    width: 440, height: 440, frame: false, transparent: true, resizable: false,
    show: false, alwaysOnTop: true, skipTaskbar: true, hasShadow: false,
    backgroundColor: '#00000000',
    webPreferences: { sandbox: true, contextIsolation: true }
  });
  splash.loadFile(path.join(__dirname, 'splash.html'));
  splash.once('ready-to-show', () => { if (splash) splash.show(); });
  splash.on('closed', () => { splash = null; });
}

function closeSplash() {
  if (!splash) return;
  const s = splash;
  s.webContents.executeJavaScript("document.body.classList.add('out')").catch(() => {});
  setTimeout(() => { try { s.destroy(); } catch (e) { /* ignore */ } }, 550);
}

function reveal() {
  if (revealed || !win) return;
  revealed = true;
  const wait = Math.max(0, MIN_SPLASH - (Date.now() - t0));
  setTimeout(() => {
    if (!win) return;
    win.show();
    win.focus();
    closeSplash();
  }, wait);
}

function createMain() {
  win = new BrowserWindow({
    width: 1400, height: 900, minWidth: 1000, minHeight: 640,
    backgroundColor: '#07070c', title: 'Writo', autoHideMenuBar: true, show: false,
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, sandbox: true, backgroundThrottling: false
    }
  });
  Menu.setApplicationMenu(null);
  win.loadURL(SITE);

  // links to Telegram and other sites open outside the app (browser / Telegram app)
  win.webContents.setWindowOpenHandler(({ url }) => {
    let u;
    try { u = new URL(url); } catch (e) { return { action: 'deny' }; }
    if (u.host === HOST) return { action: 'allow' };
    openOutside(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    let u;
    try { u = new URL(url); } catch (err) { return; }
    if (u.protocol === 'data:' || u.protocol === 'file:') return;
    if (u.host !== HOST) { e.preventDefault(); openOutside(url); }
  });

  win.webContents.on('dom-ready', applyPics);
  win.webContents.once('did-finish-load', () => setTimeout(reveal, 700));
  setTimeout(reveal, 9000); // never stay hidden

  win.webContents.on('did-fail-load', (e, code, desc, url, isMain) => {
    if (!isMain || code === -3) return;
    const html = '<body style="margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:#07070c;color:#fff;font-family:system-ui;text-align:center"><div><h2>Нет соединения</h2><p style="opacity:.7">Проверь интернет и нажми кнопку</p><button onclick="location.href=\'' + SITE + '\'" style="padding:12px 26px;border-radius:99px;border:0;font-size:16px;cursor:pointer">Повторить</button></div></body>';
    win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
    reveal();
  });
  win.webContents.on('render-process-gone', () => { if (win) win.loadURL(SITE); });
  win.on('closed', () => { win = null; });
}

// === AUTO-UPDATE (Windows) ===
// New versions are taken from GitHub Releases (see README). The site itself needs no update:
// it is always loaded live. This only updates the app shell (the .exe).
function setupUpdates() {
  if (!app.isPackaged || process.platform !== 'win32') return;
  let autoUpdater;
  try { autoUpdater = require('electron-updater').autoUpdater; } catch (e) { return; }
  autoUpdater.logger = null;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true; // installs silently when the app is closed
  autoUpdater.on('error', () => { /* no internet or no release yet - just try again later */ });
  autoUpdater.on('update-downloaded', (info) => {
    try {
      updNote = new Notification({
        title: 'Writo',
        body: 'Скачано обновление ' + info.version + '. Нажми, чтобы перезапустить и обновить, или оно поставится само при следующем запуске.'
      });
      updNote.on('click', () => { try { autoUpdater.quitAndInstall(true, true); } catch (e) { /* ignore */ } });
      updNote.show();
    } catch (e) { /* ignore */ }
  });
  const check = () => { try { autoUpdater.checkForUpdates().catch(() => {}); } catch (e) { /* ignore */ } };
  setTimeout(check, 20000);
  setInterval(check, 4 * 60 * 60 * 1000);
}

app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => {
    cb(['media', 'display-capture', 'fullscreen', 'clipboard-sanitized-write', 'notifications'].includes(perm));
  });
  session.defaultSession.setDisplayMediaRequestHandler((req, cb) => {
    desktopCapturer.getSources({ types: ['screen'] }).then(s => cb({ video: s[0] })).catch(() => cb({}));
  });
  setupPics();
  makeSplash();
  createMain();
  setupUpdates();
  maybeShowWhatsNew();
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) { makeSplash(); createMain(); } });
});
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
