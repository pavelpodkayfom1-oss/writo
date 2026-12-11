// Page-side UI for the Writo desktop app: black "liquid glass" What's new card and the update toast.
// Both functions are serialised with toString() and run INSIDE the site page,
// so they must not use anything from this file's outer scope.

const WN_LOGO = 'M99.5 1.3L97.2 0L84.4 0.8L82.4 2.5L69.8 30.2L67.1 33.9L64.6 32.7L55.5 14.8L52.5 11.3L50.5 10.6L37.7 10.6L35.4 11.3L34.4 14.8L40.2 28.1L34.2 40.7L32.2 42.5L30.7 42.2L28.1 38.9L21.4 23.4L13.6 9.5L10.6 8L2.8 11.8L0 15.8L0.5 20.4L5.5 31.9L14.8 49.2L19.1 60.1L18.1 62.8L9.3 70.4L8.8 74.1L12.8 74.9L34.7 71.1L38.2 66.8L47 48.5L48.7 47L51.8 49.7L61.1 68.3L64.1 70.4L67.3 70.4L70.6 68.8L75.1 61.6L77.4 54.8L94.5 19.1L99.7 4.3Z';

// ---------- "What's new" card ----------
function WN_UI(data, logo) {
  if (document.getElementById('writo-wn')) return;
  var saved = ''; try { saved = localStorage.getItem('lang') || ''; } catch (e) { /* ignore */ }
  var lang = (saved || document.documentElement.lang || navigator.language || 'ru').slice(0, 2).toLowerCase();
  if (['ru', 'en', 'uz'].indexOf(lang) < 0) lang = 'ru';
  var tr = function (o) { return (o && (o[lang] || o.en || o.ru)) || ''; };
  var host = document.createElement('div');
  host.id = 'writo-wn';
  host.style.cssText = 'position:fixed;inset:0;z-index:2147483647';
  var root = host.attachShadow({ mode: 'open' });
  var css = '*{box-sizing:border-box}' +
    '.bg{position:absolute;inset:0;background:rgba(0,0,0,.66);backdrop-filter:blur(18px) saturate(120%);-webkit-backdrop-filter:blur(18px) saturate(120%);animation:f .4s ease;overflow:hidden}' +
    '.o{position:absolute;border-radius:50%;filter:blur(90px);animation:d 10s ease-in-out infinite alternate}' +
    '.o1{width:380px;height:380px;left:calc(50% - 360px);top:calc(50% - 280px);background:rgba(110,125,255,.30)}' +
    '.o2{width:340px;height:340px;left:calc(50% - 20px);top:calc(50% - 90px);background:rgba(255,255,255,.14);animation-delay:-4s}' +
    '.o3{width:280px;height:280px;left:calc(50% - 150px);top:calc(50% + 60px);background:rgba(170,90,255,.20);animation-delay:-7s}' +
    '.wrap{position:absolute;left:50%;top:50%;width:min(480px,92vw);transform:translate(-50%,-50%);animation:p .6s cubic-bezier(.2,.9,.25,1.12)}' +
    '.card{position:relative;max-height:86vh;overflow:auto;padding:34px 26px 24px;border-radius:32px;color:#f4f2ee;font-family:Inter,system-ui,Segoe UI,Arial,sans-serif;' +
    'background:linear-gradient(150deg,rgba(40,40,52,.58),rgba(8,8,12,.80));backdrop-filter:blur(34px) saturate(170%);-webkit-backdrop-filter:blur(34px) saturate(170%);' +
    'border:1px solid rgba(255,255,255,.09);box-shadow:inset 0 1.5px 0 rgba(255,255,255,.28),inset 0 -1px 0 rgba(255,255,255,.04),inset 1.5px 0 0 rgba(255,255,255,.07),0 40px 90px rgba(0,0,0,.65),0 6px 22px rgba(0,0,0,.4);scrollbar-width:none}' +
    '.card::-webkit-scrollbar{display:none}' +
    '.card::before{content:"";position:absolute;left:-25%;top:-55%;width:90%;height:110%;pointer-events:none;background:radial-gradient(closest-side,rgba(255,255,255,.16),transparent 70%);transform:rotate(-18deg)}' +
    '.card::after{content:"";position:absolute;top:0;bottom:0;width:70px;left:-100px;pointer-events:none;background:linear-gradient(100deg,transparent,rgba(255,255,255,.14),transparent);animation:s 6s ease-in-out 1.2s infinite}' +
    '.card>*{position:relative;z-index:1}' +
    '.lg{display:flex;justify-content:center;margin-bottom:14px;filter:drop-shadow(0 0 18px rgba(160,170,255,.35))}' +
    'h2{margin:0;text-align:center;font-size:26px;font-weight:700;letter-spacing:-.015em;background:linear-gradient(180deg,#fff,#a9a8b4);-webkit-background-clip:text;background-clip:text;color:transparent}' +
    '.v{display:block;width:max-content;margin:12px auto 22px;padding:5px 15px;border-radius:99px;font-size:12px;font-weight:600;letter-spacing:.06em;color:#d8d6e2;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.12);box-shadow:inset 0 1px 0 rgba(255,255,255,.18)}' +
    '.it{display:flex;gap:14px;align-items:center;padding:12px 14px;margin-bottom:10px;border-radius:20px;background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.07);box-shadow:inset 0 1px 0 rgba(255,255,255,.10);animation:u .55s cubic-bezier(.2,.9,.3,1.1) both;transition:background .2s,transform .2s}' +
    '.it:hover{background:rgba(255,255,255,.075);transform:translateX(3px)}' +
    '.st{flex:none;width:48px;height:48px;display:flex;align-items:center;justify-content:center;font-size:24px;border-radius:15px;background:linear-gradient(145deg,rgba(255,255,255,.20),rgba(255,255,255,.04));border:1px solid rgba(255,255,255,.18);box-shadow:inset 0 1.5px 0 rgba(255,255,255,.35),inset 0 -6px 10px rgba(0,0,0,.25),0 6px 14px rgba(0,0,0,.4)}' +
    '.tx{min-width:0}.t{display:flex;align-items:center;gap:8px;font-weight:650;font-size:15px;margin-bottom:3px}' +
    '.d{font-size:13.5px;line-height:1.45;color:#a3a1ad}' +
    '.tg{padding:2px 8px;border-radius:99px;font-size:10px;font-weight:700;letter-spacing:.08em;color:#0b0b10;background:linear-gradient(180deg,#fff,#cfd0ff)}' +
    'button{display:block;width:100%;margin-top:16px;padding:15px;border:0;border-radius:99px;background:linear-gradient(180deg,#ffffff,#cfcdd8);color:#0d0d12;font-size:15px;font-weight:650;cursor:pointer;font-family:inherit;box-shadow:inset 0 1.5px 0 rgba(255,255,255,.9),0 12px 28px rgba(0,0,0,.5),0 0 30px rgba(150,160,255,.18);transition:transform .15s,filter .15s}' +
    'button:hover{transform:translateY(-1px);filter:brightness(1.06)}button:active{transform:scale(.98)}' +
    '.out .wrap{transition:.32s;opacity:0;transform:translate(-50%,-46%) scale(.95)}.out .bg{transition:.32s;opacity:0}' +
    '@keyframes f{from{opacity:0}}@keyframes p{from{opacity:0;transform:translate(-50%,-42%) scale(.9)}}@keyframes u{from{opacity:0;transform:translateY(14px) scale(.97)}}' +
    '@keyframes d{to{transform:translate(40px,-30px) scale(1.15)}}@keyframes s{0%,55%{left:-100px}100%{left:110%}}';
  root.innerHTML = '<style>' + css + '</style><div id="w"><div class="bg"><i class="o o1"></i><i class="o o2"></i><i class="o o3"></i></div>' +
    '<div class="wrap"><div class="card"><div class="lg"><svg width="66" height="50" viewBox="-4 -4 108 84"><path d="' + logo + '" fill="#f1ead7"/></svg></div>' +
    '<h2></h2><span class="v"></span><div id="l"></div><button></button></div></div></div>';
  var q = function (sel) { return root.querySelector(sel); };
  q('h2').textContent = tr(data.title);
  q('.v').textContent = 'v' + data.version;
  q('button').textContent = tr(data.button);
  var list = q('#l');
  (data.items || []).forEach(function (it, i) {
    var r = document.createElement('div'); r.className = 'it'; r.style.animationDelay = (0.3 + i * 0.13) + 's';
    var a = document.createElement('div'); a.className = 'st'; a.textContent = it.icon || '✦';
    var b = document.createElement('div'); b.className = 'tx';
    var t = document.createElement('div'); t.className = 't';
    var tt = document.createElement('span'); tt.textContent = tr(it.t); t.appendChild(tt);
    if (it.tag) { var tg = document.createElement('span'); tg.className = 'tg'; tg.textContent = String(it.tag).toUpperCase(); t.appendChild(tg); }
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

// ---------- update toast ----------
// st = { state: 'downloading' | 'ready' | 'hide', pct: 0..100, version: '1.3.1' }
// Buttons talk to the app through console.log('writo:restart') / console.log('writo:later').
function UPD_UI(st) {
  var host = document.getElementById('writo-upd');
  var hide = function () {
    if (!host) return;
    var t = host._r.querySelector('#t');
    if (t) t.classList.add('out');
    setTimeout(function () { host.remove(); }, 320);
  };
  if (st.state === 'hide') { hide(); return; }

  var saved = ''; try { saved = localStorage.getItem('lang') || ''; } catch (e) { /* ignore */ }
  var lang = (saved || document.documentElement.lang || navigator.language || 'ru').slice(0, 2).toLowerCase();
  if (['ru', 'en', 'uz'].indexOf(lang) < 0) lang = 'ru';
  var L = {
    dl: { ru: 'Скачиваю обновление', en: 'Downloading update', uz: 'Yangilanish yuklanmoqda' },
    dlsub: { ru: 'Можно продолжать работать', en: 'You can keep working', uz: 'Ishlashda davom etishingiz mumkin' },
    rd: { ru: 'Обновление готово', en: 'Update ready', uz: 'Yangilanish tayyor' },
    rdsub: { ru: 'Поставится само при закрытии', en: 'Installs when you close the app', uz: 'Ilovani yopganda o\'rnatiladi' },
    go: { ru: 'Перезапустить', en: 'Restart', uz: 'Qayta ishga tushirish' },
    later: { ru: 'Позже', en: 'Later', uz: 'Keyin' }
  };
  var tr = function (k) { return L[k][lang] || L[k].en; };

  if (!host) {
    host = document.createElement('div');
    host.id = 'writo-upd';
    host.style.cssText = 'position:fixed;right:20px;bottom:20px;z-index:2147483646';
    var root = host.attachShadow({ mode: 'open' });
    host._r = root;
    var css = '*{box-sizing:border-box}' +
      '#t{width:330px;padding:16px 16px 14px;border-radius:24px;color:#f4f2ee;font-family:Inter,system-ui,Segoe UI,Arial,sans-serif;position:relative;overflow:hidden;' +
      'background:linear-gradient(150deg,rgba(40,40,52,.70),rgba(8,8,12,.88));backdrop-filter:blur(28px) saturate(170%);-webkit-backdrop-filter:blur(28px) saturate(170%);' +
      'border:1px solid rgba(255,255,255,.09);box-shadow:inset 0 1.5px 0 rgba(255,255,255,.26),0 24px 60px rgba(0,0,0,.6),0 4px 16px rgba(0,0,0,.4);animation:in .5s cubic-bezier(.2,.9,.25,1.15)}' +
      '#t::before{content:"";position:absolute;left:-20%;top:-70%;width:80%;height:120%;pointer-events:none;background:radial-gradient(closest-side,rgba(255,255,255,.13),transparent 70%)}' +
      '.r{display:flex;gap:13px;align-items:center;position:relative}' +
      '.ic{flex:none;width:42px;height:42px;border-radius:14px;display:flex;align-items:center;justify-content:center;background:linear-gradient(145deg,rgba(255,255,255,.20),rgba(255,255,255,.04));border:1px solid rgba(255,255,255,.18);box-shadow:inset 0 1.5px 0 rgba(255,255,255,.35),0 5px 12px rgba(0,0,0,.4)}' +
      '.ic svg{width:20px;height:20px}.ic .ok{display:none}.rdy .ic .dn{display:none}.rdy .ic .ok{display:block}' +
      '.ic .dn{animation:bob 1.3s ease-in-out infinite}' +
      '.tx{min-width:0;flex:1}.h{font-size:14.5px;font-weight:650}.s{font-size:12.5px;color:#a3a1ad;margin-top:2px}' +
      '.pc{flex:none;font-size:13px;font-weight:700;font-variant-numeric:tabular-nums;color:#d8d6e2}.rdy .pc{display:none}' +
      '.bar{position:relative;height:7px;margin-top:14px;border-radius:99px;background:rgba(255,255,255,.08);box-shadow:inset 0 1px 2px rgba(0,0,0,.5);overflow:hidden}' +
      '.rdy .bar{display:none}' +
      '.fl{position:absolute;left:0;top:0;bottom:0;width:0;border-radius:99px;background:linear-gradient(90deg,#8b93ff,#ffffff);box-shadow:0 0 14px rgba(160,170,255,.7);transition:width .35s ease}' +
      '.fl::after{content:"";position:absolute;inset:0;background:linear-gradient(100deg,transparent 20%,rgba(255,255,255,.7),transparent 80%);transform:translateX(-100%);animation:sh 1.4s linear infinite}' +
      '.bt{display:none;gap:9px;margin-top:14px;position:relative}.rdy .bt{display:flex}' +
      'button{flex:1;padding:11px;border:0;border-radius:99px;font-size:13.5px;font-weight:650;cursor:pointer;font-family:inherit;transition:transform .15s,filter .15s}' +
      'button:hover{filter:brightness(1.08);transform:translateY(-1px)}button:active{transform:scale(.97)}' +
      '.go{background:linear-gradient(180deg,#fff,#cfcdd8);color:#0d0d12;box-shadow:inset 0 1.5px 0 rgba(255,255,255,.9),0 8px 20px rgba(0,0,0,.45)}' +
      '.lt{background:rgba(255,255,255,.07);color:#d8d6e2;border:1px solid rgba(255,255,255,.12)}' +
      '.out{transition:.3s;opacity:0;transform:translateY(12px) scale(.96)}' +
      '@keyframes in{from{opacity:0;transform:translateY(20px) scale(.94)}}@keyframes sh{to{transform:translateX(100%)}}@keyframes bob{50%{transform:translateY(2px)}}';
    root.innerHTML = '<style>' + css + '</style><div id="t"><div class="r"><div class="ic">' +
      '<svg class="dn" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v12M6 11l6 6 6-6M5 21h14"/></svg>' +
      '<svg class="ok" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>' +
      '<div class="tx"><div class="h"></div><div class="s"></div></div><div class="pc"></div></div>' +
      '<div class="bar"><div class="fl"></div></div>' +
      '<div class="bt"><button class="lt"></button><button class="go"></button></div></div>';
    root.querySelector('.go').onclick = function () { console.log('writo:restart'); };
    root.querySelector('.lt').onclick = function () { console.log('writo:later'); hide(); };
    document.body.appendChild(host);
  }

  var r = host._r;
  var pct = Math.max(0, Math.min(100, Math.round(st.pct || 0)));
  var ready = st.state === 'ready';
  var box = r.querySelector('#t');
  if (ready) box.classList.add('rdy'); else box.classList.remove('rdy');
  var vv = st.version ? ' ' + st.version : '';
  r.querySelector('.h').textContent = (ready ? tr('rd') : tr('dl')) + vv;
  r.querySelector('.s').textContent = ready ? tr('rdsub') : tr('dlsub');
  r.querySelector('.pc').textContent = pct + '%';
  r.querySelector('.fl').style.width = (ready ? 100 : pct) + '%';
  r.querySelector('.go').textContent = tr('go');
  r.querySelector('.lt').textContent = tr('later');
}

module.exports = { WN_UI: WN_UI, UPD_UI: UPD_UI, WN_LOGO: WN_LOGO };
