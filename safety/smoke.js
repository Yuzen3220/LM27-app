// 앱 실제 동작 점검 (빌드 전): www/를 크롬(헤드리스)에서 안드로이드 앱처럼 띄워 본다
//   사용: node safety/smoke.js www     (playwright 필요)
//   하나라도 어긋나면 실패(1)로 끝나 빌드가 멈춘다
//   - 라이브 서버(lm27.party · workers.dev · supabase)로 가는 요청 · 웹소켓이 하나도 없어야 함
//   - 로그인 · 클라우드 세이브 · 온라인이 꺼져 있어야 함 (Cloud.on · CloudSave.ok · Online.server · 로그인 버튼)
//   - 설정 › 데이터에 '기기에 저장' · '기기에서 불러오기'가 있고, 저장 → 불러오기가 실제로 되돌려야 함
//   - 페이지 오류 · 앱 스크립트 경고가 없어야 함
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(process.argv[2] || 'www');
const LIVE = /(^|\.)lm27\.party$|\.workers\.dev$|\.supabase\.(co|in)$/i;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };

const srv = http.createServer((q, s) => {
  let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); }
  if (f.endsWith('/')) f += 'index.html';
  fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); s.end(d); });
});

// 어디서도 멈추지 않게: 4분 안에 끝나지 않으면 마지막 단계를 알리고 실패로 끝낸다
let NOW = '시작';
setTimeout(() => { console.log(`::error::앱 동작 점검이 4분 안에 끝나지 않음 (멈춘 곳: ${NOW})`); process.exit(1); }, 240000).unref();
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  const bad = [], live = [], warn = [], upd = {};
  const repoSet = !fs.readFileSync(path.join(ROOT, 'js/lm27app.js'), 'utf8').includes('__LM27_REPO__');
  const fail = m => bad.push(m);
  NOW = '브라우저 켜기'; const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 915, height: 412 }, isMobile: true, hasTouch: true });
  // 바깥 인터넷(이미지 · 음악 · 폰트)은 막고, 라이브 서버로 가려던 것은 기록한다
  await p.route('**/*', r => {
    const u = new URL(r.request().url());
    if (u.origin === base) return r.continue();
    if (u.hostname === 'api.github.com' && /\/releases/.test(u.pathname)) {   // 가짜 새 버전 (앱 안 업데이트 점검용)
      upd.asked = (upd.asked || 0) + 1;
      return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify([
        { tag_name: 'dev-v9.9.9', draft: false, body: '<!-- lm27-update {"code":99999,"name":"9.9.9-dev","apk":"LM27-dev-9.9.9.apk"} -->', assets: [{ name: 'LM27-dev-9.9.9.apk', size: 1, browser_download_url: 'https://github.com/x/y/releases/download/dev-v9.9.9/LM27-dev-9.9.9.apk' }] },
        { tag_name: 'v1.0.0', draft: false, body: '<!-- lm27-update {"code":5,"name":"1.0.0","apk":"LM27-1.0.0.apk"} -->', assets: [{ name: 'LM27-1.0.0.apk', size: 1, browser_download_url: 'https://github.com/x/y/releases/download/v1.0.0/LM27-1.0.0.apk' }] },
        { tag_name: 'v9.9.9', draft: false, body: '<!-- lm27-update {"code":99999,"name":"9.9.9","apk":"LM27-9.9.9.apk"} -->', assets: [{ name: 'LM27-9.9.9.apk', size: 1, browser_download_url: 'https://github.com/x/y/releases/download/v9.9.9/LM27-9.9.9.apk' }] } ]) });
    }
    if (LIVE.test(u.hostname)) live.push(r.request().url());
    return r.abort();
  });
  p.on('websocket', w => live.push('WS ' + w.url()));
  p.on('pageerror', e => fail('페이지 오류: ' + e.message));
  p.on('console', m => { if (/^\[앱/.test(m.text()) && m.type() === 'warning') warn.push(m.text()); });
  await p.addInitScript(() => {
    const files = {}; window.__files = files;
    window.Capacitor = { isNativePlatform: () => true, nativePromise: async (pl, m, o) => {
      if (pl === 'LMUpdate') {
        const U = window.__upd = window.__upd || { calls: [] }; U.calls.push(m);
        if (m === 'info') return { pkg: 'party.lm27.app', code: 1, name: '0.0.1', canInstall: true };
        if (m === 'download') return {};
        if (m === 'status') return { state: 'done', done: 10, total: 10, error: '' };
        if (m === 'install') return { needPermission: false };
      }
      if (pl !== 'Filesystem') throw new Error('no plugin');
      if (m === 'writeFile') { files[o.path] = o.data; return { uri: 'file://' + o.path }; }
      if (m === 'readdir') return { files: Object.keys(files).filter(k => k.startsWith(o.path + '/')).map(k => ({ name: k.slice(o.path.length + 1) })) };
      if (m === 'readFile') return { data: files[o.path] };
      if (m === 'deleteFile') { delete files[o.path]; return {}; }
      return {};
    } };
  });
  const step = async (name, fn) => { NOW = name; console.log('· ' + name); try { await fn(); } catch (e) { fail(`${name}: ${String(e.message || e).split('\n')[0]}`); } };
  const closeModals = () => p.evaluate(() => document.querySelectorAll('.modal-back').forEach(m => m.remove()));

  await step('첫 화면', async () => {
    await p.goto(base + '/index.html', { waitUntil: 'load' });
    await p.waitForTimeout(5000); await p.mouse.click(457, 300); await p.waitForTimeout(5000);
  });
  await step('오프라인 설정', async () => {
    const s = await p.evaluate(() => ({
      app: window.LM_APP, beta: window.LM_BETA, site: window.LM_SITE,
      cloud: typeof Cloud !== 'undefined' ? Cloud.on() : 'none', save: typeof CloudSave !== 'undefined' ? CloudSave.ok() : 'none',
      srv: typeof Online !== 'undefined' ? Online.server() : 'none', btns: typeof Cloud !== 'undefined' && Cloud.loginBtns ? Cloud.loginBtns() : '',
      dev: typeof window.LMDevice,
    }));
    if (s.app !== 1) fail('앱 스크립트가 켜지지 않음 (LM_APP)');
    if (s.beta !== true || s.site !== true) fail('정식 사이트 플래그(LM_BETA · LM_SITE)가 꺼짐');
    if (s.cloud !== false) fail('로그인(Cloud.on)이 꺼지지 않음: ' + s.cloud);
    if (s.save !== false) fail('클라우드 세이브(CloudSave.ok)가 꺼지지 않음: ' + s.save);
    if (s.srv !== '') fail('온라인 서버(Online.server)가 비지 않음: ' + s.srv);
    if (s.btns) fail('로그인 버튼이 남아 있음');
    if (s.dev !== 'object') fail('기기 저장(LMDevice)이 없음');
  });
  await step('앱 안 업데이트', async () => {
    if (!repoSet) return console.log('(레포 주소가 없어 업데이트 점검은 건너뜀)');
    const t = p.getByText('신규 업데이트를 찾았습니다!');
    for (let i = 0; i < 15 && !(await t.count()); i++) { await p.evaluate(() => document.querySelectorAll('.modal-back').forEach(m => { if (!m.textContent.includes('신규')) m.remove(); })); await p.waitForTimeout(1000); }
    if (!(await t.count())) { const mods = await p.evaluate(() => [...document.querySelectorAll('.modal-back')].map(m => m.textContent.slice(0, 40))); return fail('새 버전 알림 창이 뜨지 않음 (열린 창: ' + mods.join(' / ') + ')'); }
    const txt = await p.locator('.modal-back').last().textContent();
    if (!/9\.9\.9/.test(txt) || /dev/.test(txt)) fail('배포용 새 버전(9.9.9)이 아닌 것을 알림: ' + txt.slice(0, 80));
    await p.locator('.modal-foot button', { hasText: '지금 받기' }).last().click(); await p.waitForTimeout(2000);
    const calls = await p.evaluate(() => (window.__upd || {}).calls || []);
    if (!calls.includes('download') || !calls.includes('install')) fail('받기 → 설치 화면 순서가 돌지 않음: ' + calls.join(','));
    await closeModals();
  });
  await step('보이는 로그인 · 투표 글자', async () => {
    await closeModals();
    const t = await p.evaluate(() => [...document.querySelectorAll('body *')].filter(e => e.offsetParent !== null && !e.children.length && /로그인|투표하/.test(e.textContent)).map(e => e.textContent.trim().slice(0, 40)));
    if (t.length) fail('화면에 로그인 · 투표 글자가 보임: ' + t.slice(0, 3).join(' / '));
  });
  await step('기기 저장 → 불러오기', async () => {
    await p.getByText('설정', { exact: true }).first().click(); await p.waitForTimeout(1500);
    await p.locator('[data-lmd="save"]').scrollIntoViewIfNeeded({ timeout: 8000 });
    await p.evaluate(() => localStorage.setItem('lm27.zzsmoke', '"왕복"'));
    await p.locator('[data-lmd="save"]').click(); await p.waitForTimeout(800);
    await p.evaluate(() => localStorage.removeItem('lm27.zzsmoke'));
    await p.locator('[data-lmd="load"]').click(); await p.waitForTimeout(800);
    await p.locator('[data-lmdl]').first().click({ timeout: 8000 }); await p.waitForTimeout(800);
    await p.locator('.modal-foot button', { hasText: '가져오기' }).last().click({ timeout: 8000 }); await p.waitForTimeout(6000);
    const v = await p.evaluate(() => localStorage.getItem('lm27.zzsmoke'));
    if (v !== '"왕복"') fail('불러오기 뒤 저장 내용이 돌아오지 않음');
  });
  NOW = '브라우저 닫기'; await Promise.race([b.close(), new Promise(r => setTimeout(r, 10000))]); srv.close();

  if (live.length) fail('라이브 서버로 가는 요청: ' + [...new Set(live)].slice(0, 5).join(' , '));
  warn.forEach(w => fail('앱 스크립트 경고: ' + w));
  if (bad.length) { bad.forEach(m => console.log('::error::' + m)); process.exit(1); }
  console.log('앱 동작 점검 통과: 라이브 서버 요청 0 · 로그인 · 클라우드 · 온라인 꺼짐 · 기기 저장 → 불러오기 됨' + (repoSet ? ' · 새 버전 알림 → 받기 → 설치 화면' : ''));
})().catch(e => { console.log('::error::앱 동작 점검을 실행하지 못함: ' + e.message); process.exit(1); });
