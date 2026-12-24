// [앱 전용] 오프라인 기능 끄기 + 기기에 저장 / 기기에서 불러오기
//   index.html 맨 끝(다른 모든 스크립트 뒤)에 들어간다. lm27app-guard.js가 켠 window.LM_APP일 때만 동작
(() => {
  if (!window.LM_APP) return;
  const C = window.Capacitor;

  // ---------- 1. 서버 기능 끄기 (로그인 · 클라우드 세이브 · 온라인 대련 · 접속자 수) ----------
  if (typeof Cloud !== 'undefined') { Cloud.on = () => false; Cloud.login = async () => UI.toast('앱(오프라인 버전)에서는 로그인을 쓸 수 없습니다'); }
  if (typeof CloudSave !== 'undefined') CloudSave.ok = () => false;
  if (typeof Online !== 'undefined') Online.server = () => '';
  if (window.LMOnline) { try { LMOnline.close(); } catch (e) {} LMOnline.open = () => {}; }
  // 로그인 · 서버 화면 숨기기: 로그인 버튼(어디서 그리든 빈 칸), 로그인 · 투표 안내 공지, 랭킹 버튼(서버 순위표)
  if (typeof Cloud !== 'undefined') Cloud.loginBtns = () => '';
  if (typeof Updates !== 'undefined' && Updates.NOTICE) {
    const N = Updates.NOTICE, txt = [N.title, ...(N.items || []).flat()].join(' ');
    if (/로그인|투표/.test(txt)) { Updates.notice = () => {}; Updates.noticeLater = () => {}; }   // 공지가 로그인 · 투표 이야기일 때만 앱에서 띄우지 않는다
  }

  // ---------- 2. 기기 파일 (앱 전용 저장 공간 · 권한 필요 없음 · 앱을 지우면 같이 지워짐) ----------
  const FS = (m, o) => C.nativePromise('Filesystem', m, o);
  const DIR = 'DATA', SUB = 'saves';
  const Dev = window.LMDevice = {
    async list() {
      try { const r = await FS('readdir', { path: SUB, directory: DIR }); return (r.files || []).map(x => typeof x === 'string' ? { name: x } : x).filter(x => /\.lm27$/.test(x.name)).sort((a, b) => b.name.localeCompare(a.name)); }
      catch (e) { return []; }
    },
    async save() {
      if (typeof Backup === 'undefined') return UI.toast('저장 기능을 찾지 못했습니다');
      const o = Backup.collect(), n = Object.keys(o.items).filter(k => k.startsWith('lm27.save.')).length;
      const name = Backup.file();
      try {
        await FS('writeFile', { path: SUB + '/' + name, data: Backup.encode(o), directory: DIR, encoding: 'utf8', recursive: true });
        UI.toast(`기기에 저장했습니다 (세이브 ${n}개 + 설정) · ${name}`, 3500);
      } catch (e) { UI.toast('기기에 저장하지 못했습니다: ' + (e && e.message || e), 4500); }
    },
    async load() {
      const L = await this.list();
      const day = s => { const m = s.match(/(\d{4})(\d\d)(\d\d)-(\d\d)(\d\d)/); return m ? `${m[1]}.${m[2]}.${m[3]} ${m[4]}:${m[5]}` : s; };
      const rows = L.map(x => `<li class="lmd-row"><span><b>${UI.esc(day(x.name))}</b><small class="bk-dim"> ${UI.esc(x.name)}</small></span>
        <span class="bk-btns"><button class="btn-primary sm" data-lmdl="${UI.esc(x.name)}">불러오기</button><button class="btn-ghost sm" data-lmdd="${UI.esc(x.name)}">삭제</button></span></li>`).join('');
      const back = UI.modal({
        title: '기기에서 불러오기',
        body: L.length ? `<p class="bk-p">이 기기에 저장해 둔 내용입니다. 하나를 고르면 들어 있는 세이브를 보여 주고, 확인하면 불러옵니다.</p><ul class="bk-list lmd-list">${rows}</ul>`
                       : '<p class="bk-p">아직 기기에 저장한 내용이 없습니다. 설정 › 데이터 › <b>기기에 저장</b>으로 먼저 저장하세요.</p>',
        actions: [{ label: '닫기' }],
      });
      back.addEventListener('click', async e => {
        const l = e.target.closest("[data-lmdl]"), d = e.target.closest("[data-lmdd]");
        if (l) {
          try { const r = await FS('readFile', { path: SUB + '/' + l.dataset.lmdl, directory: DIR, encoding: 'utf8' }); back.remove(); Backup.confirm(r.data); }
          catch (x) { UI.toast('파일을 읽지 못했습니다', 4000); }
        }
        if (d) UI.modal({ title: '저장 삭제', body: `<p class="bk-p"><b>${UI.esc(day(d.dataset.lmdd))}</b> 저장을 기기에서 지울까요? 되돌릴 수 없습니다.</p>`,
          actions: [{ label: '취소' }, { label: '삭제', primary: true, onClick: async () => {
            try { await FS('deleteFile', { path: SUB + '/' + d.dataset.lmdd, directory: DIR }); UI.toast('삭제했습니다'); back.remove(); Dev.load(); } catch (x) { UI.toast('삭제하지 못했습니다'); }
          } }] });
      });
    },
  };

  // 앱에서는 '파일로 내보내기'(내려받기)가 동작하지 않으므로 기기 저장으로 바꾼다
  if (typeof Backup !== 'undefined') Backup.download = () => Dev.save();

  // ---------- 3. 설정 › 데이터에 버튼 두 개 추가 ----------
  if (typeof SetUI !== 'undefined') {
    const bind0 = SetUI.bind;
    SetUI.bind = function (el, s, o) {
      const r = bind0.apply(this, arguments);
      try {
        const row = el.querySelector('button[data-su="backup"]'); const r0 = row && row.closest('.su-row');
        if (r0 && !el.querySelector('[data-lmd]')) {
          // 3.0.0 새 구조에는 SetUI.row가 없다 → 같은 모양을 직접 만든다
          const mk = typeof SetUI.row === 'function' ? SetUI.row.bind(SetUI) : (ic, ti, sub, ctl) => `<div class="su-row"><i class="su-ic">${ic}</i><div class="su-t"><b>${ti}</b>${sub ? `<small>${sub}</small>` : ''}</div><div class="su-c">${ctl}</div></div>`;
          const t = document.createElement('div');
          t.innerHTML = mk('📱', '기기에 저장', '지금 모든 저장과 설정을 이 기기에 파일로 남겨요', '<button class="btn-ghost sm" data-lmd="save">저장</button>')
                      + mk('📂', '기기에서 불러오기', '기기에 저장해 둔 내용을 골라 불러와요', '<button class="btn-ghost sm" data-lmd="load">불러오기</button>');
          r0.after(...t.children);
          el.querySelector('[data-lmd="save"]').onclick = () => Dev.save();
          el.querySelector('[data-lmd="load"]').onclick = () => Dev.load();
        }
      } catch (e) { console.warn('[앱] 설정 버튼 추가 실패', e); }
      return r;
    };
  }
  const st = document.createElement('style');
  st.textContent = '[data-action="ranking"]{display:none!important}.lmd-list{list-style:none;padding:0;margin:8px 0;display:grid;gap:8px}.lmd-row{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:8px 10px;border:1px solid rgba(255,255,255,.12);border-radius:8px}';
  document.head.appendChild(st);
})();
