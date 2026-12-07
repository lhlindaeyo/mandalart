/* manda — 만다라트 목표 관리 앱 (vanilla JS, localStorage 영구 저장) */
(() => {
'use strict';

/* ───────── constants & helpers ───────── */
const STORE_KEY = 'manda.v1';
// 3×3 위치 → 목표 인덱스 (null = 중앙)
const ORDER = [0, 1, 2, 3, null, 4, 5, 6, 7];
const TINTS = ['#f7a6b9', '#f9d4ad', '#c9b6f2', '#9ee0d6', '#ffe38f', '#f5b3e0', '#a9d7ff', '#ffc4a3'];
const WD = '일월화수목금토';
const ICON = {
  pin: '<svg viewBox="0 0 24 24"><path d="M9 3h6l-1 6 4 4v2h-5v6l-1 1-1-1v-6H6v-2l4-4z"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  pencil: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  left: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  right: '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',
  chev: '<svg class="chev" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>',
};

const $ = sel => document.querySelector(sel);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const nowISO = () => new Date().toISOString();
const num = v => (v === undefined || v === null || v === '' ? null : Number(v));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const has = g => !!(g && g.title && g.title.trim());

function hash(str) { // FNV-1a
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}
function rng(seed) { // mulberry32
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function mix(a, b, t) {
  const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const A = p(a), B = p(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
const tintOf = m => TINTS[hash(m.id) % TINTS.length];

function fmtDate(iso) { const d = new Date(iso); return `${d.getMonth() + 1}월 ${d.getDate()}일`; }
function fmtDay(iso) {
  const d = new Date(iso), y = d.getFullYear() !== new Date().getFullYear() ? `${d.getFullYear()}년 ` : '';
  return `${y}${d.getMonth() + 1}월 ${d.getDate()}일 (${WD[d.getDay()]})`;
}
function fmtTime(iso) { const d = new Date(iso); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; }
function fmtRel(iso) {
  const sod = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((sod(new Date()) - sod(new Date(iso))) / 864e5);
  if (days <= 0) return '오늘'; if (days === 1) return '어제'; if (days < 7) return `${days}일 전`;
  return fmtDate(iso);
}

/* ───────── data ───────── */
const goal = (title = '') => ({ title, done: false, doneAt: null });
function newMandala(title, cores = [], subs = []) {
  const t = nowISO();
  return {
    id: uid(), title, pinned: false, pinnedAt: null, createdAt: t, updatedAt: t,
    cores: Array.from({ length: 8 }, (_, i) => ({ ...goal(cores[i] || ''), subs: Array.from({ length: 8 }, (_, j) => goal((subs[i] || [])[j] || '')) })),
  };
}

function seed() {
  const a = newMandala('2027',
    ['대학원 합격', '연구', '영어', '재테크', '건강', '여행', 'AI 프로젝트', '자기계발'],
    [
      ['지원 학교 리스트', '연구계획서', '추천서 요청', 'GRE 준비', '포트폴리오 정리', '교수님 컨택', '면접 준비', '서류 마감 관리'],
      ['논문 주 2편 읽기', '연구 주제 정하기', '실험 설계', '학회 투고', '연구 노트 쓰기', '데이터 수집', '코드 정리', '지도교수 미팅'],
      ['매일 단어 30개', '영어 일기', '쉐도잉 15분', '토플 100점', '회화 스터디', '원서 읽기', '영어 발표 연습', '팟캐스트 듣기'],
      ['가계부 쓰기', '비상금 만들기', '적금 들기', '투자 공부', '고정비 줄이기', '월 저축 목표', '경제 뉴스 읽기', '연말정산 챙기기'],
      ['주 3회 운동', '7시간 수면', '물 2L 마시기', '건강검진', '스트레칭', '절주', '채소 챙겨 먹기', '하루 8천보'],
      ['여행 적금', '가고 싶은 곳 정리', '혼자 여행', '가족 여행', '해외 여행', '사진 정리', '현지 음식 도전', '여행 기록 남기기'],
      ['사이드 프로젝트', '깃허브 정리', 'LLM 공부', '캐글 참가', '기술 블로그', '오픈소스 기여', '데모 배포', '팀 프로젝트'],
      ['월 2권 독서', '명상', '회고 쓰기', '새 취미', '글쓰기', '강연 듣기', '감사 일기', '디지털 디톡스'],
    ]);
  const b = newMandala('커리어 여정', ['연구', '인턴십', '포트폴리오', '네트워킹', '재테크', 'AI', '해외 연수', '커리어 계획']);
  const c = newMandala('더 나은 삶', ['운동', '독서', '수면', '건강한 식단', '명상', '산책', '배움', '회고']);
  const t = Date.now();
  a.pinned = true; a.pinnedAt = new Date(t - 2000).toISOString();
  b.pinned = true; b.pinnedAt = new Date(t - 1000).toISOString();
  b.updatedAt = new Date(t - 1000).toISOString();
  c.updatedAt = new Date(t - 2000).toISOString();
  return { v: 1, mandalas: [a, b, c], activeId: a.id };
}

function normalize(d) {
  const fixGoal = g => ({ title: String(g?.title || ''), done: !!g?.done && has(g), doneAt: g?.done ? (g.doneAt || null) : null });
  d.mandalas = (d.mandalas || []).filter(m => m && m.id).map(m => ({
    id: m.id, title: String(m.title || '제목 없음'), pinned: !!m.pinned, pinnedAt: m.pinnedAt || (m.pinned ? m.createdAt : null),
    createdAt: m.createdAt || nowISO(), updatedAt: m.updatedAt || m.createdAt || nowISO(),
    cores: Array.from({ length: 8 }, (_, i) => {
      const c = (m.cores || [])[i] || {};
      return { ...fixGoal(c), subs: Array.from({ length: 8 }, (_, j) => fixGoal((c.subs || [])[j])) };
    }),
  }));
  return d;
}

function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) { const d = JSON.parse(raw); if (d && Array.isArray(d.mandalas)) return normalize(d); }
  } catch (e) { /* fall through to seed */ }
  return seed();
}

let saveTimer = null;
function persist() {
  clearTimeout(saveTimer); saveTimer = null;
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
  catch (e) { toast('저장 공간에 접근할 수 없어 변경 내용이 유지되지 않을 수 있어요'); }
}
function persistSoon() { clearTimeout(saveTimer); saveTimer = setTimeout(persist, 300); }

let state = load();
const ui = {
  tab: 'home', view: 'core', editMode: false, zoom: 1, sheet: null,
  editorId: null, openCores: new Set([0]), chart: 'month', recFilter: 'all', recLimit: 20, popKey: null,
};

const byId = id => state.mandalas.find(m => m.id === id);
const pinnedList = () => state.mandalas.filter(m => m.pinned).sort((a, b) => (a.pinnedAt || '').localeCompare(b.pinnedAt || ''));
const homeM = () => { const p = pinnedList(); return p.find(m => m.id === state.activeId) || p[0] || null; };
const getGoal = (m, ci, si) => (si == null ? m.cores[ci] : m.cores[ci].subs[si]);
const touch = m => { m.updatedAt = nowISO(); };

function stats(m) {
  let total = 0, done = 0, coreTotal = 0, coreDone = 0;
  m.cores.forEach(c => {
    if (has(c)) { total++; coreTotal++; if (c.done) { done++; coreDone++; } }
    c.subs.forEach(s => { if (has(s)) { total++; if (s.done) done++; } });
  });
  return { total, done, rate: total ? done / total : 0, coreTotal, coreDone };
}
function subStats(c) { let t = 0, d = 0; c.subs.forEach(s => { if (has(s)) { t++; if (s.done) d++; } }); return { t, d }; }

function achievements(filterId = 'all') {
  const out = [];
  state.mandalas.forEach(m => {
    if (filterId !== 'all' && m.id !== filterId) return;
    m.cores.forEach((c, ci) => {
      if (c.done && c.doneAt && has(c)) out.push({ m, ci, si: null, title: c.title, at: c.doneAt, kind: 'core' });
      c.subs.forEach((s, si) => {
        if (s.done && s.doneAt && has(s)) out.push({ m, ci, si, title: s.title, at: s.doneAt, kind: 'sub', parent: c.title });
      });
    });
  });
  return out.sort((a, b) => b.at.localeCompare(a.at));
}

/* ───────── toast & undo ───────── */
let toastTimer = null;
function toast(msg, undoFn) {
  const el = $('#toast');
  el.innerHTML = `<span>${esc(msg)}</span>${undoFn ? '<button type="button" data-toast-undo>되돌리기</button>' : ''}`;
  el._undo = undoFn || null;
  el.classList.toggle('top', !!ui.sheet); // 상세 시트가 열려 있으면 위쪽에 표시
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), undoFn ? 5500 : 2600);
}
$('#toast').addEventListener('click', e => {
  if (!e.target.closest('[data-toast-undo]')) return;
  const el = $('#toast'), fn = el._undo;
  el._undo = null; el.classList.remove('show');
  if (fn) fn();
});
// 되돌리기 가능한 변경: 변경 전 상태를 스냅샷으로 보관
function withUndo(msg, fn) {
  const snap = JSON.stringify(state);
  fn();
  persist(); render();
  toast(msg, () => { state = normalize(JSON.parse(snap)); persist(); render(); toast('되돌렸어요'); });
}

