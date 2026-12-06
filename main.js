const { app, BrowserWindow, session, desktopCapturer, shell, Menu } = require('electron');
const path = require('path');

// === ADDRESS OF THE SITE ===
const SITE = 'https://writingbyhermano.pavelpodkayfom1.workers.dev';
const HOST = new URL(SITE).host;
const ALLOW_POPUP = ['oauth.telegram.org', 'telegram.org', 't.me', 'web.telegram.org'];

if (!app.requestSingleInstanceLock()) { app.quit(); }

let win;
function create() {
  win = new BrowserWindow({
    width: 1400, height: 900, minWidth: 1000, minHeight: 640,
    backgroundColor: '#07070c', title: 'Writo', autoHideMenuBar: true,
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true }
  });
  Menu.setApplicationMenu(null);
  win.loadURL(SITE);

  win.webContents.setWindowOpenHandler(({ url }) => {
    let u; try { u = new URL(url); } catch (e) { return { action: 'deny' }; }
    if (u.host === HOST) return { action: 'allow' };
    if (ALLOW_POPUP.some(h => u.host === h || u.host.endsWith('.' + h))) {
      return { action: 'allow', overrideBrowserWindowOptions: { width: 520, height: 720, autoHideMenuBar: true } };
    }
    if (u.protocol === 'https:' || u.protocol === 'http:') shell.openExternal(url);
    return { action: 'deny' };
  });

  win.webContents.on('did-fail-load', (e, code, desc, url, isMain) => {
    if (!isMain || code === -3) return;
    const html = '<body style="margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:#07070c;color:#fff;font-family:system-ui;text-align:center"><div><h2>Нет соединения</h2><p style="opacity:.7">Проверь интернет и нажми кнопку</p><button onclick="location.href=\'' + SITE + '\'" style="padding:12px 26px;border-radius:99px;border:0;font-size:16px;cursor:pointer">Повторить</button></div></body>';
    win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  });
}

app.whenReady().then(() => {
  // microphone, camera, screen sharing for the site
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => {
    cb(['media', 'display-capture', 'fullscreen', 'clipboard-sanitized-write', 'notifications'].includes(perm));
  });
  session.defaultSession.setDisplayMediaRequestHandler((req, cb) => {
    desktopCapturer.getSources({ types: ['screen'] }).then(s => cb({ video: s[0] })).catch(() => cb({}));
  });
  create();
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) create(); });
});
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
