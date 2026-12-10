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
  ':root[data-th=light] .hbgimg{display:block!important;content:url(writo://p/hall.jpg)!important;object-fit:cover;object-position:50% 30%;mix-blend-mode:multiply;opacity:.85!important;filter:grayscale(.4) sepia(.25) contrast(1.05)}';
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
  if (!picsReady || !win || win.isDestroyed()) return;
  win.webContents.insertCSS(PIC_CSS).catch(() => {});
}

function setupPics() {
  protocol.handle('writo', (req) => {
    const name = path.basename(new URL(req.url).pathname);
    if (!PICS[name]) return new Response('', { status: 404 });
    return net.fetch(pathToFileURL(path.join(picDir(), name)).toString());
  });
  fetchPics().then((ok) => { picsReady = ok; applyPics(); }).catch(() => {});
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
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) { makeSplash(); createMain(); } });
});
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
