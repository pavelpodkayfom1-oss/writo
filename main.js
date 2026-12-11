const { app, BrowserWindow, session, desktopCapturer, shell, Menu, Notification, protocol, net } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const { WN_UI, UPD_UI, WN_LOGO } = require('./whatsnew-ui.js');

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
  win.webContents.on('console-message', (...a) => {
    // Electron 33 passes (event, level, message, ...); newer versions pass one event object
    const m = a[0] && typeof a[0].message === 'string' ? a[0].message : a[2];
    onPageConsole(m);
  });
  win.webContents.on('did-finish-load', () => { if (upd && !updDismissed) showUpd(upd, true); });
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

// === UPDATE TOAST (inside the site page) ===
// Shows download progress and a "Restart" button in the same black glass style as the What's new card.
let upd = null;          // last state shown: { state, pct, version }
let updDismissed = false; // user pressed "Later"
let autoUpd = null;
let updLast = 0;
function showUpd(st, force) {
  if (st.state === 'hide') upd = null; else upd = st;
  if (!win || win.isDestroyed()) return;
  if (st.state === 'downloading' && !force && Date.now() - updLast < 250) return; // do not flood the page
  updLast = Date.now();
  if (updDismissed && st.state !== 'hide') return;
  const js = '(' + UPD_UI.toString() + ')(' + JSON.stringify(st) + ')';
  win.webContents.executeJavaScript(js).catch(() => {});
}
function onPageConsole(msg) {
  if (msg === 'writo:later') updDismissed = true;
  if (msg === 'writo:restart' && autoUpd && upd && upd.state === 'ready') {
    try { autoUpd.quitAndInstall(true, true); } catch (e) { /* ignore */ }
  }
}

// === AUTO-UPDATE (Windows) ===
// New versions are taken from GitHub Releases (see README). The site itself needs no update:
// it is always loaded live. This only updates the app shell (the .exe).
function setupUpdates() {
  if (!app.isPackaged || process.platform !== 'win32') return;
  let autoUpdater;
  try { autoUpdater = require('electron-updater').autoUpdater; } catch (e) { return; }
  autoUpdater.logger = null;
  autoUpd = autoUpdater;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true; // installs silently when the app is closed
  autoUpdater.on('error', () => { /* no internet or no release yet - just try again later */ });
  autoUpdater.on('update-available', (info) => { showUpd({ state: 'downloading', pct: 0, version: info.version }, true); });
  autoUpdater.on('download-progress', (p) => {
    showUpd({ state: 'downloading', pct: Math.round(p.percent || 0), version: upd && upd.version });
  });
  autoUpdater.on('update-downloaded', (info) => {
    showUpd({ state: 'ready', version: info.version }, true);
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
  if (process.argv.includes('--updtest')) { // npm start -- --updtest
    let p = 0;
    setTimeout(() => {
      const iv = setInterval(() => {
        p += 4;
        if (p >= 100) { clearInterval(iv); showUpd({ state: 'ready', version: app.getVersion() }, true); }
        else showUpd({ state: 'downloading', pct: p, version: app.getVersion() }, true);
      }, 180);
    }, MIN_SPLASH + 1500);
  }
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) { makeSplash(); createMain(); } });
});
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