/* ───────── modal ───────── */
let modalDismiss = null;
function openModal(html, mount, onDismiss) {
  const el = $('#modal');
  el.innerHTML = html; el.classList.add('show');
  modalDismiss = onDismiss || null;
  if (mount) mount(el);
}
function closeModal(dismissed) {
  const el = $('#modal');
  if (!el.classList.contains('show')) return;
  el.classList.remove('show'); el.innerHTML = '';
  const d = modalDismiss; modalDismiss = null;
  if (dismissed && d) d();
}
$('#modal').addEventListener('click', e => { if (e.target === e.currentTarget) closeModal(true); });

function confirmDialog({ title, message, ok = '확인', danger = false }) {
  return new Promise(resolve => {
    openModal(`<div class="dialog" role="alertdialog" aria-modal="true" aria-label="${esc(title)}">
      <h2>${esc(title)}</h2><p class="dialog-msg">${esc(message)}</p>
      <div class="dialog-actions"><button type="button" class="secondary" data-c="0">취소</button><button type="button" class="${danger ? 'danger' : 'primary'}" data-c="1">${esc(ok)}</button></div></div>`,
    el => {
      el.querySelectorAll('[data-c]').forEach(b => { b.onclick = () => { closeModal(); resolve(b.dataset.c === '1'); }; });
      el.querySelector('[data-c="1"]').focus();
    }, () => resolve(false));
  });
}

function openGoalEditor(mid, ci, si) {
  const m = byId(mid); if (!m) return;
  const isTitle = ci == null;
  const g = isTitle ? null : getGoal(m, ci, si);
  const cur = isTitle ? m.title : g.title;
  const label = isTitle ? '만다라트 제목 · 최종 목표'
    : si == null ? `핵심 목표 ${ci + 1}`
    : `세부 목표 · ${m.cores[ci].title || `핵심 목표 ${ci + 1}`}`;
  openModal(`<div class="dialog" role="dialog" aria-modal="true" aria-label="${esc(label)}">
      <div class="dialog-eyebrow">${esc(label)}</div>
      <h2>${isTitle ? '제목 수정' : cur ? '목표 편집' : '목표 추가'}</h2>
      <input type="text" id="goalInput" maxlength="${isTitle ? 28 : 40}" value="${esc(cur)}" placeholder="${isTitle ? '예: 2027' : '예: 매일 30분 걷기'}" autocomplete="off">
      ${isTitle ? '' : `<label class="check-row"><input type="checkbox" id="goalDone" ${g.done ? 'checked' : ''}> 달성했어요</label>`}
      <div class="dialog-actions">
        ${!isTitle && cur ? '<button type="button" class="danger-text" id="goalDel">삭제</button>' : ''}
        <span class="spacer"></span>
        <button type="button" class="secondary" data-act="modal-close">취소</button>
        <button type="button" class="primary" id="goalSave">저장</button>
      </div></div>`,
  el => {
    const inp = el.querySelector('#goalInput');
    const save = () => {
      const mm = byId(mid); if (!mm) return closeModal();
      const v = inp.value.trim();
      if (isTitle) {
        if (!v) { inp.focus(); return; }
        mm.title = v;
      } else {
        const gg = getGoal(mm, ci, si);
        const wantDone = !!v && el.querySelector('#goalDone').checked;
        gg.title = v;
        if (!wantDone) { gg.done = false; gg.doneAt = null; }
        else if (!gg.done) { gg.done = true; gg.doneAt = nowISO(); }
      }
      touch(mm); closeModal(); persist(); render();
    };
    el.querySelector('#goalSave').onclick = save;
    inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) save(); });
    const del = el.querySelector('#goalDel');
    if (del) del.onclick = () => { closeModal(); deleteGoal(mid, ci, si); };
    setTimeout(() => { inp.focus(); inp.select(); }, 30);
  });
}

async function deleteGoal(mid, ci, si) {
  const m = byId(mid); if (!m) return;
  if (si == null && m.cores[ci].subs.some(has)) {
    const ok = await confirmDialog({
      title: '핵심 목표를 삭제할까요?',
      message: `‘${m.cores[ci].title}’와 연결된 세부 목표 8개, 그리고 달성 기록이 함께 삭제돼요.`,
      ok: '모두 삭제', danger: true,
    });
    if (!ok) return;
    withUndo('핵심 목표를 삭제했어요', () => {
      const mm = byId(mid); if (!mm) return;
      mm.cores[ci] = { ...goal(), subs: Array.from({ length: 8 }, () => goal()) };
      touch(mm);
    });
    return;
  }
  withUndo('목표를 삭제했어요', () => {
    const mm = byId(mid); if (!mm) return;
    Object.assign(getGoal(mm, ci, si), goal());
    touch(mm);
  });
}

