/* 바이브코딩은 도구다 — 화면 전환, 프롬프트 생성, 코드 미리보기·저장
   AI API를 쓰지 않습니다. 입력한 내용을 정해진 틀에 넣어 프롬프트를 조립합니다.
   02 프롬프트는 두 갈래입니다: 성취기준 기반 수업(lesson) · 업무 및 기타(work).
   수업 쪽 내용은 S에, 업무 및 기타 쪽 내용은 S.work에 따로 저장합니다. */
(() => {
  'use strict';

  const D = window.DATA;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const KEY = 'vibe-dogu-v1';
  /* 화면 순서. 번호와 이름은 위쪽 메뉴(index.html)와 같습니다. 번호가 없는 맛보기(#1.5)는 곁길입니다 */
  const SCREENS = [
    { id: '1', no: '01', name: '개념' },
    { id: '1.5', no: '', name: '맛보기' },
    { id: '2', no: '02', name: '프롬프트' },
    { id: '3', no: '03', name: '제작' },
    { id: '4', no: '04', name: '배포' },
    { id: '5', no: '05', name: '수정&재배포' },
    { id: '6', no: '06', name: '심화' },
  ];
  /* '~(으)로': 받침이 없거나 ㄹ 받침이면 '로', 그 밖에는 '으로' */
  function ro(word) {
    const c = word.charCodeAt(word.length - 1) - 0xAC00;
    if (c < 0 || c > 11171) return '로';
    return c % 28 === 0 || c % 28 === 8 ? '로' : '으로';
  }
  /* 다음 화면으로 가는 버튼 이름에는 가는 곳을 적는다 (예: '03 제작으로 →') */
  const goLabel = id => { const s = SCREENS.find(x => x.id === id); return `${s.no} ${s.name}${ro(s.name)} →`; };
  const TRACK_NAMES = { lesson: '수업 앱 프롬프트', work: '업무 앱 프롬프트' };
  const CIRCLED = ['①', '②', '③', '④', '⑤', '⑥'];

  /* ───────── 상태 ───────── */
  const findIn = (list, id) => list.find(t => t.id === id) || null;
  /* 지금 쓰는 갈래. 아직 고르지 않았으면 수업으로 봅니다 */
  const isWork = () => S.track === 'work';
  const track = () => (isWork() ? 'work' : 'lesson');
  /* 형태·분위기·앱 설명처럼 두 갈래가 따로 가지는 값은 F()에서 꺼냅니다 */
  const F = () => (isWork() ? S.work : S);
  const owner = k => (isWork() && Object.prototype.hasOwnProperty.call(S.work, k) ? S.work : S);
  const typeList = () => (isWork() ? D.WORK_TYPES : D.TYPES);
  /* 코딩 에이전트로 만들 때 다르게 쓰는 형태(예: 대시보드 → shadcn/ui)는 그 내용으로 바꿔 씁니다 */
  const view = t => (S.mode === 'agent' && t.agent ? Object.assign({}, t, t.agent) : t);
  const selectedTypes = () => F().types.map(id => findIn(typeList(), id)).filter(Boolean).map(view);

  /* 앱 설명 칸에 보이는 예시 글: 고른 형태의 예시 문장을 페이지별로 한 줄씩 보여 준다.
     형태가 여러 개면 첫 형태의 처음·끝 문장 사이에 각 형태의 가운데 문장을 차례로 넣는다 */
  function exampleText(types) {
    const work = isWork();
    let src;
    if (!types.length) src = work ? D.WORK_BASE_PAGES : D.BASE_PAGES;
    else if (types.length === 1) src = types[0].pages;
    else {
      const first = types[0].pages;
      const seen = new Set();
      const mid = [];
      types.forEach(t => t.pages.slice(1, -1).forEach(p => {
        if (!seen.has(p[0])) { seen.add(p[0]); mid.push(p); }
      }));
      src = [first[0], ...mid, first[first.length - 1]];
    }
    const num = i => (work ? `${i + 1}. ` : `${i + 1}페이지 `);
    return '예)\n' + src.map(([name, hint], i) => `${num(i)}${name}: ${hint}`).join('\n');
  }

  function freshWork() {
    return {
      types: [], customType: '', addons: [],
      style: 'saas', accent: 'blue', styleNote: '', customStyle: '',
      appName: '', input: '', output: '', attachFile: false, desc: '', extra: '',
    };
  }

  function fresh() {
    return {
      track: '',
      subject: '', grade: '', standard: '', goal: '', difficulty: '', attach: false,
      devices: ['laptop', 'phone'], time: '20',
      types: [], customType: '', addons: [],
      style: 'minimal', accent: 'navy', styleNote: '', customStyle: '',
      appName: '', desc: '',
      extra: '',
      work: freshWork(),
      mode: 'chat', review: [], fix: { where: '', now: '', want: '' },
      /* host = 04에서 고른 올릴 곳, link = 학생에게 줄 링크, opened = 학생 기기에서 열리는지 확인했는가 */
      host: 'netlify', link: '', opened: false,
      /* adv = 06에서 고른 것 */
      adv: 'github',
      /* auto = 성취기준을 고를 때 자동으로 채운 교과·학년, taste = 맛보기에서 고른 예시, mfix = 05에서 고른 휴대전화 문제 */
      auto: { subject: '', grade: '' }, taste: '', mfix: '',
    };
  }

  function load() {
    const base = fresh();
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return base;
      const saved = JSON.parse(raw);
      const s = Object.assign(base, saved);
      /* 예전 저장 형식(형태 1개, 완료 조건 한 줄)을 지금 형식으로 옮긴다 */
      if (!Array.isArray(saved.types)) s.types = saved.type ? [saved.type] : [];
      s.types = s.types.filter(id => findIn(D.TYPES, id));
      if (!saved.extra && saved.doneNote) s.extra = saved.doneNote;
      /* 예전에 화면별로 나눠 쓴 내용은 앱 설명 한 칸으로 합친다 */
      if (!saved.desc && Array.isArray(saved.pages)) {
        s.desc = saved.pages
          .filter(p => p && p.action && p.action.trim())
          .map(p => (p.name && p.name.trim() ? `${p.name.trim()}: ` : '') + p.action.trim())
          .join('\n');
      }
      delete s.type; delete s.checks; delete s.doneNote; delete s.pages; delete s.touched; delete s.deploy;
      s.fix = Object.assign({ where: '', now: '', want: '' }, s.fix);
      s.auto = Object.assign({ subject: '', grade: '' }, saved.auto);
      if (!findIn(D.HOSTS, s.host)) s.host = D.HOSTS[0].id;
      if (!findIn(D.ADV, s.adv)) s.adv = D.ADV[0].id;
      if (typeof s.link !== 'string') s.link = '';
      /* 업무 및 기타 (이 기능이 생기기 전에 저장한 사람은 빈 상태로 시작) */
      s.work = Object.assign(freshWork(), saved.work);
      s.work.types = (Array.isArray(s.work.types) ? s.work.types : []).filter(id => findIn(D.WORK_TYPES, id));
      if (!Array.isArray(s.work.addons)) s.work.addons = [];
      if (s.track !== 'lesson' && s.track !== 'work') s.track = '';
      return s;
    } catch (e) {
      return base;
    }
  }

  let S = load();
  let saveTimer = 0;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 저장이 막혀 있어도 계속 사용 */ }
    }, 200);
  }

  /* ───────── 화면 전환 ─────────
     주소: #1 · #2 … #6, 곁길은 #1.5. 02는 #2/lesson · #2/work, 06은 #6/github · #6/supabase 로 갈래를 정하고,
     #2 · #6 만 쓰면 마지막에 보던 갈래를 연다 */
  function route() {
    const m = /^#(1\.5|[1-6])(?:\/([a-z]+))?$/.exec(location.hash);
    const id = m ? m[1] : '1';
    const subs = { 2: ['lesson', 'work'], 6: D.ADV.map(a => a.id) }[id] || [];
    return { id, sub: m && subs.includes(m[2]) ? m[2] : '' };
  }

  function showScreen(moveFocus) {
    const { id } = route();
    $$('.screen').forEach(s => { s.hidden = s.dataset.screen !== id; });
    document.body.dataset.at = id;
    const nav = $('.steps');
    const step = id === '1.5' ? '1' : id;
    $$('.steps a').forEach(a => {
      if (a.dataset.step !== step) { a.removeAttribute('aria-current'); return; }
      a.setAttribute('aria-current', 'step');
      /* 좁은 화면에서는 메뉴가 옆으로 넘어가므로, 지금 단계가 보이게 메뉴를 옮긴다 */
      nav.scrollLeft = a.offsetLeft - nav.offsetLeft - (nav.clientWidth - a.offsetWidth) / 2;
    });
    /* 숨어 있던 칸은 높이를 잴 수 없었으므로, 보이게 된 뒤에 글 길이에 맞춘다 */
    $$('.screen:not([hidden]) textarea').forEach(grow);
    renderBar();
    window.scrollTo(0, 0);
    if (moveFocus) {
      const h = $('.screen:not([hidden]) [tabindex="-1"]');
      if (h) h.focus({ preventScroll: true });
    }
    document.title = `${id === '2' ? TRACK_NAMES[track()] : SCREENS.find(s => s.id === id).name} · 바이브코딩은 도구다`;
  }

  /* 주소가 #2/lesson · #2/work 이면 그 갈래로 바꾸고 화면을 다시 그린다 */
  function onRoute(moveFocus) {
    const { id, sub } = route();
    if (id === '6' && sub && sub !== S.adv) { S.adv = sub; save(); renderAdv(); }
    if (id === '2' && sub && sub !== S.track) {
      S.track = sub;
      save();
      renderAll();
    }
    showScreen(moveFocus);
  }

  window.addEventListener('hashchange', () => onRoute(true));

  /* ← → 키: 발표할 때 앞뒤 화면으로 넘긴다 */
  document.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const el = document.activeElement;
    if (el && (/^(INPUT|TEXTAREA|SELECT|IFRAME)$/.test(el.tagName) || el.isContentEditable)) return;
    const main = ['1', '2', '3', '4', '5', '6'];
    const at = main.indexOf(route().id);
    const to = at < 0 ? '' : main[at + (e.key === 'ArrowRight' ? 1 : -1)];
    if (to) { location.hash = '#' + to; e.preventDefault(); }
  });

  /* ───────── 맨 아래 막대 ─────────
     어느 화면에서나 '지금 할 일' 한 줄과 큰 버튼 하나만 보여 준다.
     초록 버튼 = 다음 화면으로, 검정 버튼 = 이 화면 안의 다음 빈칸으로 */
  const goBtn = (id, text) => `<a class="go" href="#${id}">${text || goLabel(id)}</a>`;
  function barState() {
    const { id } = route();
    if (id === '1') return { now: '‘도구’가 무슨 뜻인지 훑어보기', skip: '<a href="#1.5">처음이라면 맛보기 먼저</a>', act: goBtn('2') };
    if (id === '1.5') return { back: ['1', '01 개념'], now: '준비된 프롬프트로 한 번 만들어 보기', act: goBtn('2') };
    if (id === '2') {
      const miss = requirements().filter(r => !r.ok);
      if (!miss.length) {
        return { back: ['1', '01 개념'], now: '다 채웠습니다. 이제 복사해서 AI에 보내기',
          act: '<button type="button" class="go" data-copy-go>복사하고 03 제작으로 →</button>' };
      }
      return { back: ['1', '01 개념'], now: `빈칸 ${miss.length}곳 · 다음은 <em>${esc(miss[0].label)}</em>`,
        skip: '<button type="button" data-copy-go>이대로 넘어가기</button>',
        act: `<button type="button" class="go in" data-focus="${miss[0].focus}">${esc(miss[0].label)} 채우기</button>` };
    }
    if (id === '3') {
      const c = codes.make;
      return { back: ['2', '02 프롬프트'], act: goBtn('4'),
        now: c.saved ? 'index.html을 ‘내앱’ 폴더에 넣기' : c.text.trim() ? '눌러 보며 점검하고, 파일로 저장하기' : '프롬프트를 AI에 보내고, 받은 코드를 ②에 붙여넣기' };
    }
    if (id === '4') {
      return { back: ['3', '03 제작'], act: goBtn('5'),
        now: S.opened ? '학생에게 링크를 보내기. 고칠 곳이 생기면 05로' : S.link.trim() ? '학생처럼 열어 보기' : '폴더를 올리고 학생 링크 받기' };
    }
    if (id === '5') return { back: ['4', '04 배포'], now: '고칠 때마다 ①~⑤ 되풀이하기', act: goBtn('6') };
    return { back: ['5', '05 수정&재배포'], now: '필요한 것 하나만 골라 따라 하기', act: goBtn('2', '02에서 새 앱 만들기 →') };
  }
  function renderBar() {
    const b = barState();
    const back = $('#barBack');
    back.hidden = !b.back;
    if (b.back) { back.href = '#' + b.back[0]; back.innerHTML = `<span aria-hidden="true">←</span> <span>${b.back[1]}</span>`; back.setAttribute('aria-label', `${b.back[1]}${ro(b.back[1])} 돌아가기`); }
    /* 바뀐 것만 고쳐 쓴다 (화면 읽어 주는 기능이 같은 말을 되풀이하지 않고, 누르던 버튼도 사라지지 않게) */
    [['#barNow', b.now], ['#barSkip', b.skip || ''], ['#barAct', b.act]].forEach(([sel, html]) => {
      const el = $(sel);
      if (el.dataset.html !== html) { el.dataset.html = html; el.innerHTML = html; }
    });
  }

  /* ───────── 02: 단계 번호와 빈칸 표시 ───────── */
  const fieldOf = key => (key === 'types' ? $('#types') : $(`[data-bind="${key}"]`));
  function renderSteps() {
    const miss = requirements().filter(r => !r.ok).map(r => fieldOf(r.focus).closest('.step').id);
    $$('.builder .step').filter(el => !el.hidden).forEach((el, i) => {
      const n = miss.filter(id => id === el.id).length;
      $('.num', el).textContent = i + 1;
      const st = $('.state', el);
      st.textContent = n ? `빈칸 ${n}` : '✓ 됐습니다';
      st.classList.toggle('ok', !n);
    });
  }

  /* 완성되는 프롬프트: 넓은 화면에서는 늘 펼쳐 두고, 좁은 화면에서는 접어 둔다 */
  const wideMq = window.matchMedia('(min-width: 1021px)');
  const setOut = () => { $('#outCard').open = wideMq.matches; };
  setOut();
  wideMq.addEventListener('change', setOut);
  $('#outCard summary').addEventListener('click', e => { if (wideMq.matches) e.preventDefault(); });

  /* 코딩 에이전트를 고른 사람에게만 보이는 '이 문장 넣기' */
  const libLine = () => $('#libLine').textContent.trim();
  function renderLibInsert() {
    const btn = $('#libInsert');
    btn.disabled = (F().extra || '').includes(libLine());
    btn.textContent = btn.disabled ? '넣었습니다 ✓' : '이 문장 넣기';
  }
  $('#libInsert').addEventListener('click', () => {
    const f = F();
    const cur = (f.extra || '').trim();
    f.extra = (cur ? cur + '\n' : '') + libLine();
    syncInputs();
    update();
    toast('추가 요청에 넣었습니다');
  });

  /* ───────── 02: 형태 미리보기 ─────────
     형태 카드에 마우스를 올리면(또는 키보드로 가면) 그 형태의 예시 영상을 카드 옆에 띄운다.
     마우스가 없는 터치 화면에서는 카드를 눌러 골랐을 때 띄운다.
     영상은 img/demos, 설명은 demos.js에 있다. 영상을 받는 동안에는 첫 장면 그림이 먼저 보인다. */
  const DEMOS = window.DEMOS || {};
  const typePv = $('#typePv');
  const pvVideo = $('#typePvVideo');
  const demoFile = (id, ext) => `img/demos/${id}.${ext}`;
  const typesBox = $('#types');
  let pvBy = null;          // 무엇으로 열었나: 'hover' | 'focus' | 'touch'
  let pvTimer = 0;
  let lastPointer = 'mouse';

  function showTypePv(btn, by) {
    const demo = DEMOS[btn.dataset.type];
    clearTimeout(pvTimer);
    if (!demo) { hideTypePv(); return; }
    if (typePv.dataset.type !== btn.dataset.type) {
      const id = btn.dataset.type;
      pvVideo.style.backgroundImage = `url(${demoFile(id, 'webp')})`;
      pvVideo.src = demoFile(id, 'mp4');
      const played = pvVideo.play();
      if (played) played.catch(() => {});   // 저전력 모드 등으로 재생이 막히면 첫 장면 그림이 그대로 보인다
      $('#typePvCap').textContent = (isWork() && demo.workCap) || demo.cap;
      typePv.dataset.type = btn.dataset.type;
    }
    typePv.hidden = false;
    pvBy = by;
    /* 카드들을 가리지 않게 카드 묶음의 오른쪽 옆에 띄운다.
       옆에 자리가 없는 좁은 화면에서는 카드 위쪽(없으면 아래쪽)에 띄운다. */
    const r = btn.getBoundingClientRect();
    const grid = typesBox.getBoundingClientRect();
    typePv.style.width = '';
    let w = typePv.offsetWidth;
    let h = typePv.offsetHeight;
    let left;
    let top;
    if (grid.right + 16 + w <= window.innerWidth - 8) {
      left = grid.right + 16;
      top = Math.min(Math.max(64, r.top + r.height / 2 - h / 2), window.innerHeight - h - 92);
    } else {
      /* 위쪽 메뉴와 아래 막대 사이에서 들어가는 쪽에 놓고, 둘 다 모자라면 넓은 쪽에 맞춰 상자를 줄인다 (영상은 8:5) */
      const above = r.top - 18 - $('.top').getBoundingClientRect().bottom;
      const below = $('.bar').getBoundingClientRect().top - 18 - r.bottom;
      const room = Math.max(above, below);
      for (let i = 0; i < 3 && h > room && w > 220; i++) {
        typePv.style.width = Math.max(220, Math.floor(w - (h - room) * 1.6)) + 'px';
        w = typePv.offsetWidth;
        h = typePv.offsetHeight;
      }
      left = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), window.innerWidth - w - 8);
      top = h <= above ? r.top - h - 10 : r.bottom + 10;
    }
    typePv.style.left = Math.round(left) + 'px';
    typePv.style.top = Math.round(Math.max(8, top)) + 'px';
  }

  function hideTypePv() {
    clearTimeout(pvTimer);
    if (typePv.hidden) return;
    typePv.hidden = true;
    typePv.dataset.type = '';
    pvVideo.pause();   // 다음에는 처음부터 다시 시작한다
    pvVideo.removeAttribute('src');
    pvVideo.load();
    pvBy = null;
  }

  /* 카드 묶음에 처음 다가가면 첫 장면 그림을 미리 받아, 올리자마자 보이게 한다 */
  const warmed = new Set();
  function warmDemos() {
    typesBox.querySelectorAll('.type').forEach(b => {
      const id = b.dataset.type;
      if (DEMOS[id] && !warmed.has(id)) { warmed.add(id); new Image().src = demoFile(id, 'webp'); }
    });
  }
  typesBox.addEventListener('pointerenter', warmDemos);
  typesBox.addEventListener('focusin', warmDemos);
  typesBox.addEventListener('pointerdown', e => { lastPointer = e.pointerType || 'mouse'; });
  typesBox.addEventListener('pointerover', e => {
    if (e.pointerType === 'touch') return;
    const b = e.target.closest('.type');
    if (b) showTypePv(b, 'hover');
  });
  typesBox.addEventListener('pointerout', e => {
    if (e.pointerType === 'touch' || pvBy !== 'hover') return;
    const to = e.relatedTarget;
    if (!(to && to.closest && to.closest('.type'))) hideTypePv();
  });
  typesBox.addEventListener('focusin', e => {
    const b = e.target.closest('.type');
    if (b && b.matches(':focus-visible')) showTypePv(b, 'focus');
  });
  typesBox.addEventListener('focusout', () => { if (pvBy === 'focus') hideTypePv(); });
  window.addEventListener('scroll', hideTypePv, { passive: true });
  window.addEventListener('hashchange', hideTypePv);
  /* 눌러서 띄운 예시는 카드 바깥을 누르면 닫는다 */
  document.addEventListener('click', e => {
    if (pvBy === 'touch' && !(e.target.closest && e.target.closest('.type'))) hideTypePv();
  });

  /* ───────── 01: 나쁜 예 / 좋은 예 ───────── */
  $('#cmpSeg').addEventListener('click', e => {
    const b = e.target.closest('button[data-cmp]');
    if (!b) return;
    const good = b.dataset.cmp === 'good';
    $$('#cmpSeg button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    $('#cmpBad').hidden = good;
    $('#cmpGood').hidden = !good;
  });

  /* 고른 갈래에 맞춰 보이는 부분·문구·단계 번호를 바꾼다 */
  function renderTrack() {
    const t = track();
    $$('[data-only]').forEach(el => { el.hidden = el.dataset.only !== t; });
    $$('[data-track-link]').forEach(a => {
      if (a.dataset.trackLink === t) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    renderExamples();
    renderSteps();
    const ph = D.PLACEHOLDERS[t];
    Object.keys(ph).forEach(key => { const el = $(`[data-bind="${key}"]`); if (el) el.placeholder = eg(ph[key]); });
    renderHints();
  }

  /* ───────── 02: 예시로 시작하기 ─────────
     목록에서 고르면 바로 채운다. 쓰던 내용은 잠시 간직해 두고, 예시를 고치기 전까지 '되돌리기'로 되살린다 */
  const exUi = { lesson: '', work: '' };   // 갈래별로 고른 예시
  let exUndo = null;                       // { track, before: 채우기 전 내용, filled: 채운 직후 내용 }
  /* 예시가 바꾸는 부분만 꺼낸다 */
  function exPart() {
    if (isWork()) return S.work;
    const part = { auto: S.auto };
    Object.keys(D.EXAMPLES.lesson[0].data).forEach(k => { part[k] = S[k]; });
    return part;
  }
  const exNow = () => JSON.stringify(exPart());
  const canUndo = () => !!exUndo && exUndo.track === track() && exUndo.filled === exNow();

  function renderExamples() {
    const t = track();
    const opt = ex => `<option value="${ex.id}">${esc(ex.label)}</option>`;
    const list = D.EXAMPLES[t];
    const levels = Array.from(new Set(list.map(ex => ex.level || '')));
    $('#exPick').innerHTML = `<option value="">${t === 'work' ? '업무 예시 고르기' : '내 교과와 가까운 예시 고르기'}</option>` +
      levels.map(lv => {
        const rows = list.filter(ex => (ex.level || '') === lv).map(opt).join('');
        return lv ? `<optgroup label="${esc(lv)}">${rows}</optgroup>` : rows;
      }).join('');
    $('#exPick').value = exUi[t];
  }
  const renderUndo = () => { $('#exUndo').hidden = !canUndo(); };

  function setExPart(part) {
    if (isWork()) S.work = part;
    else {
      Object.assign(S, part);
      stdUi.subject = ''; stdUi.q = ''; stdUi.limit = 30;
      stdUi.group = '';
      stdUi.group = currentGroup();
      /* 성취기준 찾기도 같은 교과·과목으로 맞추고, 고른 성취기준이 보이게 한다 */
      const at = STD ? STD.subjects.findIndex(x => x.s === S.subject && x.items.some(([code]) => S.standard.includes(`[${code}]`))) : -1;
      if (at >= 0) { stdUi.subject = String(at); stdUi.limit = STD.subjects[at].items.length; }
    }
  }
  function showPickedStd() {
    const list = $('#stdList');
    const on = $('.std-item[aria-pressed="true"]', list);
    if (on) list.scrollTop += on.getBoundingClientRect().top - list.getBoundingClientRect().top - 8;
  }

  function fillExample(id) {
    const t = track();
    const ex = findIn(D.EXAMPLES[t], id);
    if (!ex) return;
    /* 예시를 고치지 않고 다른 예시로 바꾸는 중이면, 맨 처음에 쓰던 내용을 계속 간직한다 */
    const before = canUndo() ? exUndo.before : exNow();
    const data = JSON.parse(JSON.stringify(ex.data));
    setExPart(t === 'work' ? Object.assign(freshWork(), data) : Object.assign(data, { auto: { subject: '', grade: '' } }));
    exUi[t] = id;
    exUndo = { track: t, before, filled: exNow() };
    renderAll(); renderBar(); save(); showPickedStd();
    toast(`예시로 채웠습니다. ${t === 'work' ? '내 일' : '내 수업'}에 맞게 고쳐 쓰세요`);
  }

  $('#exPick').addEventListener('change', e => {
    if (e.target.value) fillExample(e.target.value);
    else e.target.value = exUi[track()];
  });
  $('#exUndo').addEventListener('click', () => {
    if (!canUndo()) return;
    setExPart(JSON.parse(exUndo.before));
    exUndo = null; exUi[track()] = '';
    renderAll(); renderBar(); save(); showPickedStd();
    toast('쓰던 내용으로 되돌렸습니다');
    $('#exPick').focus();
  });

  /* 교과군 = 성취기준 찾기에서 고른 교과. 고르지 않았으면 '과목' 칸에 쓴 글에서 짐작한다 */
  function currentGroup() {
    if (stdUi.group) return stdUi.group;
    const subj = S.subject.trim();
    /* 성취기준 자료에 있는 과목 이름과 똑같으면 그 교과로, 아니면 낱말로 짐작한다 */
    const exact = subj && STD && STD.subjects.find(s => s.s === subj);
    if (exact) return exact.g;
    const hit = subj && D.GROUPS.find(g => g.re.test(subj));
    return hit ? hit.name : '';
  }
  /* 지금 교과에 가장 가까운 예시: 과목 이름과 학교급이 같은 것 → 과목이 같은 것 → 학교급이 같은 것 → 첫 번째 */
  function groupExample() {
    const g = currentGroup();
    const list = D.EXAMPLES.lesson.filter(ex => ex.group === g);
    const sub = STD && stdUi.subject ? STD.subjects[Number(stdUi.subject)] : null;
    const name = sub ? sub.s : S.subject.trim();
    const grade = sub ? sub.lv : S.grade;
    const level = /고/.test(grade) ? '고등학교' : /중/.test(grade) ? '중학교' : '';
    const same = list.filter(ex => ex.data.subject === name);
    return same.find(ex => ex.level === level) || same[0] || list.find(ex => ex.level === level) || list[0] || null;
  }

  /* 입력 칸에 흐리게 보이는 예시 글. 이미 쓴 글로 오해하지 않게 '예)'를 붙인다 */
  const eg = text => (/^예[):]/.test(text) ? text : `예) ${text}`);
  function renderHints() {
    if (isWork()) return;
    const ex = groupExample();
    ['goal', 'difficulty', 'appName'].forEach(k => {
      $(`[data-bind="${k}"]`).placeholder = eg(ex ? ex.data[k] : D.PLACEHOLDERS.lesson[k]);
    });
  }

  /* ───────── 02: 성취기준 찾기 ─────────
     교과 → 과목 → 성취기준 순서로 고르거나, 낱말·코드로 찾는다. 자료(standards.js)는 이 화면에 처음 올 때 불러온다.
     자료 형식: { source, subjects: [{ g: 교과, k: 과목 구분(전문 교과만), s: 과목, lv: 학교급·학년, items: [[코드, 문장], …] }] } */
  let STD = null;
  let stdAsked = false;
  /* 중학교 → 고등학교 → 초등학교 순서로 보여 준다 */
  const LEVELS = ['중학교', '고등학교', '초등학교'];
  const levelOf = s => (/^중/.test(s.lv) ? 0 : /^초/.test(s.lv) ? 2 : 1);
  const stdOrder = () => STD.subjects.map((s, i) => ({ s, i })).sort((a, b) => levelOf(a.s) - levelOf(b.s) || a.i - b.i);
  /* 지금 고른 교과·과목(목록에서의 순번)·검색어, 한 번에 보여 줄 개수 */
  const stdUi = { group: '', subject: '', q: '', limit: 30 };
  function loadStandards() {
    if (stdAsked) return;
    stdAsked = true;
    const done = () => { STD = window.STANDARDS || { subjects: [] }; renderStd(); };
    if (window.STANDARDS) { done(); return; }
    const s = document.createElement('script');
    s.src = 'standards.js';
    s.onload = done;
    s.onerror = done;   // 자료를 못 불러와도 직접 입력으로 계속 쓸 수 있다
    document.head.appendChild(s);
  }

  function renderStd() {
    if (isWork()) return;
    if (!STD) { loadStandards(); return; }
    const subs = STD.subjects || [];
    $('#std').hidden = !subs.length;
    if (!subs.length) return;
    const groups = Array.from(new Set(subs.map(s => s.g)));
    const total = subs.reduce((n, s) => n + s.items.length, 0);
    /* note = 실리지 않은 교과 안내(standards.js) */
    $('#stdInfo').textContent = [STD.source, STD.note,
      `성취기준 ${total.toLocaleString('ko-KR')}개`].filter(Boolean).join(' · ');
    const opt = (v, text, cur) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(text)}</option>`;
    $('#stdGroup').innerHTML = opt('', '교과 고르기', stdUi.group) + groups.map(g => opt(g, (D.GROUPS.find(x => x.name === g) || {}).label || g, stdUi.group)).join('');
    const sSel = $('#stdSubject');
    /* 학교급으로 묶고, 과목 구분(k)이 있으면 그 이름으로 묶는다: 전문 공통 · 전공 일반 · 전공 실무 */
    const kindOf = s => s.k || LEVELS[levelOf(s)];
    const inGroup = stdOrder().filter(x => stdUi.group && x.s.g === stdUi.group);
    const kinds = Array.from(new Set(inGroup.map(x => kindOf(x.s))));
    sSel.innerHTML = opt('', stdUi.group ? '전체 과목' : '과목 고르기', stdUi.subject) +
      kinds.map(k => `<optgroup label="${esc(k)}">${inGroup.filter(x => kindOf(x.s) === k)
        .map(x => opt(String(x.i), x.s.k || x.s.lv === k ? x.s.s : `${x.s.s} · ${x.s.lv}`, stdUi.subject)).join('')}</optgroup>`).join('');
    sSel.disabled = !stdUi.group;
    $('#stdQ').value = stdUi.q;
    renderStdList();
  }

  function renderStdList() {
    if (!STD || isWork()) return;
    const list = $('#stdList');
    const q = stdUi.q.trim().toLowerCase().replace(/[\[\]]/g, '');
    if (!stdUi.group && !q) {
      list.innerHTML = '<li class="std-empty">교과를 고르거나 낱말을 입력하면 성취기준이 나옵니다.</li>';
      return;
    }
    const terms = q.split(/\s+/).filter(Boolean);
    const rows = [];
    stdOrder().forEach(({ s: sub, i: si }) => {
      if (stdUi.group && sub.g !== stdUi.group) return;
      if (stdUi.subject && String(si) !== stdUi.subject) return;
      sub.items.forEach(([code, text], k) => {
        /* 붙여 쓴 과목 이름·코드(상업경제, 상경01-01)로도 찾을 수 있게 띄어쓰기를 뺀 꼴을 함께 넣는다 */
        const hay = `${code} ${text} ${sub.s} ${code.replace(/ /g, '')} ${sub.s.replace(/ /g, '')}`.toLowerCase();
        if (terms.every(t => hay.includes(t))) rows.push({ sub, key: `${si}:${k}`, code, text });
      });
    });
    if (!rows.length) {
      list.innerHTML = '<li class="std-empty">찾는 성취기준이 없습니다. ‘성취기준’ 칸에 직접 입력해 주세요.</li>';
      return;
    }
    const shown = rows.slice(0, stdUi.limit);
    list.innerHTML = shown.map(r =>
      `<li><button type="button" class="std-item" data-std="${r.key}" ${pressed(S.standard.includes(`[${r.code}]`))}>` +
      `<b>[${esc(r.code)}]</b><span>${esc(r.text)}</span><small>${esc(r.sub.s)} · ${esc(r.sub.lv)}${r.sub.k ? ' ' + esc(r.sub.k) : ''}</small></button></li>`).join('') +
      (rows.length > shown.length
        ? `<li class="std-more"><button type="button" class="text-btn" data-std-more>더 보기 (${rows.length - shown.length}개 남음)</button></li>` : '');
  }

  /* 목록에서 누른 성취기준을 '성취기준' 칸에 넣는다. 이미 들어 있으면 뺀다 */
  function toggleStandard(key) {
    const [si, k] = key.split(':').map(Number);
    const sub = STD.subjects[si];
    const [code, text] = sub.items[k];
    const cur = S.standard.split('\n').map(s => s.trim()).filter(Boolean);
    const at = cur.findIndex(l => l.includes(`[${code}]`));
    if (at >= 0) cur.splice(at, 1);
    else {
      cur.push(`[${code}] ${text}`);
      /* 교과·학년 칸이 비어 있거나 앞서 자동으로 채운 값 그대로면, 고른 과목에 맞춘다 */
      if (!S.subject.trim() || S.subject === S.auto.subject) { S.subject = sub.s; S.auto.subject = sub.s; }
      if (!S.grade.trim() || S.grade === S.auto.grade) { S.grade = sub.lv; S.auto.grade = sub.lv; }
    }
    S.standard = cur.join('\n');
    syncInputs(); renderStdList(); renderHints(); renderDesc(); update();
    const again = $(`[data-std="${key}"]`);
    if (again) again.focus({ preventScroll: true });
    toast(at >= 0 ? '성취기준을 뺐습니다' : '성취기준 칸에 넣었습니다');
  }

  /* ───────── 맛보기(#1.5): 준비된 프롬프트로 맛보기 ───────── */
  function renderTaste() {
    const cur = findIn(D.TASTE, S.taste) || D.TASTE[0];
    $('#tasteChips').innerHTML = D.TASTE.map(t =>
      `<button type="button" class="chip" data-taste="${t.id}" ${pressed(t.id === cur.id)}>${esc(t.label)}</button>`).join('');
    $('#tastePrompt').textContent = cur.prompt;
    $('#tasteEdits').innerHTML = cur.edits.map((text, i) =>
      `<li><p id="tasteEdit${i}">${esc(text)}</p><button type="button" class="btn small" data-copy-from="#tasteEdit${i}">복사</button></li>`).join('');
  }

  /* ───────── 02: 입력 그리기 ───────── */
  const pressed = on => `aria-pressed="${on ? 'true' : 'false'}"`;

  function renderDevices() {
    $('#devices').innerHTML = D.DEVICES.map(d =>
      `<button type="button" class="chip" data-device="${d.id}" ${pressed(S.devices.includes(d.id))}>${esc(d.name)}</button>`).join('');
    $('#times').innerHTML = D.TIMES.map(t =>
      `<button type="button" class="chip" data-time="${t.id}" ${pressed(S.time === t.id)}>${esc(t.name)}</button>`).join('');
    renderEnv();
  }
  /* 접어 둔 '사용 환경'의 지금 값 */
  function renderEnv() {
    const names = D.DEVICES.filter(d => S.devices.includes(d.id)).map(d => d.name).join(', ');
    const time = (D.TIMES.find(t => t.id === S.time) || D.TIMES[1]).name;
    $('#envNow').textContent = [names || '기기를 골라 주세요', time, S.attach ? '자료 함께 올리기' : ''].filter(Boolean).join(' · ');
  }

  /* 카드: 이름 → 무엇을 하는 앱인지(demos.js의 한 줄 설명) → 작은 글씨로 기술명(data.js의 term). '직접 쓰기'에는 기술명이 없다 */
  const typeCap = t => { const d = DEMOS[t.id]; return d ? (isWork() && d.workCap) || d.cap : '원하는 형태를 한 줄로 씁니다'; };

  function renderTypes() {
    /* 카드는 갈래·맡길 곳이 바뀔 때만 다시 만들고, 그 밖에는 선택 표시만 바꾼다.
       (누를 때마다 다시 만들면 마우스를 올려 띄운 미리보기가 끊긴다) */
    const box = $('#types');
    const f = F();
    const key = `${track()}|${S.mode}`;
    if (box.dataset.key !== key) {
      hideTypePv();
      box.dataset.key = key;
      box.innerHTML = typeList().map(view).map(t =>
        `<button type="button" class="type" data-type="${t.id}" ${pressed(f.types.includes(t.id))}><b>${esc(t.name)}</b><small>${esc(typeCap(t))}</small>${t.id === 'custom' ? '' : `<i class="tech">${esc(t.term)}</i>`}</button>`).join('');
    } else {
      $$('.type', box).forEach(b => b.setAttribute('aria-pressed', String(f.types.includes(b.dataset.type))));
    }
    const picked = selectedTypes();
    $('#customWrap').hidden = !f.types.includes('custom');
    $('#say').innerHTML = picked.map(t =>
      `<div class="one"><b>${esc(t.name)} · ${esc(t.term)}</b><q>${esc(t.say)}</q><dl>${
        t.terms.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></div>`).join('');
    renderAddons();
    renderIo();
  }

  /* 업무 및 기타: 자료를 다루는 형태(엑셀 정리·대시보드·문서 만들기)를 골랐는가 */
  const needIo = () => isWork() && F().types.some(id => D.WORK_IO.must.includes(id));

  /* '들어오는 자료 · 나와야 하는 결과' 칸의 예시 글과 '꼭 / 안 써도 됨' 표시를 고른 형태에 맞춘다 */
  function renderIo() {
    if (!isWork()) return;
    const must = needIo();
    const first = F().types.find(id => D.WORK_IO.ex[id]);
    const ex = D.WORK_IO.ex[first] || D.WORK_IO.ex.base;
    $('[data-bind="input"]').placeholder = (first ? '예) ' : '') + ex[0];
    $('[data-bind="output"]').placeholder = (first ? '예) ' : '') + ex[1];
    ['#ioEmIn', '#ioEmOut'].forEach(sel => {
      const em = $(sel);
      em.textContent = must ? '꼭 써 주세요' : '자료를 다루지 않는 앱이면 안 써도 됩니다';
      em.classList.toggle('must', must);
    });
  }

  function visibleAddons() {
    const f = F();
    const t = track();
    return D.ADDONS.filter(a => (!a.track || a.track === t) && !(a.hideFor && a.hideFor.some(id => f.types.includes(id))));
  }

  function renderAddons() {
    const f = F();
    const list = visibleAddons();
    $('#addons').innerHTML = list.map(a =>
      `<button type="button" class="chip" data-addon="${a.id}" title="${esc(a.gloss)}" ${pressed(f.addons.includes(a.id))}>${esc(a.name)}</button>`).join('');
    /* 고른 기능이 무엇인지 아래에 풀어 쓴다 (마우스 올리기가 없는 화면에서도 보이게) */
    const on = list.filter(a => f.addons.includes(a.id));
    const gloss = $('#addonGloss');
    gloss.hidden = !on.length;
    gloss.innerHTML = on.map(a => `<li><b>${esc(a.name)}</b>${esc(a.gloss)} (${esc(a.term)})</li>`).join('');
    $('#addNow').textContent = on.length ? on.map(a => a.name).join(', ') : '안 골라도 됩니다';
  }

  function renderStyles() {
    const f = F();
    const acc = D.ACCENTS.find(a => a.id === f.accent) || D.ACCENTS[0];
    $('#styles').style.setProperty('--acc', acc.hex);
    $('#styles').innerHTML = D.STYLES.map(s => {
      const pv = s.id === 'custom'
        ? '<span class="pvw lk-custom" aria-hidden="true"><em>✎</em><small>내가 쓰는 분위기</small></span>'
        : `<span class="pvw lk-${s.look}" style="--b:${s.bg};--i:${s.ink};--c:${s.card}" aria-hidden="true"><i></i><i></i><span><u></u><s></s></span></span>`;
      return `<button type="button" class="style" data-style="${s.id}" ${pressed(f.style === s.id)}>${pv}<b>${esc(s.name)}</b></button>`;
    }).join('');
    $('#customStyleWrap').hidden = f.style !== 'custom';
    $('#accents').innerHTML = D.ACCENTS.map(a =>
      `<button type="button" class="sw" data-accent="${a.id}" style="--c:${a.hex}" ${pressed(f.accent === a.id)}><i aria-hidden="true"></i>${esc(a.name)}</button>`).join('');
  }

  /* 앱 설명 칸의 예시 글을 고른 형태에 맞춘다. 빈칸일 때는 그 글을 그대로 넣고 고쳐 쓸 수 있다 */
  function descExample() {
    const types = selectedTypes();
    const ex = !isWork() && !types.length ? groupExample() : null;
    return ex ? '예)\n' + ex.data.desc : exampleText(types);
  }
  function renderDesc() { $('#desc').placeholder = descExample(); }
  $('#descFill').addEventListener('click', () => {
    F().desc = descExample().replace(/^예\)\n/, '');
    syncInputs(); update();
    $('#desc').focus();
    toast('예시 글을 넣었습니다. 내 앱에 맞게 고쳐 쓰세요');
  });

  function renderMode() {
    $$('#mode button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === S.mode)));
    $('#modeNow').textContent = S.mode === 'agent' ? '코딩 에이전트용으로 쓰는 중' : '아니라면 그대로 두세요';
    $('#libBox').hidden = S.mode !== 'agent';
  }

  function syncInputs() {
    $$('[data-bind]').forEach(el => {
      const k = el.dataset.bind;
      const o = owner(k);
      if (el.type === 'checkbox') el.checked = !!o[k];
      else el.value = o[k] || '';
      if (el.tagName === 'TEXTAREA') grow(el);
    });
    $$('[data-fix]').forEach(el => { el.value = S.fix[el.dataset.fix] || ''; });
    const link = $('#link');
    if (link) link.value = S.link;
  }

  /* field-sizing을 지원하지 않는 브라우저를 위한 높이 맞춤 */
  function grow(el) {
    if (window.CSS && CSS.supports && CSS.supports('field-sizing', 'content')) return;
    if (el.classList.contains('code')) return;
    if (!el.offsetParent) return;
    el.style.height = 'auto';
    el.style.height = el.scrollHeight + 2 + 'px';
  }

  /* ───────── 프롬프트 조립 ───────── */
  /* 고른 형태가 모두 사이트(아카이브)일 때만 사이트용 문장을 쓴다 (수업 쪽에만 있음) */
  const isSite = () => { const ts = selectedTypes(); return !isWork() && ts.length > 0 && ts.every(t => t.kind === 'site'); };
  const val = k => (owner(k)[k] || '').trim();
  /* 빈칸 표시: {{이동할 곳|라벨}} — 화면에서는 버튼, 복사할 때는 [라벨] */
  const blank = (focus, label) => `{{${focus}|${label}}}`;

  function requirements() {
    const f = F();
    const hasType = f.types.length > 0;
    const customOk = !f.types.includes('custom') || !!val('customType');
    const typeReq = { label: '결과물 형태', ok: hasType && customOk, focus: hasType ? 'customType' : 'types' };
    const styleReq = { label: '분위기', ok: !!val('customStyle'), focus: 'customStyle', skip: f.style !== 'custom' };
    const descReq = { label: '앱 설명', ok: !!val('desc'), focus: 'desc' };
    if (isWork()) {
      const io = needIo();
      return [typeReq, styleReq,
        { label: '들어오는 자료', ok: !!val('input'), focus: 'input', skip: !io },
        { label: '나와야 하는 결과', ok: !!val('output'), focus: 'output', skip: !io },
        descReq].filter(r => !r.skip);
    }
    const site = isSite();
    return [
      /* 성취기준을 목록에서 고르면 과목·학년도 함께 채워지므로 맨 앞에 둔다 */
      { label: '성취기준', ok: !!val('standard'), focus: 'standard', skip: site },
      { label: '과목·학년', ok: !!val('subject') && !!val('grade'), focus: val('subject') ? 'grade' : 'subject' },
      { label: '학습 목표', ok: !!val('goal'), focus: 'goal', skip: site },
      typeReq, styleReq, descReq,
    ].filter(r => !r.skip);
  }

  /* 형태 이름: '직접 쓰기'는 입력한 글로 바꾼다 */
  const typeName = t => (t.id === 'custom' ? (val('customType') || blank('customType', '결과물 형태')) : t.name);

  /* "○○을(를) 만들어 주세요"의 ○○ */
  function objectPhrase(ts) {
    if (!ts.length) return `${blank('types', '결과물 형태')}를`;
    if (ts.length > 1) return '웹앱을';
    const one = ts[0];
    if (one.id !== 'custom') return one.obj;
    return val('customType') ? `"${val('customType')}" 형태의 웹앱을` : `${blank('customType', '결과물 형태')}를`;
  }

  /* 결과물 형태와 기술 스택 (두 갈래 공통). dataLine = 마지막 줄(내용을 한곳에 모으기) */
  function techLines(ts, dataLine) {
    const tech = [`형태: ${ts.length ? ts.map(typeName).join(' + ') : blank('types', '결과물 형태')}`];
    /* 형태가 여러 개면 형태별로 묶어서 적는다 */
    ts.forEach(t => {
      if (ts.length > 1) tech.push({ sub: typeName(t) });
      t.tech.forEach(l => tech.push(l));
    });
    if (ts.length > 1) tech.push({ sub: '공통' });
    visibleAddons().filter(a => F().addons.includes(a.id)).forEach(a => tech.push((isWork() && a.workLine) || a.line));
    if (S.mode === 'chat') {
      tech.push('모든 코드를 index.html 파일 하나에 담아 주세요(HTML·CSS·JavaScript 포함). 라이브러리는 CDN 주소로 불러옵니다.');
      tech.push('설치나 빌드 없이 파일을 열면 바로 동작하고, 네티파이(Netlify)나 버셀(Vercel)에 그대로 올릴 수 있어야 합니다.');
      tech.push('외부 이미지 파일은 쓰지 말고 도형·아이콘·이모지로 구성해 주세요.');
    } else {
      tech.push('Vite 프로젝트로 구성해 주세요. 화면과 상태가 많으면 React와 Tailwind CSS를 사용합니다.');
      tech.push('npm run build로 배포용 결과물이 만들어지고, 네티파이(Netlify)나 버셀(Vercel)에 배포할 수 있어야 합니다.');
    }
    tech.push(dataLine);
    return tech;
  }

  /* 디자인 (두 갈래 공통). mid = 글꼴 다음 줄, tail = 줄바꿈 규칙 다음 줄 */
  function designLines(mid, tail) {
    const f = F();
    const acc = D.ACCENTS.find(a => a.id === f.accent) || D.ACCENTS[0];
    const sty = D.STYLES.find(s => s.id === f.style) || D.STYLES[0];
    const base = sty.id === 'custom'
      ? [
        `분위기: ${val('customStyle') || blank('customStyle', '원하는 분위기')}`,
        '색: 강조색은 {accent}입니다. 위 분위기에 맞게 바탕색과 글자색을 정하고, 글자와 바탕의 대비는 4.5:1 이상으로 맞춥니다.',
      ]
      : sty.lines;
    const design = base.map(l => l.replace('{accent}', `${acc.name}(${acc.hex})`));
    design.push('글꼴: Pretendard(읽기 쉬운 한글 글꼴), 본문 16px 이상, 줄 간격 1.6 이상, 제목과 본문의 크기 차이를 분명하게 합니다.');
    design.push(mid);
    design.push('한글 단어가 줄 중간에서 끊기지 않게 word-break: keep-all을 적용해 주세요.');
    design.push('좁은 화면에서는 옆으로 나란한 칸을 위아래로 쌓고, 버튼과 누르는 칸은 손가락으로 누르기 쉬운 크기(가로세로 44px 이상)로 해 주세요.');
    if (tail) design.push(tail);
    if (val('styleNote')) design.push(`추가 요청: ${val('styleNote')}`);
    return design;
  }

  /* 피드백·접근성·완료 조건의 기본 문장 */
  function checkLines(group) {
    const site = isSite();
    return D.CHECKS.filter(c => c.group === group)
      .map(c => (isWork() ? c.workLine : (site && c.siteLine) || c.line))
      .filter(Boolean);
  }

  const lines = k => val(k).split(/\n+/).map(s => s.trim()).filter(Boolean);

  function howLines() {
    const how = [
      '만들기 전에 요구사항과 화면 흐름을 5줄 이내로 요약하고, 사용할 기술 구성을 알려 주세요.',
      '결정에 꼭 필요한 정보가 빠졌다면 추측하지 말고 먼저 질문해 주세요.',
      '위에 적은 기능만 먼저 구현해 주세요. 더 넣고 싶은 기능은 구현하지 말고 맨 끝에 "확장 아이디어"로만 적어 주세요.',
    ];
    how.push(S.mode === 'chat'
      ? '완성된 index.html 코드는 생략 없이 처음부터 끝까지 한 번에 보여 주세요.'
      : '구현이 끝나면 직접 실행해 완료 조건을 하나씩 확인하고, 확인하지 못한 항목은 따로 알려 주세요.');
    return how;
  }

  function buildSections() {
    return isWork() ? buildWork() : buildLesson();
  }

  /* 업무 및 기타: 역할 → 형태·기술 → 디자인 → 앱 설명 → 사용성·접근성 → 완료 조건 → 추가 요청 → 작업 방식 */
  function buildWork() {
    const ts = selectedTypes();
    const out = [];

    const role = [
      '당신은 베테랑 프론트엔드 개발자이자, 사용자 관점에서 화면을 설계하는 UX/UI 디자이너입니다.',
      `${objectPhrase(ts)} 만들어 주세요.`,
    ];
    if (ts.length > 1) role.push(`한 앱 안에 다음 형태를 함께 담습니다: ${ts.map(typeName).join(' / ')}`);
    if (val('appName')) role.push(`이름은 "${val('appName')}"입니다.`);
    role.push('꼭 필요한 기능부터 단순하고 정확하게 만들어 주세요. 화려한 효과보다, 처음 보는 사람도 설명 없이 바로 쓸 수 있는 화면이 먼저입니다.');
    out.push({ title: '역할 및 목적', lines: role, plain: true });

    out.push({ title: '결과물 형태와 기술 스택', lines: techLines(ts,
      '화면에 들어갈 내용(문구·항목·예시 자료)은 코드 맨 위 한곳에 모아, 제가 직접 고치기 쉽게 해 주세요.') });

    out.push({ title: '디자인', lines: designLines(
      '한 화면에서 가장 중요한 정보와 버튼이 먼저 눈에 띄게 하고, 설명 글은 짧게 써 주세요.',
      '움직임은 상태가 바뀌었음을 알려 주는 곳에만 짧게 쓰고, 기기의 "움직임 줄이기" 설정을 따라 주세요.') });

    /* 들어오는 자료와 나와야 하는 결과: 자료를 다루는 형태는 비어 있으면 빈칸으로 표시한다 */
    const must = needIo();
    const one = k => val(k).replace(/\s*\n+\s*/g, ' ');
    if (must || one('input') || one('output') || F().attachFile) {
      const io = [];
      if (must || one('input')) io.push(`들어오는 자료(입력): ${one('input') || blank('input', '들어오는 자료')}`);
      if (must || one('output')) io.push(`나와야 하는 결과(출력): ${one('output') || blank('output', '나와야 하는 결과')}`);
      if (F().attachFile) io.push('함께 첨부한 예시 파일의 열 이름·형식·양식을 기준으로 만들어 주세요. 파일에 없는 열이나 값은 지어내지 마세요.');
      io.push('실제로 들어온 자료가 위 설명과 다르면 추측해서 처리하지 말고, 무엇이 다른지 화면에 알려 주세요.');
      out.push({ title: '들어오는 자료와 나와야 하는 결과', lines: io });
    }

    const desc = lines('desc');
    out.push({
      title: '앱 설명과 작동 방식',
      lead: '아래 설명대로 구현해 주세요. 화면 순서와 기능은 이 설명을 따라 주세요.',
      lines: desc.length ? desc : [blank('desc', '어떤 앱인지, 어떻게 작동하는지')],
    });

    out.push({ title: '사용성과 접근성', lines: checkLines('fb').concat(checkLines('ac')) });
    out.push({ title: '완료 조건', lead: '아래가 모두 확인되면 완성입니다.', lines: checkLines('dn') });

    const extra = lines('extra');
    if (extra.length) out.push({ title: '추가 요청', lines: extra });
    out.push({ title: '작업 방식', lines: howLines() });
    return out;
  }

  /* 성취기준 기반 수업 */
  function buildLesson() {
    const ts = selectedTypes();
    const site = isSite();
    const out = [];

    /* 1. 역할 및 목적 */
    const who = `${val('grade') || blank('grade', '학년')} ${val('subject') || blank('subject', '과목')}`;
    const obj = objectPhrase(ts);
    const role = ['당신은 베테랑 프론트엔드 개발자이자, 학습자 관점에서 화면을 설계하는 UX/UI 디자이너입니다.'];
    if (site) {
      role.push(`${who} 교사가 운영할 ${obj} 만들어 주세요.`);
      if (val('appName')) role.push(`사이트 이름은 "${val('appName')}"입니다.`);
      role.push('이 사이트의 목적은 수업용 웹앱과 학생 결과물을 한곳에 모아, 학생과 동료 교사가 필요한 것을 바로 찾게 하는 것입니다. 꾸밈보다 찾기 쉬운 구성이 먼저입니다.');
    } else {
      role.push(`${who} 수업에서 사용할 ${obj} 만들어 주세요.`);
      if (ts.length > 1) role.push(`한 앱 안에 다음 형태를 함께 담습니다: ${ts.map(typeName).join(' / ')}`);
      if (val('appName')) role.push(`이름은 "${val('appName')}"입니다.`);
      role.push('이 웹앱은 화려함을 보여 주기 위한 것이 아니라, 아래 성취기준을 학생이 달성하도록 돕는 수업 도구입니다. 모든 화면과 기능은 학습 목표에 도움이 되는 만큼만 넣어 주세요.');
    }
    out.push({ title: '역할 및 목적', lines: role, plain: true });

    /* 2. 학습 목표와 근거 */
    const devices = D.DEVICES.filter(d => S.devices.includes(d.id)).map(d => d.name);
    const time = (D.TIMES.find(x => x.id === S.time) || D.TIMES[1]).text;
    const env = site
      ? `사용 환경: ${devices.length ? devices.join(', ') : '휴대전화와 PC'}`
      : `사용 환경: ${time}, ${devices.length ? devices.join(', ') : '노트북·크롬북'}`;
    const goal = [];
    if (site) {
      goal.push('주 사용자: 학생, 동료 교사');
      lines('standard').forEach(s => goal.push(`관련 성취기준: ${s}`));
      goal.push(env);
      goal.push('링크와 설명은 제가 제공한 내용만 사용하고, 비어 있는 곳은 "예시"라고 표시해 주세요.');
    } else {
      const stds = lines('standard');
      if (stds.length) stds.forEach(s => goal.push(`성취기준: ${s}`));
      else goal.push(`성취기준: ${blank('standard', '성취기준')}`);
      /* 어려워하는 점 → 그것을 풀고 이르는 학습 목표 */
      const hard = val('difficulty');
      if (hard) goal.push(`학생이 어려워하는 점: ${hard}`);
      goal.push(`학습 목표: ${hard ? '위의 어려움을 풀고, ' : ''}이 웹앱을 사용한 뒤 학생이 자신의 말로 설명할 수 있어야 하는 것 → ${val('goal') || blank('goal', '학습 목표')}`);
      if (hard) goal.push('앱의 핵심 활동은 학생이 위의 어려움을 풀고 학습 목표에 이르도록 구성해 주세요.');
      goal.push(env);
      goal.push(S.attach
        ? '함께 첨부한 교과서 발췌와 성취기준 파일의 범위 안에서만 내용을 구성해 주세요. 자료에 없는 성취기준·개념·사례는 만들지 말고, 사용한 내용은 자료의 쪽수를 알려 주세요.'
        : '교과 내용은 2022 개정 교육과정과 교과서 범위를 벗어나지 않게 하고, 확실하지 않은 내용은 넣기 전에 저에게 물어봐 주세요.');
    }
    out.push({ title: site ? '사이트 목적과 대상' : '학습 목표와 근거', lines: goal });

    /* 3. 결과물 형태와 기술 스택 */
    out.push({ title: '결과물 형태와 기술 스택', lines: techLines(ts, site
      ? '링크 목록(제목·주소·분류)은 코드 맨 위 한곳에 모아, 교사가 직접 고치기 쉽게 해 주세요.'
      : '수업 내용(카드·문항·수치·설명 글)은 코드 맨 위 한곳에 모아, 교사가 직접 고치기 쉽게 해 주세요.') });

    /* 4. 디자인 */
    out.push({ title: '디자인', lines: designLines(
      site ? '설명 글은 짧게 쓰고, 카드 제목만 봐도 무엇인지 알 수 있게 해 주세요.'
        : '한 화면에는 한 가지 행동만 요구하고, 설명 글은 짧게 써 주세요.',
      site ? '' : '그림과 움직임은 개념 이해를 돕는 곳에만 쓰고, 보기 좋게 만들려고 개념을 다르게 표현하지 마세요.') });

    /* 5. 앱 설명 — 교사가 쓴 글을 줄 단위로 그대로 넣는다 */
    const desc = lines('desc');
    out.push({
      title: site ? '사이트 설명과 작동 방식' : '앱 설명과 작동 방식',
      lead: site
        ? '아래 설명대로 구현해 주세요. 어디에서든 메뉴로 원하는 곳에 바로 갈 수 있게 해 주세요.'
        : '아래 설명대로 구현해 주세요. 페이지 순서와 기능은 이 설명을 따르고, 지금 몇 번째 단계인지와 다음에 할 일을 항상 보여 주세요.',
      lines: desc.length ? desc : [blank('desc', '어떤 앱인지, 어떻게 작동하는지')],
    });

    /* 6. 피드백과 접근성 · 7. 완료 조건 — 교사가 고르지 않아도 항상 들어가는 기본 문장 */
    out.push({ title: site ? '접근성' : '피드백과 접근성', lines: (site ? [] : checkLines('fb')).concat(checkLines('ac')) });
    out.push({ title: '완료 조건', lead: '아래가 모두 확인되면 완성입니다.', lines: checkLines('dn') });

    /* 8. 추가 요청 — 교사가 자유롭게 쓴 내용을 줄 단위로 넣는다 */
    const extra = lines('extra');
    if (extra.length) out.push({ title: '추가 요청', lines: extra });

    /* 9. 작업 방식 */
    out.push({ title: '작업 방식', lines: howLines() });
    return out;
  }

  function promptText() {
    const strip = s => s.replace(/\{\{[^|}]*\|([^}]*)\}\}/g, '[$1]');
    return buildSections().map(sec => {
      const body = [];
      if (sec.lead) body.push(sec.lead);
      sec.lines.forEach(l => {
        if (typeof l !== 'string') body.push(`▸ ${l.sub}`);
        else if (sec.plain || sec.ordered) body.push(l);
        else body.push('- ' + l);
      });
      return `[${sec.title}]\n${body.map(strip).join('\n')}`;
    }).join('\n\n');
  }

  function renderPrompt() {
    const mark = s => esc(s).replace(/\{\{([^|}]*)\|([^}]*)\}\}/g, (_, focus, label) =>
      `<button type="button" class="blank" data-focus="${focus}">${label}</button>`);
    $('#prompt').innerHTML = buildSections().map(sec => {
      const out = [];
      if (sec.lead) out.push(`<p>${esc(sec.lead)}</p>`);
      sec.lines.forEach(l => {
        if (typeof l !== 'string') out.push(`<p class="sub">▸ ${mark(l.sub)}</p>`);
        else if (sec.plain || sec.ordered) out.push(`<p${sec.ordered ? ' class="li"' : ''}>${mark(l)}</p>`);
        else out.push(`<p class="li">- ${mark(l)}</p>`);
      });
      return `<h4>[${esc(sec.title)}]</h4>${out.join('')}`;
    }).join('');

    /* 모호한 말 찾기 */
    const f = F();
    const work = isWork();
    const texts = [work ? '' : S.goal, work ? '' : S.difficulty, work ? f.input : '', work ? f.output : '',
      f.styleNote, f.customStyle, f.extra, f.customType, f.appName, f.desc].join('\n');
    const hits = D.VAGUE.filter(v => (!v.track || v.track === track()) && v.re.test(texts));
    const tips = hits.map(v => `<li><b>“${esc(v.word)}”</b> → ${esc((work && v.workFix) || v.fix)}</li>`);
    /* 앱 설명이 너무 짧으면 무엇을 더 쓸지 알려 준다 */
    const d = val('desc');
    if (d && d.length < 40) {
      tips.push(work
        ? '<li><b>앱 설명이 짧습니다</b> → 누가 왜 쓰는지, 무엇이 들어오고 나와야 하는지, 화면별 기능을 써 주세요</li>'
        : '<li><b>앱 설명이 짧습니다</b> → 페이지별로 어떤 기능이 있으면 좋을지 써 주세요</li>');
    }
    /* 채팅 AI(파일 하나)인데 설치·빌드가 필요한 도구를 적었으면 알려 준다 */
    if (S.mode === 'chat' && /React|리액트|Vue|뷰\b|Node\.?js|노드|Vite|npm|shadcn|Next\.?js/i.test(`${f.extra}\n${f.desc}`)) {
      tips.push('<li><b>대화창 AI로는 어려운 도구가 있습니다</b> → React·Vue·Node.js·shadcn/ui는 코딩 에이전트로 만들 때 씁니다</li>');
    }
    $('#vague').innerHTML = tips.join('');
    $('#descFill').hidden = !!d;
    renderLibInsert();
    renderAttach();
  }

  function update() { renderPrompt(); renderSteps(); renderUndo(); renderBar(); save(); }

  /* ───────── 02: 입력 처리 ───────── */
  document.addEventListener('input', e => {
    const el = e.target;
    if (el.dataset.bind) {
      const k = el.dataset.bind;
      owner(k)[k] = el.type === 'checkbox' ? el.checked : el.value;
      if (el.tagName === 'TEXTAREA') grow(el);
      /* 과목·학년을 쓰면 그에 가까운 예시 글로 바꾸고, 성취기준을 고치면 목록의 선택 표시를 맞춘다 */
      if (k === 'subject' || k === 'grade') { renderHints(); renderDesc(); }
      else if (k === 'standard') renderStdList();
      if (k === 'attach') renderEnv();
      update();
    } else if (el.dataset.fix) {
      S.fix[el.dataset.fix] = el.value;
      /* 03과 05에 같은 칸이 있으므로 함께 맞춘다 */
      $$(`[data-fix="${el.dataset.fix}"]`).forEach(x => { if (x !== el) x.value = el.value; });
      renderFix(); save();
    } else if (el.dataset.code) {
      onCode(el.dataset.code);
    } else if (el.id === 'link') {
      S.link = el.value; S.opened = false;
      save(); renderLinkMsg(); renderReLink(); renderBar();
    } else if (el.id === 'stdQ') {
      stdUi.q = el.value; stdUi.limit = 30;
      renderStdList();
    }
  });

  /* 성취기준 찾기: 교과·과목 고르기 */
  document.addEventListener('change', e => {
    const el = e.target;
    if (el.id === 'stdGroup') {
      stdUi.group = el.value; stdUi.subject = ''; stdUi.limit = 30;
      renderStd(); renderHints(); renderDesc();
    } else if (el.id === 'stdSubject') {
      stdUi.subject = el.value; stdUi.limit = 30;
      renderStdList(); renderHints(); renderDesc();
    }
  });

  function toggle(list, id) {
    const i = list.indexOf(id);
    if (i >= 0) list.splice(i, 1); else list.push(id);
  }

  /* 빈칸을 누르면 그 칸으로 간다 (접혀 있으면 펼친다) */
  function focusTarget(key) {
    /* 성취기준은 직접 쓰기보다 목록에서 고르는 편이 쉬우므로, 찾기 상자로 데려간다 */
    const finder = key === 'standard' && !$('#std').hidden;
    const el = finder ? $('#stdGroup') : key === 'types' ? $('#types .type') : fieldOf(key);
    if (!el) return;
    const fold = el.closest('details');
    if (fold) fold.open = true;
    const step = finder ? $('#st1') : key === 'types' ? $('#st2') : null;
    (step || el.closest('.f') || el).scrollIntoView({ block: step ? 'start' : 'center', behavior: calm() ? 'auto' : 'smooth' });
    el.focus({ preventScroll: true });
  }
  const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.addEventListener('click', e => {
    const b = e.target.closest('button, a');
    if (!b) return;
    const d = b.dataset;
    const f = F();

    if (d.focus !== undefined) { focusTarget(d.focus); return; }
    if (d.taste) { S.taste = d.taste; renderTaste(); save(); $(`[data-taste="${d.taste}"]`).focus(); return; }
    if (d.std) { toggleStandard(d.std); return; }
    if (d.stdMore !== undefined) { stdUi.limit += 30; renderStdList(); return; }
    if (d.mfix) { S.mfix = d.mfix; save(); renderMobileFix(); $(`[data-mfix="${d.mfix}"]`).focus({ preventScroll: true }); return; }
    if (d.device) { toggle(S.devices, d.device); renderDevices(); update(); return; }
    if (d.time) { S.time = d.time; renderDevices(); update(); return; }
    if (d.type) {
      toggle(f.types, d.type);
      renderTypes(); renderDesc(); update();
      /* 터치·펜 화면에는 마우스 올리기가 없으므로, 카드를 눌러 골랐을 때 예시를 보여 준다.
         예시 영상이 두 번쯤 돈 뒤, 또는 다른 곳을 누르거나 화면을 움직이면 닫힌다 */
      if (lastPointer !== 'mouse') {
        if (f.types.includes(d.type)) { showTypePv(b, 'touch'); pvTimer = setTimeout(hideTypePv, 12000); }
        else hideTypePv();
      }
      if (d.type === 'custom' && f.types.includes('custom')) $('[data-bind="customType"]').focus();
      return;
    }
    if (d.addon) { toggle(f.addons, d.addon); renderAddons(); update(); return; }
    if (d.style) {
      f.style = d.style; renderStyles(); update();
      if (d.style === 'custom') $('[data-bind="customStyle"]').focus();
      return;
    }
    if (d.accent) { f.accent = d.accent; renderStyles(); update(); return; }
    if (d.mode) {
      S.mode = d.mode; renderMode(); renderTypes(); renderFix(); renderMobileFix(); update(); return;
    }
    if (b.id === 'reset') {
      const msg = isWork()
        ? '업무 앱에 쓴 내용을 모두 지울까요? (수업 앱에 쓴 내용은 그대로 남습니다)'
        : '수업 앱에 쓴 내용을 모두 지울까요? (업무 앱에 쓴 내용은 그대로 남습니다)';
      if (!confirm(msg)) return;
      if (isWork()) S.work = freshWork();
      else {
        const keep = { track: S.track, work: S.work, mode: S.mode, review: S.review, fix: S.fix, host: S.host, link: S.link, opened: S.opened, adv: S.adv, taste: S.taste, mfix: S.mfix };
        S = Object.assign(fresh(), keep);
        stdUi.group = ''; stdUi.subject = ''; stdUi.q = ''; stdUi.limit = 30;
      }
      exUi[track()] = ''; exUndo = null;
      renderAll(); renderBar(); save(); window.scrollTo(0, 0); return;
    }
    /* 02의 마지막 버튼: 복사가 되면 바로 03으로 넘어간다 */
    if (d.copyGo !== undefined) {
      copy(promptText(), b, '프롬프트를 복사했습니다. AI에 붙여넣으세요').then(ok => { if (ok) location.hash = '#3'; });
      return;
    }
    if (d.copyPrompt !== undefined) { copy(promptText(), b, '프롬프트를 복사했습니다'); return; }
    if (d.copyFrom) { copy($(d.copyFrom).textContent, b, d.copyMsg || '복사했습니다'); return; }
    if (d.save) { saveCode(d.save); return; }
    if (d.size) { setPvSize(b); return; }
    if (d.host) {
      const at = ['#hosts', '#reHost', '#advKeep'].find(sel => b.closest(sel));
      S.host = d.host; save(); renderHost(); renderAdv();
      const again = $(`${at} [data-host="${d.host}"]`);
      if (again) again.focus({ preventScroll: true });
      return;
    }
    if (d.adv) {
      S.adv = d.adv; save(); renderAdv();
      $(`#advPick [data-adv="${d.adv}"]`).focus({ preventScroll: true });
      return;
    }
    if (d.copyLink !== undefined) { copy(fullUrl(S.link), b, '학생 링크를 복사했습니다'); return; }
  });

  /* ───────── 복사 ───────── */
  let toastTimer = 0;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
  }

  async function copy(text, btn, msg) {
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; }
    catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
      ta.remove();
    }
    toast(ok ? msg : '복사하지 못했습니다. 글을 직접 선택해 복사해 주세요');
    if (ok && btn && btn.classList.contains('primary')) {
      btn.classList.add('done');
      setTimeout(() => btn.classList.remove('done'), 1800);
    }
    return ok;
  }

  /* ───────── 03: 받은 코드 미리보기·저장 ───────── */
  function extractHtml(raw) {
    const s = raw.trim();
    const blocks = [];
    const re = /```[a-zA-Z]*[ \t]*\r?\n([\s\S]*?)```/g;
    let m;
    while ((m = re.exec(s))) blocks.push(m[1].trim());
    if (blocks.length) {
      const html = blocks.filter(b => /<html|<!doctype|<body|<div|<script/i.test(b));
      return (html.length ? html : blocks).sort((a, b) => b.length - a.length)[0];
    }
    return s;
  }

  /* 미리보기 창은 저장소가 막혀 있어, 저장을 쓰는 앱이 멈추지 않도록 임시 저장소를 넣어 줍니다. */
  const SHIM = '<script>(function(){try{window.localStorage.getItem("_")}catch(e){var mk=function(){var m={};return{getItem:function(k){return Object.prototype.hasOwnProperty.call(m,k)?m[k]:null},setItem:function(k,v){m[k]=String(v)},removeItem:function(k){delete m[k]},clear:function(){m={}},key:function(i){return Object.keys(m)[i]||null},get length(){return Object.keys(m).length}}};try{Object.defineProperty(window,"localStorage",{configurable:true,value:mk()});Object.defineProperty(window,"sessionStorage",{configurable:true,value:mk()})}catch(e2){}}})();<\/script>';

  function withShim(code) {
    if (/<head[^>]*>/i.test(code)) return code.replace(/<head[^>]*>/i, m => m + SHIM);
    if (/<html[^>]*>/i.test(code)) return code.replace(/<html[^>]*>/i, m => m + SHIM);
    if (/^\s*<!doctype[^>]*>/i.test(code)) return code.replace(/^\s*<!doctype[^>]*>/i, m => m + SHIM);
    return SHIM + code;
  }

  /* 코드 상자: 03(받은 코드)과 05(고친 코드)에서 함께 쓴다. 붙여넣으면 바로 아래에 앱이 열린다.
     index.html의 data-codebox="make|fix" 자리에 그려지고, 저장 버튼은 data-save="make|fix" 이다 */
  const codes = { make: { text: '', saved: false }, fix: { text: '', saved: false } };
  const boxOf = key => $(`[data-codebox="${key}"]`);
  $$('[data-codebox]').forEach(box => {
    const key = box.dataset.codebox;
    box.innerHTML = `
      <textarea class="code" data-code="${key}" rows="6" spellcheck="false" aria-label="AI가 준 코드 붙여넣기" placeholder="여기를 누르고 붙여넣기 (Ctrl+V · 맥은 ⌘+V)"></textarea>
      <p class="msg" data-code-msg role="status" aria-live="polite"></p>
      <div class="pv" hidden>
        <div class="pv-bar">
          <b>내 앱 미리보기</b>
          <div class="seg small" role="group" aria-label="화면 크기">
            <button type="button" aria-pressed="true" data-size="pc">PC</button>
            <button type="button" aria-pressed="false" data-size="phone">휴대전화</button>
          </div>
        </div>
        <div class="pv-stage">
          <iframe title="받은 코드 미리보기" sandbox="allow-scripts allow-forms allow-modals allow-pointer-lock"></iframe>
        </div>
        <p class="note">카메라와 저장 기능은 배포한 주소에서 확인합니다.</p>
      </div>`;
  });

  /* 붙여넣은 글을 살펴본다. err = 쓸 수 없음, warn = 쓸 수는 있지만 잘린 것 같음 */
  function checkCode(key) {
    const code = extractHtml($(`[data-code="${key}"]`).value);
    if (!code) return { code: '', err: '먼저 AI가 준 코드를 위 칸에 붙여넣어 주세요.' };
    if (!/<[a-z!][\s\S]*>/i.test(code)) return { code: '', err: '코드가 아니라 설명 글인 것 같습니다. 코드의 ‘복사’ 단추를 눌러 다시 붙여넣어 주세요.' };
    if (!/<(!doctype|html|body|script|style)\b/i.test(code) && /^\s*(import .* from|export default)/m.test(code)) {
      return { code: '', err: '바로 열 수 없는 형식(React)입니다. AI에게 “index.html 파일 하나로 다시 만들어 줘”라고 부탁하세요.' };
    }
    if (!/<\/html>/i.test(code)) return { code, warn: '코드가 끝까지 오지 않은 것 같습니다. AI에게 “전체 코드를 생략 없이, 코드 블록 하나로 보여 줘”라고 부탁해 다시 붙여넣으세요.' };
    return { code };
  }
  function showMsg(el, text, bad) { el.textContent = text; el.classList.toggle('err', !!bad); }

  let codeTimer = 0;
  function onCode(key) {
    codes[key].text = $(`[data-code="${key}"]`).value;
    codes[key].saved = false;
    showMsg($(`[data-save-msg="${key}"]`), '');
    renderBar();
    clearTimeout(codeTimer);
    codeTimer = setTimeout(() => openPreview(key), 350);
  }
  function openPreview(key) {
    const box = boxOf(key);
    const pv = $('.pv', box);
    if (!codes[key].text.trim()) { pv.hidden = true; $('iframe', pv).srcdoc = ''; showMsg($('[data-code-msg]', box), ''); return; }
    const r = checkCode(key);
    showMsg($('[data-code-msg]', box), r.err || r.warn || '✓ 아래에 앱이 열렸습니다. 직접 눌러 보세요.', r.err || r.warn);
    pv.hidden = !r.code;
    $('iframe', pv).srcdoc = r.code ? withShim(r.code) : '';
  }
  function setPvSize(btn) {
    $$('button', btn.parentElement).forEach(x => x.setAttribute('aria-pressed', String(x === btn)));
    $('.pv-stage', btn.closest('.pv')).classList.toggle('phone', btn.dataset.size === 'phone');
  }
  function saveCode(key) {
    const r = checkCode(key);
    if (!r.code) {
      showMsg($(`[data-save-msg="${key}"]`), key === 'make' ? '②에 코드를 먼저 붙여넣어 주세요.' : r.err, true);
      const ta = $(`[data-code="${key}"]`);
      ta.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' });
      ta.focus({ preventScroll: true });
      return;
    }
    const url = URL.createObjectURL(new Blob([r.code], { type: 'text/html;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'index.html';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    codes[key].saved = true;
    showMsg($(`[data-save-msg="${key}"]`), '✓ 저장했습니다. ‘다운로드’ 폴더에 있습니다.');
    renderBar();
  }

  /* 점검표: 고른 갈래의 항목을 보여 준다 */
  const reviewList = () => (isWork() ? D.REVIEW_WORK : D.REVIEW);
  function renderReviewCount() {
    const list = reviewList();
    const done = list.filter(([id]) => S.review.includes(id)).length;
    const c = $('#reviewCount');
    c.textContent = `${done}/${list.length}`;
    c.classList.toggle('all', done === list.length);
  }

  function renderReview() {
    $('#review').innerHTML = reviewList().map(([id, ask, how]) =>
      `<label class="tick"><input type="checkbox" data-review="${id}" ${S.review.includes(id) ? 'checked' : ''}><span><b>${esc(ask)}</b><small>${esc(how)}</small></span></label>`).join('');
    renderReviewCount();
  }

  $('#review').addEventListener('change', e => {
    const id = e.target.dataset.review;
    if (!id) return;
    toggle(S.review, id);
    renderReviewCount();
    save();
  });

  /* 03 ①: 프롬프트에 '함께 첨부한 자료'가 들어갔을 때만, 파일도 올리라고 알려 준다 */
  function renderAttach() {
    const on = isWork() ? F().attachFile : S.attach;
    const el = $('#attachLine');
    el.hidden = !on;
    el.innerHTML = isWork() ? '<b>예시 파일도 함께 올립니다.</b> 이름·번호 같은 개인정보는 지운 파일을 쓰세요.' : '<b>교과서 PDF 같은 자료 파일도 함께 올립니다.</b>';
  }

  /* 수정 요청 만들기: 03과 05에서 함께 쓴다 (비어 있는 칸은 갈래별 예시로 채운다).
     대화창 AI는 고친 부분만 보여 주는 일이 잦아서, 전체 코드를 달라는 말을 늘 붙인다 */
  const FULL_CODE = '고친 전체 코드를 생략 없이, 코드 블록 하나로 다시 보여 줘.';
  const withFull = text => (S.mode === 'chat' ? `${text}\n${FULL_CODE}` : text);
  $$('[data-fixbox]').forEach((box, i) => {
    box.innerHTML = `
      <div class="fix">
        <label class="f"><span>어디에서</span><input type="text" data-fix="where" autocomplete="off"></label>
        <label class="f"><span>지금은</span><input type="text" data-fix="now" autocomplete="off"></label>
        <label class="f"><span>이렇게 되어야 한다</span><input type="text" data-fix="want" autocomplete="off"></label>
      </div>
      <div class="req">
        <div><small>AI에게 보낼 부탁 글</small><p id="fixOut${i}" data-fix-out></p></div>
        <button type="button" class="btn small" data-copy-from="#fixOut${i}">복사</button>
      </div>`;
  });
  function renderFix() {
    const ex = D.FIX_EX[track()];
    $$('[data-fix]').forEach(el => { el.placeholder = eg(ex[el.dataset.fix]); });
    const one = k => S.fix[k].trim() || ex[k];
    const text = withFull(`[수정 요청]\n- 어디에서: ${one('where')}\n- 지금은: ${one('now')}\n- 이렇게 되어야 한다: ${one('want')}\n${ex.after}`);
    $$('[data-fix-out]').forEach(el => { el.textContent = text; });
    /* 아직 아무것도 쓰지 않았으면 예시 글임을 알린다 */
    const blankAll = !['where', 'now', 'want'].some(k => S.fix[k].trim());
    $$('[data-fix-out]').forEach(el => { el.previousElementSibling.textContent = blankAll ? 'AI에게 보낼 부탁 글 (지금은 예시입니다)' : 'AI에게 보낼 부탁 글'; });
  }

  /* 05 ①: 휴대전화에서 자주 생기는 문제를 고르면 수정 요청 예문이 나온다 */
  function renderMobileFix() {
    const cur = findIn(D.MOBILE_FIXES, S.mfix) || D.MOBILE_FIXES[0];
    $('#mfix').innerHTML = `<div class="chips" role="group" aria-label="휴대전화에서 보이는 문제">${D.MOBILE_FIXES.map(m =>
        `<button type="button" class="chip" data-mfix="${m.id}" ${pressed(m.id === cur.id)}>${esc(m.name)}</button>`).join('')}</div>
      <div class="req"><p id="mfixOut">${esc(withFull(cur.text + '\n' + D.MOBILE_AFTER))}</p><button type="button" class="btn small" data-copy-from="#mfixOut">복사</button></div>`;
  }

  /* ───────── 설명용 그림 ─────────
     로그인한 뒤의 화면은 사진 대신 단순한 그림으로 보여 준다. 실제 사진을 구하면 data.js의 HOSTS에서 sketch를 img로 바꾸면 된다 */
  const ICON = {
    folder: '<svg viewBox="0 0 48 38" aria-hidden="true"><path d="M3 7a4 4 0 0 1 4-4h11l5 5h18a4 4 0 0 1 4 4v19a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4z" fill="#FFD76B" stroke="#0B0B0B" stroke-width="2.4" stroke-linejoin="round"/></svg>',
    file: '<svg viewBox="0 0 30 38" aria-hidden="true"><path d="M3 3h16l8 8v24H3z" fill="#fff" stroke="#0B0B0B" stroke-width="2.4" stroke-linejoin="round"/><path d="M19 3v8h8M10 20l-4 4 4 4M20 20l4 4-4 4" fill="none" stroke="#0B0B0B" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  };
  const fileRow = (name, cls, tag) => `<span class="sk-file ${cls || ''}">${ICON.file}<b><span>${name}</span>${tag ? `<small>${tag}</small>` : ''}</b></span>`;
  const folderBox = (name, files, cls) => `<div class="sk-folder ${cls || ''}"><p>${ICON.folder}<b>${name}</b></p>${files}</div>`;
  const win = (url, body) => `<div class="sk-win"><p class="sk-bar"><i></i><i></i><i></i><u>${url}</u></p><div class="sk-in">${body}</div></div>`;
  const pin = text => `<em class="sk-pin">${text}</em>`;
  const SKETCH = {
    folder: ['다운로드 폴더의 index.html을 바탕화면의 내앱 폴더로 옮기는 그림',
      `<div class="sk-move">${folderBox('다운로드', fileRow('index.html', 'ghost'))}<span class="sk-arrow" aria-hidden="true">→</span>${folderBox('내앱', fileRow('index.html'), 'on')}</div>
       <p class="sk-say">폴더 하나 = 앱 하나 = 주소 하나</p>`],
    replace: ['내앱 폴더에 파일이 둘이면, 옛 파일 index.html을 지우고 새 파일 index (1).html의 이름에서 (1)을 지워 하나만 남기는 그림',
      `<div class="sk-move">${folderBox('내앱', fileRow('index.html', 'bad', '옛 파일: 지우기') + fileRow('index (1).html', '', '새 파일: (1)만 지우기'), 'no')}<span class="sk-arrow" aria-hidden="true">→</span>${folderBox('내앱', fileRow('index.html', '', '새 파일'), 'on')}</div>
       <p class="sk-say">새 파일 하나만, 이름은 index.html</p>`],
    'vc-domain': ['버셀 프로젝트의 Settings, Domains 화면. 짧은 주소는 학생에게 주고, 무작위 글자가 섞인 긴 주소는 주지 않는다',
      win('vercel.com/…/settings/domains', `
        <p class="sk-tabs"><span>Overview</span><span class="on">Settings</span></p>
        <p class="sk-h">Domains</p>
        <p class="sk-line hit"><span class="sk-url">my-app.vercel.app</span>${pin('학생에게 줄 링크')}</p>
        <p class="sk-line no"><span class="sk-url">my-app-x7k2p9q4d-….vercel.app</span><em>✕ 로그인 화면이 뜸</em></p>`)],
    'gh-new': ['깃허브의 새 저장소 화면. 이름을 쓰고, Private을 고르고, Add README를 켠 뒤 Create repository를 누른다',
      win('github.com/new', `
        <p class="sk-form"><i>Repository name</i><span class="sk-field on">my-class-app</span>${pin('① 이름')}</p>
        <p class="sk-form"><i>Choose visibility</i><span class="sk-field on">Private</span>${pin('② 나만 보기')}</p>
        <p class="sk-form"><i>Add README</i><span class="sk-field on">On</span>${pin('③ 켜기')}</p>
        <p class="sk-line"><span class="sk-btn green">Create repository</span>${pin('④ 누르기')}</p>`)],
    'gh-upload': ['깃허브의 파일 올리기 화면. index.html 파일을 끌어다 놓고, Commit directly to the main branch가 골라져 있는지 본 뒤 Commit changes를 누른다',
      win('github.com/…/upload/main', `
        <div class="sk-drop">${ICON.file}<b>index.html</b>${pin('① 파일만 놓기')}</div>
        <p class="sk-radio on"><i></i><span>Commit directly to the main branch</span>${pin('② 이 칸')}</p>
        <p class="sk-radio"><i></i>Create a new branch …</p>
        <p class="sk-line"><span class="sk-btn green">Commit changes</span>${pin('③ 누르기')}</p>`)],
    'gh-edit': ['깃허브에서 index.html을 연 화면. 연필 단추를 누르고, 코드를 바꾼 뒤 Commit changes를 두 번 누른다',
      win('github.com/…/index.html', `
        <p class="sk-line"><b>index.html</b><span class="sk-btn line">✎</span>${pin('① 연필 누르기')}</p>
        <p class="sk-code">&lt;!DOCTYPE html&gt;<br>… 새 코드 전체 …</p>
        <p class="sk-line"><span class="sk-btn green">Commit changes...</span>${pin('② 누르기')}</p>
        <p class="sk-pop"><span>뜨는 창</span><span class="sk-btn green">Commit changes</span>${pin('③ 한 번 더')}</p>`)],
    'vc-git': ['버셀에서 내 프로젝트의 Settings, Git 화면. GitHub를 고르고 저장소를 연결한다',
      win('vercel.com/…/my-app/settings/git', `
        <p class="sk-tabs"><span>my-app</span><span class="on">Settings</span><span class="on">Git</span>${pin('① 여기로')}</p>
        <p class="sk-line hit"><span class="sk-btn">GitHub</span>${pin('② 고르기')}</p>
        <p class="sk-line hit"><span class="sk-url">my-class-app</span>${pin('③ 내 저장소 연결')}</p>`)],
    'nl-git': ['네티파이에서 내 프로젝트의 저장소 연결 화면. Link repository를 누르고 GitHub 저장소를 고른다',
      win('app.netlify.com/…/my-app', `
        <p class="sk-h">Repository</p>
        <p class="sk-line hit"><span class="sk-btn">Link repository</span>${pin('① 누르기')}</p>
        <p class="sk-line hit"><span class="sk-url">my-class-app</span>${pin('② 내 저장소 고르기')}</p>`)],
    'sb-new': ['수파베이스의 새 프로젝트 화면. 이름과 비밀번호를 정하고, 서울을 고르고, RLS를 켠다',
      win('supabase.com/dashboard/new', `
        <p class="sk-form"><i>Project name</i><span class="sk-field on">my-class</span></p>
        <p class="sk-form"><i>Database password</i><span class="sk-field on">••••••••</span>${pin('따로 적어 두기')}</p>
        <p class="sk-form"><i>Region</i><span class="sk-field on">Northeast Asia (Seoul)</span></p>
        <p class="sk-line sk-check"><span>☑ Enable RLS on new tables automatically</span>${pin('켜기')}</p>`)],
    'sb-keys': ['수파베이스의 Connect 창. Project URL과 Publishable key를 복사하고, 비밀 키는 쓰지 않는다',
      win('supabase.com/dashboard/project/…', `
        <p class="sk-tabs"><span>my-class</span><span class="on">Connect</span>${pin('① 누르기')}</p>
        <p class="sk-line hit"><span class="sk-url">https://….supabase.co</span>${pin('② 주소')}</p>
        <p class="sk-line hit"><span class="sk-url">sb_publishable_…</span>${pin('③ 공개 키')}</p>
        <p class="sk-line no"><span class="sk-url">sb_secret_…</span><em>✕ 비밀 키는 쓰지 않음</em></p>`)],
  };
  const sketch = id => `<figure class="sk" role="img" aria-label="${esc(SKETCH[id][0])}"><div aria-hidden="true">${SKETCH[id][1]}</div>${
    /^(nl|vc|gh|sb)-/.test(id) ? '<figcaption>설명용 그림입니다. 실제 화면과 모양이 다를 수 있습니다.</figcaption>' : ''}</figure>`;
  $$('[data-sketch]').forEach(el => { el.innerHTML = sketch(el.dataset.sketch); });

  /* ───────── 04 배포 · 05 수정&재배포: 고른 곳(HOSTS)의 순서 그리기 ───────── */
  const photo = x => `<figure class="shot"><a href="${x.img}" target="_blank" rel="noopener"><img src="${x.img}" width="${x.w}" height="${x.h}" alt="${esc(x.alt)}" loading="lazy"></a><figcaption>사진을 누르면 크게 보입니다</figcaption></figure>`;
  /* 순서 안의 글은 data.js에 우리가 쓴 것이라 <b>를 그대로 쓴다 */
  const outLink = l => `<div class="btns"><a class="btn primary" href="${l[1]}" target="_blank" rel="noopener">${esc(l[0])} ↗</a></div>`;
  const miniList = list => `<ol class="mini">${list.map(p => `<li>${p}</li>`).join('')}</ol>`;
  const moreBox = m => `<details class="more"><summary><b>${esc(m[0])}</b></summary><div class="more-in"><p>${m[1]}</p></div></details>`;
  const troubleBox = (title, hint, list) => `<details class="more boxed">
      <summary><b>${title}</b><span>${hint}</span></summary>
      <div class="more-in"><dl class="trouble">${list.map(([q, a]) => `<div><dt>${q}</dt><dd>${a}</dd></div>`).join('')}</dl></div>
    </details>`;
  const reqBox = (id, text, note) => `<div class="req"><p id="${id}">${note ? `<small>${esc(note)}</small>` : ''}<span>${esc(text)}</span></p><button type="button" class="btn small" data-copy-from="#${id} span">복사</button></div>`;
  /* 04의 순서와 06의 순서를 같은 모양으로 그린다 */
  function stepRow(st, i, key) {
    const req = st.req ? reqBox(`${key}Req${i + 1}`, st.req, st.reqNote) : '';
    const text = `${miniList(st.points)}
      ${st.link ? outLink(st.link) : ''}
      ${st.warn ? `<p class="warn">${st.warn}</p>` : ''}
      ${st.more ? moreBox(st.more) : ''}`;
    const pic = st.img ? photo(st) : st.sketch ? sketch(st.sketch) : '';
    const trouble = (st.trouble || []).concat(st.troubleAlso || []);
    return `<li>
        <b class="num">${i + 1}</b>
        <div class="rbody">
          <p class="sub">${esc(st.sub)}</p>
          <h3>${esc(st.title)}</h3>
          ${pic ? `<div class="split pic"><div>${text}</div>${pic}</div>${req}` : `${req}<div class="solo">${text}</div>`}
          ${trouble.length ? troubleBox('잘 안 되나요?', '보이는 모습으로 찾으세요', trouble) : ''}
        </div>
      </li>`;
  }

  const hostSeg = h => D.HOSTS.map(x => `<button type="button" data-host="${x.id}" ${pressed(x.id === h.id)}>${esc(x.name)}에 올렸어요</button>`).join('');
  const hostNow = () => findIn(D.HOSTS, S.host) || D.HOSTS[0];
  /* 고르는 카드: 04의 올릴 곳, 06의 더할 것 */
  const pickCard = (x, attr, on, words) => `
      <button type="button" class="host" data-${attr}="${x.id}" ${pressed(on)}>
        <span class="host-top"><em>${esc(x.tag)}</em>${x.best ? `<strong>${esc(x.best)}</strong>` : ''}</span>
        <b>${esc(x.name)} <small>${esc(x.en)}</small></b>
        <span class="host-line">${esc(x.line)}</span>
        <span class="host-facts">${x.facts.map(([k, v]) => `<span><i>${esc(k)}</i>${esc(v)}</span>`).join('')}</span>
        <span class="host-pick">${on ? words[0] : words[1]}</span>
      </button>`;

  function renderHost() {
    const h = hostNow();
    $('#hosts').innerHTML = D.HOSTS.map(x => pickCard(x, 'host', x.id === h.id, ['✓ 이 방법으로 합니다', '이 방법으로 바꾸기'])).join('');

    const n = h.steps.length + 1;
    $('#hostSteps').innerHTML = h.steps.map((st, i) => stepRow(st, i, 'host')).join('') + `
      <li class="last">
        <b class="num">${n}</b>
        <div class="rbody">
          <p class="sub">여기까지 확인해야 끝입니다</p>
          <h3>학생처럼 열어 보기</h3>
          <p class="muted">선생님 PC에는 로그인이 되어 있어서, 선생님에게만 열리는 링크도 잘 열리는 것처럼 보입니다.</p>
          <label class="f linkbox"><span>학생에게 줄 링크를 붙여넣으세요</span>
            <input type="text" id="link" inputmode="url" autocomplete="off" spellcheck="false" placeholder="예) https://my-app.${h.id === 'vercel' ? 'vercel' : 'netlify'}.app"></label>
          <div id="linkMsg" role="status" aria-live="polite"></div>
          <ol class="mini">
            <li><b>PC에서</b> 시크릿 창을 열고 링크를 붙여넣습니다. <small>크롬: Ctrl+Shift+N · 맥은 ⌘+Shift+N. 로그인하지 않은 학생과 같은 상태입니다</small></li>
            <li><b>휴대전화에서</b> 와이파이를 끄고 링크를 엽니다. <small>네티파이·버셀에 로그인한 적 없는 휴대전화여야 합니다</small></li>
            <li>첫 화면부터 끝까지 눌러 봅니다.</li>
          </ol>
          <label class="tick big"><input type="checkbox" id="opened" ${S.opened ? 'checked' : ''}><span>로그인도 비밀번호도 없이, 휴대전화에서 앱이 열렸습니다</span></label>
          ${troubleBox('열리지 않나요?', '보이는 화면으로 찾으세요', h.trouble.concat([['학교 와이파이에서만 안 열린다', '휴대전화 데이터로는 열린다면 앱은 정상입니다. 학교 전산 담당 선생님께 학교 인터넷에서 막힌 주소인지 물어보세요.']]))}
        </div>
      </li>`;
    $('#link').value = S.link;

    /* 05: 제목부터 ⑤까지, 처음에 올린 곳에 맞춰 바꾼다 */
    const a = h.again;
    $('#reHost').innerHTML = hostSeg(h);
    $('#reTitle').textContent = a.head[0];
    $('#reLead').textContent = a.head[1];
    $('#reKeep').innerHTML = a.keep;
    $('#reWay').textContent = a.title;
    $('#reSteps').innerHTML = `<div class="split pic"><div>${miniList(a.points)}${outLink(a.link)}<p class="warn">${a.warn}</p>${moreBox(a.more)}</div>${photo(a)}</div>`;
    $('#reCheck').innerHTML = a.check;
    renderLinkMsg();
    renderReLink();
  }

  /* ───────── 06 심화: 고른 것(ADV)의 순서 그리기 ───────── */
  function renderAdv() {
    const a = findIn(D.ADV, S.adv) || D.ADV[0];
    const h = hostNow();
    /* 올린 곳에 따라 달라지는 내용을 합친다 */
    const at = o => (o.byHost ? Object.assign({}, o, o.byHost[h.id]) : o);
    $('#advPick').innerHTML = D.ADV.map(x => pickCard(x, 'adv', x.id === a.id, ['✓ 아래 순서대로 합니다', '이 순서 보기'])).join('');
    $('#advKeep').innerHTML = `<b>먼저 알아 두세요</b>${a.byHost ? `<div class="seg small" role="group" aria-label="처음에 올린 곳">${hostSeg(h)}</div>` : ''}<span>${at(a).keep}</span>`;
    $('#advSteps').innerHTML = a.steps.map((st, i) => stepRow(at(st), i, 'adv')).join('');
    const ag = at(a.agent);
    $('#advAgent').innerHTML = `<details class="more boxed agent"><summary><b>코딩 에이전트(클로드 코드·코덱스)를 쓴다면</b><span>채팅 AI를 쓰면 건너뛰세요</span></summary>
      <div class="more-in"><p>${ag.text}</p>${ag.req ? reqBox('advAgentReq', ag.req) : ''}</div></details>`;
  }

  $('#hostSteps').addEventListener('change', e => {
    if (e.target.id !== 'opened') return;
    S.opened = e.target.checked;
    save(); renderBar();
  });

  /* 붙여넣은 주소가 학생에게 줘도 되는 주소인지 살펴본다 (주소의 모양만 본다. 실제로 열리는지는 사람이 확인한다) */
  const fullUrl = t => { const s = t.trim(); return /^[a-z][a-z0-9+.-]*:/i.test(s) && !/^localhost:/i.test(s) ? s : 'https://' + s; };
  function judgeLink(text) {
    const s = text.trim();
    if (!s) return null;
    let u;
    try { u = new URL(fullUrl(s)); } catch (e) { return { bad: true, msg: '주소가 아닌 것 같습니다. 주소창의 글자를 그대로 복사해 붙여넣으세요.' }; }
    const h = u.hostname.toLowerCase();
    if (!/^https?:$/.test(u.protocol) || /^(localhost|127\.|192\.168\.|10\.|\[?::1)/.test(h)) return { bad: true, msg: '내 컴퓨터에서만 열리는 주소입니다. 위 순서대로 올린 뒤 생긴 주소를 붙여넣으세요.' };
    if (/\s/.test(s) || !h.includes('.')) return { bad: true, msg: '주소가 아닌 것 같습니다. 주소창의 글자를 그대로 복사해 붙여넣으세요.' };
    if (/(^|\.)(claude\.ai|chatgpt\.com|chat\.openai\.com|gemini\.google\.com|g\.co)$/.test(h)) return { bad: true, msg: 'AI 대화 주소입니다. 앱을 올린 뒤 생긴 주소를 붙여넣으세요.' };
    if (h === 'app.netlify.com' || h === 'www.netlify.com') return { bad: true, msg: '선생님만 보는 관리 화면 주소입니다. <b>.netlify.app</b>으로 끝나는 주소를 붙여넣으세요.' };
    if (h === 'vercel.com' || h === 'www.vercel.com') return { bad: true, msg: '선생님만 보는 관리 화면 주소입니다. <b>.vercel.app</b>으로 끝나는 짧은 주소를 붙여넣으세요.' };
    if (/--.+\.netlify\.app$/.test(h)) return { bad: true, msg: `고쳐서 다시 올려도 옛 모습 그대로 남는 주소입니다. <b>${esc(h.slice(h.indexOf('--') + 2))}</b>을 쓰세요.` };
    if (/\.now$/.test(h) || h === 'now.sh') return { bad: true, msg: '시간이 지나면 사라지는 임시 주소입니다. 로그인한 뒤 다시 올리세요.' };
    if (/\.vercel\.app$/.test(h) && (/-projects\.vercel\.app$/.test(h) || /-(?=[a-z]*\d)[a-z0-9]{9}-[a-z0-9-]+\.vercel\.app$/.test(h))) {
      return { bad: true, msg: '학생에게 로그인 화면이 뜰 수 있는 긴 주소입니다. <b>Settings → Domains</b>에 있는 짧은 주소를 쓰세요.' };
    }
    if (/\.(netlify|vercel)\.app$/.test(h)) return { ok: true, msg: '학생에게 줄 수 있는 모양의 주소입니다. 이제 아래 순서로 정말 열리는지 확인하세요.' };
    return { ok: true, msg: '아래 순서로 로그인 없이 열리는지 확인하세요.' };
  }
  function renderLinkMsg() {
    const j = judgeLink(S.link);
    $('#linkMsg').innerHTML = !j ? '' : `<p class="linkmsg ${j.bad ? 'bad' : 'ok'}">${j.bad ? '✕' : '✓'} ${j.msg}</p>` +
      (j.ok ? '<button type="button" class="btn small" data-copy-link>링크 복사</button>' : '');
    $('#opened').checked = S.opened;
  }
  function renderReLink() {
    const j = judgeLink(S.link);
    const url = j && j.ok ? esc(fullUrl(S.link)) : '';
    $('#reLink').innerHTML = (url
      ? `<div class="mylink"><a href="${url}" target="_blank" rel="noopener">${esc(S.link.trim())} ↗</a><button type="button" class="btn small" data-copy-link>링크 복사</button></div>`
      : '') + `<p class="note">${hostNow().again.note}</p>`;
  }

  /* ───────── 시작 ───────── */
  function renderAll() {
    renderTrack();
    syncInputs();
    renderStd();
    renderTaste();
    renderDevices();
    renderTypes();
    renderStyles();
    renderDesc();
    renderMode();
    renderPrompt();
    renderSteps();
    renderUndo();
    renderReview();
    renderFix();
    renderMobileFix();
    renderHost();
    renderAdv();
  }

  /* 주소로 바로 들어온 경우(#2/work 등) 그 갈래로 시작한다 */
  const start = route();
  if (start.sub) S.track = start.sub;
  renderAll();
  showScreen(false);
})();