function openCreateDialog() {
  openModal(`<div class="dialog" role="dialog" aria-modal="true" aria-label="새 만다라트 만들기">
      <div class="dialog-eyebrow">새 만다라트</div>
      <h2>어떤 꿈을 키워볼까요?</h2>
      <input type="text" id="newName" maxlength="28" placeholder="예: 2027, 건강한 한 해" autocomplete="off">
      <p class="dialog-hint">제목은 만다라트 중앙의 최종 목표가 돼요.</p>
      <div class="dialog-actions"><button type="button" class="secondary" data-act="modal-close">취소</button><button type="button" class="primary" id="createOk">만들기</button></div>
    </div>`,
  el => {
    const inp = el.querySelector('#newName');
    const go = () => {
      const v = inp.value.trim();
      if (!v) { inp.focus(); return; }
      const m = newMandala(v);
      state.mandalas.push(m);
      persist(); closeModal();
      ui.openCores = new Set([0]);
      openEditor(m.id);
      toast('새 만다라트를 만들었어요. 핵심 목표부터 채워보세요');
      setTimeout(() => document.querySelector('#listInner .edit-row.core .goal-input')?.focus(), 60);
    };
    el.querySelector('#createOk').onclick = go;
    inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) go(); });
    setTimeout(() => inp.focus(), 30);
  });
}

/* ───────── mutations ───────── */
function toggleGoal(m, ci, si) {
  const g = getGoal(m, ci, si);
  if (!has(g)) { openGoalEditor(m.id, ci, si); return; }
  if (g.done) {
    withUndo(`‘${g.title}’ 달성을 취소했어요`, () => { g.done = false; g.doneAt = null; touch(m); });
  } else {
    g.done = true; g.doneAt = nowISO(); touch(m);
    ui.popKey = `${m.id}:${ci}:${si ?? 'c'}`;
    persist(); render(); ui.popKey = null;
    toast(`🌱 ‘${g.title}’ 달성! 정원에 새 생명이 자랐어요`);
  }
}

function togglePin(id) {
  const m = byId(id); if (!m) return;
  m.pinned = !m.pinned;
  m.pinnedAt = m.pinned ? nowISO() : null;
  if (m.pinned && !pinnedList().some(x => x.id === state.activeId)) state.activeId = m.id;
  persist(); render();
  toast(m.pinned ? `홈에 고정했어요 · ${m.title}` : '고정을 해제했어요. 목표와 달성 기록은 그대로 남아 있어요');
}

async function deleteMandala(id) {
  const m = byId(id); if (!m) return;
  const s = stats(m);
  const ok = await confirmDialog({
    title: `‘${m.title}’을(를) 삭제할까요?`,
    message: `이 만다라트의 핵심 목표·세부 목표 ${s.total}개와 달성 기록 ${s.done}개가 모두 함께 삭제돼요.`,
    ok: '삭제', danger: true,
  });
  if (!ok) return;
  withUndo('만다라트를 삭제했어요', () => {
    state.mandalas = state.mandalas.filter(x => x.id !== id);
    if (ui.editorId === id) ui.editorId = null;
    if (state.activeId === id) state.activeId = pinnedList()[0]?.id || null;
  });
}

function switchMandala(dir) {
  const p = pinnedList(); if (p.length < 2) return;
  const cur = homeM(), idx = p.indexOf(cur);
  state.activeId = p[(idx + dir + p.length) % p.length].id;
  persist(); renderHome(); renderList();
  const g = $('#homeView .mandala, #homeView .full-grid');
  if (g) { g.classList.remove('slide-l', 'slide-r'); void g.offsetWidth; g.classList.add(dir > 0 ? 'slide-l' : 'slide-r'); }
}

function setZoom(z) {
  ui.zoom = clamp(Math.round(z * 100) / 100, 1, 3);
  const sc = $('.full-scroll'); if (!sc) return;
  const cx = (sc.scrollLeft + sc.clientWidth / 2) / sc.scrollWidth;
  const cy = (sc.scrollTop + sc.clientHeight / 2) / sc.scrollHeight;
  sc.style.setProperty('--z', ui.zoom);
  sc.scrollLeft = cx * sc.scrollWidth - sc.clientWidth / 2;
  sc.scrollTop = cy * sc.scrollHeight - sc.clientHeight / 2;
  const lbl = $('#zoomLbl'); if (lbl) lbl.textContent = `${Math.round(ui.zoom * 100)}%`;
  const out = $('[data-act="zoom"][data-d="-1"]'), inn = $('[data-act="zoom"][data-d="1"]');
  if (out) out.disabled = ui.zoom <= 1; if (inn) inn.disabled = ui.zoom >= 3;
}

function openSheet(mid, ci) { ui.sheet = { mid, ci, edit: false }; renderSheet(); }
function openEditor(id) {
  ui.editorId = id;
  if (ui.tab !== 'list') switchTab('list'); else renderList();
  $('#listInner').scrollTop = 0;
}

function switchTab(t) {
  const prev = ui.tab;
  if (t === 'list' && prev === 'list' && ui.editorId) ui.editorId = null; // 리스트 탭 재탭 → 목록으로
  ui.tab = t;
  if (t === 'home' && prev !== 'home') ui.view = 'core'; // 홈 재방문 시 핵심 목표 보기로 시작
  if (t !== 'home') ui.editMode = false;
  ui.sheet = null;
  $('#homeView').hidden = t !== 'home';
  $('#listPanel').classList.toggle('show', t === 'list');
  $('#historyPanel').classList.toggle('show', t === 'history');
  document.querySelectorAll('.nav-btn').forEach(b => {
    const on = b.dataset.tab === t;
    b.classList.toggle('active', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  render();
}

/* ───────── render: home ───────── */
function renderHome() {
  const el = $('#homeView'), editBtn = $('#editBtn');
  const m = homeM();
  if (!m) {
    editBtn.hidden = true;
    el.innerHTML = `<div class="empty-card"><div class="ico">🌱</div><h2>홈에 고정된 만다라트가 없어요</h2>
      <p>리스트 탭에서 만다라트를 만들거나<br>핀을 눌러 고정하면 이곳에 나타나요.</p>
      <button type="button" class="primary" data-act="tab" data-tab="list">리스트로 가기</button></div>`;
    return;
  }
  state.activeId = m.id;
  editBtn.hidden = ui.tab !== 'home';
  editBtn.classList.toggle('on', ui.editMode);
  editBtn.innerHTML = ui.editMode ? `${ICON.check}완료` : `${ICON.pencil}편집`;
  editBtn.setAttribute('aria-pressed', String(ui.editMode));

  // 전체 보기 스크롤 위치 보존
  const oldSc = el.querySelector('.full-scroll');
  const keep = oldSc ? [oldSc.scrollLeft, oldSc.scrollTop] : null;

  const p = pinnedList(), s = stats(m);
  const top = p.length > 1
    ? `<div class="switcher" role="tablist" aria-label="고정된 만다라트">${p.map(x => `<button type="button" role="tab" aria-selected="${x.id === m.id}" class="chip ${x.id === m.id ? 'on' : ''}" data-act="select-m" data-id="${x.id}">${esc(x.title)}</button>`).join('')}</div>`
    : '<div class="eyebrow">Your dreams, in one place</div>';
  const seg = `<div class="seg" role="tablist" aria-label="보기 전환">
      <i class="seg-thumb" style="transform:translateX(${ui.view === 'full' ? '100%' : '0'})"></i>
      <button type="button" role="tab" aria-selected="${ui.view === 'core'}" class="${ui.view === 'core' ? 'on' : ''}" data-act="view" data-v="core">핵심 목표</button>
      <button type="button" role="tab" aria-selected="${ui.view === 'full'}" class="${ui.view === 'full' ? 'on' : ''}" data-act="view" data-v="full">전체 보기</button>
    </div>`;

  let body, tools;
  if (ui.view === 'core') {
    const cells = ORDER.map(ci => {
      if (ci === null) return `<button type="button" class="cell center" data-act="title" data-mid="${m.id}" aria-label="제목: ${esc(m.title)} (눌러서 수정)"><span class="cell-text">${esc(m.title)}</span></button>`;
      const c = m.cores[ci], ss = subStats(c), empty = !has(c);
      const pop = ui.popKey === `${m.id}:${ci}:c` ? 'pop' : '';
      return `<button type="button" class="cell ${c.done ? 'done' : ''} ${empty ? 'empty' : ''} ${pop}" style="--tint:${TINTS[ci]}"
        data-act="goal" data-ctx="home" data-mid="${m.id}" data-ci="${ci}" data-lp="sheet"
        aria-pressed="${c.done}" aria-label="${empty ? `핵심 목표 ${ci + 1} 추가` : `${esc(c.title)}${c.done ? ', 달성' : ''}`}">
        <span class="tint"></span><span class="cell-text">${empty ? '＋ 목표 추가' : esc(c.title)}</span>${ss.t ? `<span class="mini">${ss.d}/${ss.t}</span>` : ''}</button>`;
    }).join('');
    body = `<div class="mandala ${ui.editMode ? 'editing' : ''}">${cells}</div>`;
    tools = `<div class="hint">${ui.editMode ? '수정할 칸을 눌러주세요' : `탭: 달성 체크 · 길게 누르기: 세부 목표${p.length > 1 ? ' · 좌우로 밀어 전환' : ''}`}</div>`;
  } else {
    const blocks = ORDER.map(b => {
      if (b === null) {
        return `<div class="fblock center-block">${ORDER.map(ci => {
          if (ci === null) return `<button type="button" class="fc title" data-act="title" data-mid="${m.id}" aria-label="제목 수정"><span>${esc(m.title)}</span></button>`;
          const c = m.cores[ci];
          return `<button type="button" class="fc core ${c.done ? 'done' : ''} ${has(c) ? '' : 'empty'}" style="--tint:${TINTS[ci]}" data-act="block" data-mid="${m.id}" data-ci="${ci}" aria-label="${esc(c.title || `핵심 목표 ${ci + 1}`)} 자세히 보기"><span>${esc(c.title)}</span></button>`;
        }).join('')}</div>`;
      }
      const c = m.cores[b];
      return `<button type="button" class="fblock" style="--tint:${TINTS[b]}" data-act="block" data-mid="${m.id}" data-ci="${b}" aria-label="${esc(c.title || `핵심 목표 ${b + 1}`)} 영역 자세히 보기">${ORDER.map(si => {
        if (si === null) return `<span class="fc core ${c.done ? 'done' : ''} ${has(c) ? '' : 'empty'}"><span>${esc(c.title)}</span></span>`;
        const sg = c.subs[si];
        return `<span class="fc ${sg.done ? 'done' : ''} ${has(sg) ? '' : 'empty'}"><span>${esc(sg.title)}</span></span>`;
      }).join('')}</button>`;
    }).join('');
    body = `<div class="full-scroll" style="--z:${ui.zoom}"><div class="full-grid">${blocks}</div></div>`;
    tools = `<div class="hint">영역을 눌러 자세히 보기</div>
      <div class="zoom-ctl" aria-label="확대·축소"><button type="button" data-act="zoom" data-d="-1" aria-label="축소" ${ui.zoom <= 1 ? 'disabled' : ''}>−</button><span id="zoomLbl">${Math.round(ui.zoom * 100)}%</span><button type="button" data-act="zoom" data-d="1" aria-label="확대" ${ui.zoom >= 3 ? 'disabled' : ''}>+</button></div>`;
  }

  el.innerHTML = `<div class="home-inner">${top}${seg}
    <div class="stage">${body}</div>
    <div class="home-tools">${tools}</div>
    <div class="home-caption"><strong>${esc(m.title)}</strong>
      <span>핵심 목표 ${s.coreDone}/${s.coreTotal} · 전체 ${s.done}/${s.total} 달성 · ${Math.round(s.rate * 100)}%</span>
      <div class="progress"><i style="width:${s.rate * 100}%"></i></div></div></div>`;

  if (keep) { const sc = el.querySelector('.full-scroll'); if (sc) { sc.scrollLeft = keep[0]; sc.scrollTop = keep[1]; } }
}

/* ───────── render: sheet (핵심 목표 상세) ───────── */
function renderSheet() {
  const el = $('#sheet');
  const m = ui.sheet && byId(ui.sheet.mid);
  if (!m) { ui.sheet = null; el.classList.remove('show'); el.innerHTML = ''; return; }
  const { ci, edit } = ui.sheet;
  const c = m.cores[ci], ss = subStats(c);
  const wasOpen = el.classList.contains('show');
  const cells = ORDER.map(si => {
    if (si === null) {
      return `<button type="button" class="cell center ${c.done ? 'done' : ''} ${has(c) ? '' : 'empty'}" style="--tint:${TINTS[ci]}" data-act="goal" data-ctx="sheet" data-mid="${m.id}" data-ci="${ci}" data-lp="edit" aria-pressed="${c.done}"><span class="cell-text">${has(c) ? esc(c.title) : '＋ 핵심 목표'}</span></button>`;
    }
    const g = c.subs[si];
    const pop = ui.popKey === `${m.id}:${ci}:${si}` ? 'pop' : '';
    return `<button type="button" class="cell ${g.done ? 'done' : ''} ${has(g) ? '' : 'empty'} ${pop}" data-act="goal" data-ctx="sheet" data-mid="${m.id}" data-ci="${ci}" data-si="${si}" data-lp="edit" aria-pressed="${g.done}"><span class="cell-text">${has(g) ? esc(g.title) : '＋ 추가'}</span></button>`;
  }).join('');
  el.innerHTML = `<div class="sheet-backdrop" data-act="sheet-close"></div>
    <div class="sheet-panel" role="dialog" aria-modal="true" aria-label="핵심 목표 상세" style="${wasOpen ? 'animation:none' : ''}">
      <div class="sheet-grip"></div>
      <div class="sheet-head">
        <div><div class="eb">${esc(m.title)} · 핵심 목표 ${ci + 1}/8</div>
          <h3>${has(c) ? esc(c.title) : '비어 있는 핵심 목표'}</h3>
          <div class="small">세부 목표 ${ss.d}/${ss.t} 달성${c.done ? ' · 핵심 목표 달성 ✓' : ''}</div></div>
        <div class="sheet-actions">
          <button type="button" class="pill ${edit ? 'on' : ''}" data-act="sheet-edit" aria-pressed="${edit}">${edit ? '완료' : '편집'}</button>
          <button type="button" class="round" data-act="sheet-close" aria-label="닫기">${ICON.close}</button>
        </div>
      </div>
      <div class="sheet-grid"><div class="mandala ${edit ? 'editing' : ''}">${cells}</div></div>
      <div class="sheet-foot">
        <button type="button" class="round" data-act="sheet-nav" data-d="-1" aria-label="이전 핵심 목표">${ICON.left}</button>
        <p class="small">${edit ? '칸을 눌러 목표를 수정·삭제하세요' : '탭: 달성 체크 · 길게 누르기: 편집'}</p>
        <button type="button" class="round" data-act="sheet-nav" data-d="1" aria-label="다음 핵심 목표">${ICON.right}</button>
      </div>
    </div>`;
  el.classList.add('show');
}

/* ───────── render: list & editor ───────── */
function renderList() {
  const el = $('#listInner');
  if (ui.editorId && byId(ui.editorId)) { renderEditor(el); return; }
  ui.editorId = null;
  const home = homeM();
  const sorted = [...state.mandalas].sort((a, b) => (b.pinned - a.pinned) || (b.updatedAt || '').localeCompare(a.updatedAt || ''));
  const card = m => {
    const s = stats(m), pct = Math.round(s.rate * 100), isHome = home && home.id === m.id;
    return `<article class="list-card ${isHome ? 'is-home' : ''}">
      <div class="list-row">
        <button type="button" class="list-main" data-act="open-editor" data-id="${m.id}">
          <div class="list-title">${esc(m.title)}</div>
          <div class="small">${s.done} / ${s.total} 목표 달성 · ${pct}%</div>
          <div class="tags">${isHome ? '<span class="tag solid">홈에 표시 중</span>' : m.pinned ? '<span class="tag">고정됨</span>' : ''}<span class="tag ghost">${fmtRel(m.updatedAt)} 수정</span></div>
        </button>
        <button type="button" class="pin ${m.pinned ? 'on' : ''}" data-act="pin" data-id="${m.id}" aria-label="${m.pinned ? '고정 해제' : '홈에 고정'}" aria-pressed="${m.pinned}">${ICON.pin}</button>
      </div>
      <div class="progress"><i style="width:${pct}%"></i></div></article>`;
  };
  const pins = sorted.filter(m => m.pinned), rest = sorted.filter(m => !m.pinned);
  el.innerHTML = `<h1>나의 만다라트</h1><div class="sub">키워가고 있는 꿈들의 모음이에요.</div>
    <button type="button" class="primary wide" data-act="create">＋ 새 만다라트 만들기</button>
    ${pins.length ? `<div class="group-label">고정됨 · 홈에 표시</div>${pins.map(card).join('')}` : ''}
    ${rest.length ? `<div class="group-label">${pins.length ? '그 외 만다라트' : '모든 만다라트'}</div>${rest.map(card).join('')}` : ''}
    ${state.mandalas.length ? '' : '<div class="empty">아직 만다라트가 없어요.<br>첫 번째 꿈을 심어볼까요?</div>'}`;
}

function renderEditor(el) {
  const m = byId(ui.editorId), s = stats(m);
  const row = (g, ci, si) => `<div class="edit-row ${si == null ? 'core' : ''}">
      <input type="checkbox" class="ck" data-done data-id="${m.id}" data-ci="${ci}" ${si == null ? '' : `data-si="${si}"`} ${g.done ? 'checked' : ''} ${has(g) ? '' : 'disabled'} aria-label="달성 여부">
      <input type="text" class="goal-input" data-edit="goal" data-id="${m.id}" data-ci="${ci}" ${si == null ? '' : `data-si="${si}"`} value="${esc(g.title)}" maxlength="40" placeholder="${si == null ? `핵심 목표 ${ci + 1}` : `세부 목표 ${si + 1}`}">
    </div>`;
  el.innerHTML = `<div class="editor-top">
      <button type="button" class="back" data-act="close-editor">${ICON.back}목록</button>
      <div class="editor-tools">
        <button type="button" class="pin ${m.pinned ? 'on' : ''}" data-act="pin" data-id="${m.id}" aria-label="${m.pinned ? '고정 해제' : '홈에 고정'}" aria-pressed="${m.pinned}">${ICON.pin}</button>
        <button type="button" class="icon-plain" data-act="delete" data-id="${m.id}" aria-label="만다라트 삭제">${ICON.trash}</button>
      </div></div>
    <label class="field-label" for="titleInput">만다라트 제목 · 최종 목표</label>
    <input type="text" id="titleInput" class="title-input" data-edit="title" data-id="${m.id}" value="${esc(m.title)}" maxlength="28">
    <div class="editor-meta">
      <div class="small" id="editorStats" style="margin:0">${s.done} / ${s.total} 목표 달성 · ${fmtDate(m.createdAt)} 생성</div>
      <button type="button" class="ghost-btn" data-act="show-home" data-id="${m.id}">${m.pinned ? '홈에서 보기' : '고정하고 홈에서 보기'}</button>
    </div>
    <div class="core-list">${m.cores.map((c, ci) => {
      const ss = subStats(c);
      return `<details class="core-edit" data-ci="${ci}" style="--tint:${TINTS[ci]}" ${ui.openCores.has(ci) ? 'open' : ''}>
        <summary><span class="core-no">${ci + 1}</span><span class="core-name">${has(c) ? esc(c.title) : '<em>핵심 목표를 입력하세요</em>'}</span><span class="core-count">${c.done ? '✓ ' : ''}${ss.d}/${ss.t}</span>${ICON.chev}</summary>
        <div class="core-body">${row(c, ci, null)}<div class="sub-label">세부 목표</div>${c.subs.map((sg, si) => row(sg, ci, si)).join('')}</div>
      </details>`;
    }).join('')}</div>
    <p class="small" style="text-align:center;margin-top:16px">입력한 내용은 자동으로 저장돼요.</p>`;
}

/* ───────── render: history ───────── */
function buckets(mode) {
  const out = [], d = new Date();
  if (mode === 'month') {
    for (let i = 5; i >= 0; i--) {
      const s = new Date(d.getFullYear(), d.getMonth() - i, 1), e = new Date(d.getFullYear(), d.getMonth() - i + 1, 1);
      out.push({ s: +s, e: +e, label: `${s.getMonth() + 1}월` });
    }
  } else {
    const today = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const monday = new Date(today); monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
    for (let i = 7; i >= 0; i--) {
      const s = new Date(monday); s.setDate(monday.getDate() - 7 * i);
      const e = new Date(s); e.setDate(s.getDate() + 7);
      out.push({ s: +s, e: +e, label: i === 0 ? '이번 주' : `${s.getMonth() + 1}/${s.getDate()}` });
    }
  }
  return out;
}

function gardenStage(n) {
  if (n === 0) return ['씨앗', '첫 목표를 달성하면 첫 새싹이 돋아나요.'];
  if (n < 5) return ['새싹 정원', `${5 - n}개 더 달성하면 꽃밭이 돼요.`];
  if (n < 15) return ['작은 꽃밭', `${15 - n}개 더 달성하면 정원이 무성해져요.`];
  if (n < 35) return ['무성한 정원', `${35 - n}개 더 달성하면 작은 숲이 돼요.`];
  return ['작은 숲', '꿈들이 모여 숲을 이루었어요.'];
}

const FLOWER = c => `<path d="M0 0 Q1.6 -8 0 -16" stroke="#3f8f6e" stroke-width="1.4" fill="none"/><ellipse cx="-3.2" cy="-6" rx="3.4" ry="1.4" fill="#5fb38a" transform="rotate(-28 -3.2 -6)"/><ellipse cx="3.2" cy="-9.5" rx="3.2" ry="1.3" fill="#5fb38a" transform="rotate(25 3.2 -9.5)"/><g transform="translate(0 -17)">${[0, 72, 144, 216, 288].map(a => `<ellipse cy="-3.2" rx="2.3" ry="3.4" fill="${c}" transform="rotate(${a})"/>`).join('')}<circle r="1.9" fill="#ffe08a"/></g>`;
const TULIP = c => `<path d="M0 0 V-14" stroke="#3f8f6e" stroke-width="1.4"/><path d="M0 -3 Q-6 -8 -5 -14 Q-2 -9 0 -6Z" fill="#5fb38a"/><path d="M0 -4 Q5 -8 5 -12 Q2 -8 0 -7Z" fill="#4fa37e"/><path d="M-4.2 -14 Q-4.6 -20 -2 -21.5 L0 -18.5 L2 -21.5 Q4.6 -20 4.2 -14 Q0 -11 -4.2 -14Z" fill="${c}"/>`;
const TREE = c => `<path d="M-2.3 0 L-1.4 -20 L1.4 -20 L2.3 0Z" fill="#7b5a6b"/><circle cy="-30" r="12" fill="#5aa886"/><circle cx="-8" cy="-23" r="8.5" fill="#69b993"/><circle cx="8" cy="-24" r="8.5" fill="#4d9a7a"/><circle cx="-2" cy="-37" r="7" fill="#78c69d"/><circle cx="-4" cy="-31" r="1.9" fill="${c}"/><circle cx="5" cy="-27" r="1.9" fill="${c}"/><circle cx="1" cy="-21" r="1.7" fill="${c}"/><circle cx="-9" cy="-21" r="1.6" fill="${c}"/><circle cx="3" cy="-38" r="1.6" fill="${c}"/>`;

function gardenSVG(itemsAsc) {
  const W = 360, H = 210, G = 118, n = itemsAsc.length;
  const lush = Math.min(1, n / 35);
  const g1 = mix('#c2cfae', '#8fd6a8', lush), g2 = mix('#a9bb98', '#69c495', lush), g3 = mix('#94aa8a', '#4fa982', lush);
  let s = `<svg class="garden-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="성장 정원: 달성한 목표 ${n}개">
    <defs><linearGradient id="gSky" x2="0" y2="1"><stop stop-color="#8fd0d6"/><stop offset=".65" stop-color="#f6c9b0"/><stop offset="1" stop-color="#f1b2bd"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#gSky)"/>
    <circle cx="292" cy="50" r="30" fill="#fff0b9" opacity=".25"/><circle cx="292" cy="50" r="19" fill="#fff0b9"/>
    <g fill="#fff" opacity=".45"><path d="M30 40 Q50 30 72 38 Q86 44 98 38 Q80 54 52 48 Q38 46 30 52Z"/><path d="M180 26 Q204 18 226 28 Q206 36 188 34Z"/></g>
    <path d="M0 ${G + 6} Q60 ${G - 24} 130 ${G} T260 ${G - 6} T360 ${G - 16} V${H} H0Z" fill="${g1}" opacity=".75"/>
    <path d="M0 ${G + 16} Q90 ${G - 4} 180 ${G + 12} T360 ${G + 4} V${H} H0Z" fill="${g2}"/>
    <path d="M0 ${H - 38} Q120 ${H - 62} 220 ${H - 44} T360 ${H - 52} V${H} H0Z" fill="${g3}" opacity=".9"/>`;

  // 잔디: 달성할수록 풍성해짐
  const r = rng(7), tufts = 6 + Math.round(lush * 34);
  s += `<g stroke="${mix(g3, '#2f6e55', .5)}" stroke-width="1" fill="none" stroke-linecap="round" opacity=".7">`;
  for (let i = 0; i < tufts; i++) {
    const x = (r() * (W - 10) + 5).toFixed(1), y = (G + 22 + r() * (H - G - 26)).toFixed(1);
    s += `<path d="M${x} ${y} l-2 -5 M${x} ${y} l0 -7 M${x} ${y} l2 -5"/>`;
  }
  s += '</g>';

  if (!n) {
    s += `<ellipse cx="180" cy="${G + 52}" rx="28" ry="7" fill="#8a6f63" opacity=".45"/><circle cx="180" cy="${G + 49}" r="3" fill="#6b4f45"/>`;
  }

  const now = Date.now();
  const plants = itemsAsc.slice(-140).map(it => {
    const h = hash(`${it.m.id}:${it.ci}:${it.si ?? 'c'}`);
    const r1 = (h % 10007) / 10007, r2 = ((h >>> 9) % 10007) / 10007;
    const x = 14 + r1 * (W - 28), y = G + 22 + r2 * (H - G - 28);
    const ageDays = Math.max(0, (now - Date.parse(it.at)) / 864e5);
    const grow = 0.78 + Math.min(ageDays / 30, 1) * 0.42; // 시간이 지날수록 자람
    const depth = (y - G) / (H - G);
    const sc = (1 + depth * 0.9) * grow * (it.kind === 'core' ? 1.15 : 1.1);
    return { x, y, sc, kind: it.kind, color: tintOf(it.m), v: h % 3, fresh: now - Date.parse(it.at) < 10000, delay: (h % 40) / 10 };
  }).sort((a, b) => a.y - b.y);
  plants.forEach(p => {
    const shape = p.kind === 'core' ? TREE(p.color) : p.v === 2 ? TULIP(p.color) : FLOWER(p.color);
    s += `<g transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(${p.sc.toFixed(2)})"><g class="sway" style="animation-delay:-${p.delay}s"><g class="${p.fresh ? 'sprout' : ''}">${shape}</g></g></g>`;
  });

  // 나비: 10개 달성마다 한 마리
  const flies = Math.min(4, Math.floor(n / 10));
  for (let i = 0; i < flies; i++) {
    const x = 60 + i * 75, y = 70 + (i % 2) * 22;
    s += `<g transform="translate(${x} ${y})"><g class="flutter" style="animation-delay:-${i * 1.7}s"><ellipse cx="-2.6" rx="3" ry="2.1" fill="${TINTS[(i * 3) % 8]}"/><ellipse cx="2.6" rx="3" ry="2.1" fill="${TINTS[(i * 3 + 2) % 8]}"/><rect x="-.5" y="-2" width="1" height="4" rx=".5" fill="#4b3a55"/></g></g>`;
  }
  return s + '</svg>';
}

function renderHistory() {
  const el = $('#historyInner');
  const all = achievements('all');
  let total = 0, done = 0;
  state.mandalas.forEach(m => { const s = stats(m); total += s.total; done += s.done; });
  const rate = total ? done / total : 0;
  const latest = all[0];
  const coreN = all.filter(a => a.kind === 'core').length;
  const [stageName, stageMsg] = gardenStage(all.length);

  // 그래프 (실제 달성 날짜만 사용, 기록 없는 기간은 0)
  const bs = buckets(ui.chart);
  const times = all.map(a => Date.parse(a.at));
  const counts = bs.map(b => times.filter(t => t >= b.s && t < b.e).length);
  const cum = bs.map(b => times.filter(t => t < b.e).length);
  const max = Math.max(1, ...counts);
  const pts = bs.map((b, i) => ({ x: ((i + 0.5) / bs.length) * 100, y: 100 - (total ? Math.min(1, cum[i] / total) : 0) * 92 }));
  const anyData = counts.some(Boolean);

  const R = 22, C = 2 * Math.PI * R;
  const cmp = [...state.mandalas].map(m => ({ m, s: stats(m) })).sort((a, b) => b.s.rate - a.s.rate);

  const recs = achievements(ui.recFilter);
  const shown = recs.slice(0, ui.recLimit);
  let lastDay = '', recHtml = '';
  shown.forEach(a => {
    const day = fmtDay(a.at);
    if (day !== lastDay) { recHtml += `<div class="rec-day">${day}</div>`; lastDay = day; }
    recHtml += `<div class="rec"><span class="dot" style="background:${tintOf(a.m)}"></span>
      <div class="body"><div class="t">${esc(a.title)}</div>
      <div class="m"><span class="kind">${a.kind === 'core' ? '핵심' : '세부'}</span>${esc(a.m.title)}${a.kind === 'sub' && a.parent ? ` · ${esc(a.parent)}` : ''}</div></div>
      <time datetime="${a.at}">${fmtTime(a.at)}</time></div>`;
  });

  el.innerHTML = `<h1>나의 여정</h1><div class="sub">작은 한 걸음이 모여 이야기가 돼요.</div>
    <div class="tiles">
      <div class="tile"><div class="k">만다라트</div><div class="v">${state.mandalas.length}<small>개</small></div></div>
      <div class="tile"><div class="k">전체 목표</div><div class="v">${total}<small>개</small></div></div>
      <div class="tile"><div class="k">달성한 목표</div><div class="v">${done}<small>개</small></div></div>
      <div class="tile rate-tile">
        <svg class="ring" viewBox="0 0 54 54" aria-hidden="true"><circle cx="27" cy="27" r="${R}" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="6"/><circle cx="27" cy="27" r="${R}" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-dasharray="${(C * rate).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 27 27)"/></svg>
        <div><div class="k">달성률</div><div class="v">${Math.round(rate * 100)}<small>%</small></div></div></div>
    </div>
    <div class="history-card latest"><div class="badge">${latest ? '🌸' : '🌱'}</div><div style="min-width:0">
      <div class="small" style="margin:0">최근 달성한 목표</div>
      <div class="t">${latest ? esc(latest.title) : '아직 달성한 목표가 없어요'}</div>
      ${latest ? `<div class="small" style="margin-top:2px">${esc(latest.m.title)} · ${fmtDate(latest.at)} ${fmtTime(latest.at)}</div>` : ''}</div></div>

    <div class="history-card">
      <div class="card-head"><div class="card-title">성장 정원</div><span class="stage-name">${stageName}</span></div>
      <div class="small" style="margin:0">${stageMsg}</div>
      <div class="garden">${gardenSVG([...all].reverse())}${all.length ? '' : '<div class="garden-empty">작은 씨앗이 기다리고 있어요</div>'}</div>
      <div class="garden-legend"><span>🌳 핵심 목표 ${coreN}</span><span>🌸 세부 목표 ${all.length - coreN}</span><span>🦋 ${Math.min(4, Math.floor(all.length / 10))}</span></div>
    </div>

    <div class="history-card">
      <div class="card-head"><div class="card-title">달성 추이</div>
        <div class="seg small" role="tablist" aria-label="기간 단위"><i class="seg-thumb" style="transform:translateX(${ui.chart === 'week' ? '100%' : '0'})"></i>
          <button type="button" role="tab" aria-selected="${ui.chart === 'month'}" class="${ui.chart === 'month' ? 'on' : ''}" data-act="chart" data-v="month">월별</button>
          <button type="button" role="tab" aria-selected="${ui.chart === 'week'}" class="${ui.chart === 'week' ? 'on' : ''}" data-act="chart" data-v="week">주별</button></div></div>
      <div class="chart" role="img" aria-label="${bs.map((b, i) => `${b.label} ${counts[i]}개`).join(', ')}">
        <div class="bars">${counts.map(c => `<div class="bar-col" style="--h:${(c / max) * 78}%">${c ? `<span class="bar-val">${c}</span>` : ''}<i class="bar ${c ? '' : 'zero'}"></i></div>`).join('')}</div>
        ${total ? `<svg class="rate-line" viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="${pts.map(p => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ')}" fill="none" stroke="#fff" stroke-width="1.6" vector-effect="non-scaling-stroke" stroke-dasharray="4 3"/></svg>
        ${pts.map(p => `<span class="rate-dot" style="left:${p.x}%;top:${p.y}%"></span>`).join('')}` : ''}
      </div>
      <div class="axis">${bs.map(b => `<span>${b.label}</span>`).join('')}</div>
      <div class="legend"><span><i class="lg-bar"></i>기간별 달성 수</span><span><i class="lg-line"></i>누적 달성률 (현재 ${Math.round(rate * 100)}%)</span></div>
      ${anyData ? '' : '<p class="small">이 기간에는 아직 달성 기록이 없어요. 목표를 달성하면 그래프가 채워져요.</p>'}
    </div>

    <div class="history-card">
      <div class="card-title">만다라트별 달성률</div>
      ${cmp.length ? cmp.map(({ m, s }) => `<div class="cmp-row" style="--tint:${tintOf(m)}"><div class="cmp-head"><b>${esc(m.title)}</b><span>${s.done}/${s.total} · ${Math.round(s.rate * 100)}%</span></div><div class="progress"><i style="width:${s.rate * 100}%"></i></div></div>`).join('') : '<p class="small">만다라트가 없어요.</p>'}
    </div>

    <div class="history-card">
      <div class="card-title">성취 기록</div>
      <div class="filters" role="tablist" aria-label="만다라트 필터">
        <button type="button" role="tab" aria-selected="${ui.recFilter === 'all'}" class="chip ${ui.recFilter === 'all' ? 'on' : ''}" data-act="rec-filter" data-id="all">전체</button>
        ${state.mandalas.map(m => `<button type="button" role="tab" aria-selected="${ui.recFilter === m.id}" class="chip ${ui.recFilter === m.id ? 'on' : ''}" data-act="rec-filter" data-id="${m.id}">${esc(m.title)}</button>`).join('')}
      </div>
      ${recHtml || '<p class="small">아직 기록이 없어요. 홈에서 목표 칸을 눌러 달성을 체크해보세요.</p>'}
      ${recs.length > shown.length ? `<button type="button" class="ghost-btn more" data-act="rec-more">더 보기 (${recs.length - shown.length})</button>` : ''}
    </div>`;
}

function render() {
  if (ui.recFilter !== 'all' && !byId(ui.recFilter)) ui.recFilter = 'all';
  renderHome(); renderList(); renderHistory(); renderSheet();
}

/* ───────── events ───────── */
const actions = {
  tab: t => switchTab(t.dataset.tab),
  view: t => { if (ui.view === t.dataset.v) return; ui.view = t.dataset.v; renderHome(); },
  'edit-mode': () => { ui.editMode = !ui.editMode; renderHome(); },
  'select-m': t => { state.activeId = t.dataset.id; persist(); renderHome(); renderList(); },
  goal: t => {
    const m = byId(t.dataset.mid); if (!m) return;
    const ci = Number(t.dataset.ci), si = num(t.dataset.si);
    const editing = (t.dataset.ctx === 'sheet' && ui.sheet?.edit) || (t.dataset.ctx === 'home' && ui.editMode);
    if (editing || !has(getGoal(m, ci, si))) openGoalEditor(m.id, ci, si);
    else toggleGoal(m, ci, si);
  },
  title: t => openGoalEditor(t.dataset.mid, null, null),
  block: t => openSheet(t.dataset.mid, Number(t.dataset.ci)),
  'sheet-close': () => { ui.sheet = null; renderSheet(); },
  'sheet-edit': () => { ui.sheet.edit = !ui.sheet.edit; renderSheet(); },
  'sheet-nav': t => { ui.sheet.ci = (ui.sheet.ci + Number(t.dataset.d) + 8) % 8; renderSheet(); },
  zoom: t => setZoom(ui.zoom + Number(t.dataset.d) * 0.5),
  create: () => openCreateDialog(),
  'open-editor': t => { ui.openCores = new Set([0]); openEditor(t.dataset.id); },
  'close-editor': () => { ui.editorId = null; renderList(); $('#listInner').scrollTop = 0; },
  pin: t => togglePin(t.dataset.id),
  delete: t => deleteMandala(t.dataset.id),
  'show-home': t => {
    const m = byId(t.dataset.id); if (!m) return;
    if (!m.pinned) { m.pinned = true; m.pinnedAt = nowISO(); }
    state.activeId = m.id; ui.editorId = null; persist();
    switchTab('home');
  },
  chart: t => { ui.chart = t.dataset.v; renderHistory(); },
  'rec-filter': t => { ui.recFilter = t.dataset.id; ui.recLimit = 20; renderHistory(); },
  'rec-more': () => { ui.recLimit += 20; renderHistory(); },
  'modal-close': () => closeModal(true),
};

let suppressClick = false;
document.addEventListener('click', e => {
  if (suppressClick) { suppressClick = false; e.preventDefault(); e.stopPropagation(); return; }
  const t = e.target.closest('[data-act]');
  if (!t || t.disabled) return;
  const fn = actions[t.dataset.act];
  if (fn) fn(t, e);
}, true);

// 길게 누르기
let lp = null;
const cancelLp = () => { if (lp) { clearTimeout(lp.timer); lp = null; } };
document.addEventListener('pointerdown', e => {
  suppressClick = false;
  const t = e.target.closest('[data-lp]');
  if (!t || (e.pointerType === 'mouse' && e.button !== 0)) return;
  cancelLp();
  lp = {
    x: e.clientX, y: e.clientY,
    timer: setTimeout(() => {
      lp = null; suppressClick = true;
      if (navigator.vibrate) navigator.vibrate(12);
      const d = t.dataset;
      if (d.lp === 'sheet') openSheet(d.mid, Number(d.ci));
      else openGoalEditor(d.mid, Number(d.ci), num(d.si));
    }, 480),
  };
});
document.addEventListener('pointermove', e => { if (lp && Math.hypot(e.clientX - lp.x, e.clientY - lp.y) > 10) cancelLp(); });
document.addEventListener('pointerup', cancelLp);
document.addEventListener('pointercancel', cancelLp);
document.addEventListener('contextmenu', e => { if (e.target.closest('[data-lp]')) e.preventDefault(); });

// 홈: 좌우 스와이프로 고정 만다라트 전환
const homeView = $('#homeView');
let sw = null;
homeView.addEventListener('pointerdown', e => { sw = ui.view === 'core' && e.target.closest('.stage') ? { x: e.clientX, y: e.clientY } : null; });
homeView.addEventListener('pointerup', e => {
  if (!sw) return;
  const dx = e.clientX - sw.x, dy = e.clientY - sw.y; sw = null;
  if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.6 && pinnedList().length > 1) {
    cancelLp(); suppressClick = true; switchMandala(dx < 0 ? 1 : -1);
  }
});

// 전체 보기: 핀치 / Ctrl+휠 확대·축소
let pinch = null;
const tdist = ts => Math.hypot(ts[0].clientX - ts[1].clientX, ts[0].clientY - ts[1].clientY);
homeView.addEventListener('touchstart', e => {
  if (ui.view === 'full' && e.touches.length === 2 && e.target.closest('.full-scroll')) { pinch = { d: tdist(e.touches), z: ui.zoom }; cancelLp(); }
}, { passive: true });
homeView.addEventListener('touchmove', e => {
  if (!pinch || e.touches.length !== 2) return;
  e.preventDefault();
  setZoom(pinch.z * tdist(e.touches) / pinch.d);
}, { passive: false });
homeView.addEventListener('touchend', e => { if (pinch && e.touches.length < 2) { pinch = null; suppressClick = true; setTimeout(() => { suppressClick = false; }, 350); } });
homeView.addEventListener('wheel', e => {
  if (ui.view !== 'full' || !(e.ctrlKey || e.metaKey) || !e.target.closest('.full-scroll')) return;
  e.preventDefault();
  setZoom(ui.zoom * (e.deltaY < 0 ? 1.1 : 0.9));
}, { passive: false });

// 편집 화면 입력 (자동 저장)
const listInner = $('#listInner');
listInner.addEventListener('input', e => {
  const t = e.target, m = byId(t.dataset.id);
  if (!m) return;
  if (t.dataset.edit === 'title') {
    m.title = t.value.trim() ? t.value : m.title; // 빈 제목은 저장하지 않음
  } else if (t.dataset.edit === 'goal') {
    const ci = Number(t.dataset.ci), si = num(t.dataset.si), g = getGoal(m, ci, si);
    g.title = t.value;
    const ck = t.previousElementSibling;
    if (!has(g)) { g.done = false; g.doneAt = null; if (ck) { ck.checked = false; ck.disabled = true; } }
    else if (ck) ck.disabled = false;
    const det = t.closest('details');
    if (det) {
      const c = m.cores[ci], ss = subStats(c);
      det.querySelector('.core-name').innerHTML = has(c) ? esc(c.title) : '<em>핵심 목표를 입력하세요</em>';
      det.querySelector('.core-count').textContent = `${c.done ? '✓ ' : ''}${ss.d}/${ss.t}`;
    }
  } else return;
  touch(m); persistSoon(); renderHome(); renderHistory();
  const st = $('#editorStats');
  if (st) { const s = stats(m); st.textContent = `${s.done} / ${s.total} 목표 달성 · ${fmtDate(m.createdAt)} 생성`; }
});
listInner.addEventListener('change', e => {
  const t = e.target, m = byId(t.dataset.id);
  if (!m) return;
  if (t.matches('[data-done]')) toggleGoal(m, Number(t.dataset.ci), num(t.dataset.si));
  else if (t.dataset.edit === 'title' && !t.value.trim()) { t.value = m.title; toast('제목은 비워둘 수 없어요'); }
  else if (t.dataset.edit) persist(); // 다시 그리지 않음: Tab 이동·포커스 유지
});
listInner.addEventListener('toggle', e => {
  const d = e.target;
  if (d.matches && d.matches('details.core-edit')) { const ci = Number(d.dataset.ci); if (d.open) ui.openCores.add(ci); else ui.openCores.delete(ci); }
}, true);
listInner.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing && e.target.matches('input[type=text]')) e.target.blur(); });

document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if ($('#modal').classList.contains('show')) closeModal(true);
  else if (ui.sheet) { ui.sheet = null; renderSheet(); }
  else if (ui.editMode) { ui.editMode = false; renderHome(); }
});

window.addEventListener('pagehide', persist);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') persist(); });
window.addEventListener('storage', e => { if (e.key === STORE_KEY && e.newValue) { try { state = normalize(JSON.parse(e.newValue)); render(); } catch (_) { /* ignore */ } } });

/* ───────── boot ───────── */
persist();
switchTab('home');
})();
