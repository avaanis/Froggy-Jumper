import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js';
import { getDatabase, ref, onValue, set, update, remove, onDisconnect } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-database.js';

const app = initializeApp({
  apiKey: "AIzaSyDIpggzLkKPtGN7JZZfA5oIpC9avKs0eGg",
  authDomain: "froggyandjumper-3124.firebaseapp.com",
  databaseURL: "https://froggyandjumper-3124-default-rtdb.firebaseio.com",
  projectId: "froggyandjumper-3124",
  storageBucket: "froggyandjumper-3124.firebasestorage.app",
  messagingSenderId: "593497381650",
  appId: "1:593497381650:web:409e13238c2ebb5eeeb1cb",
  measurementId: "G-3PVW3F2JWE"
});
const db = getDatabase(app);


const HASH = 'b68823eded0bc9c7f3317d601ac24f6ac563895cee8e5a2bd2ca475906fe2615'; // SHA-256 of the lowercase password
const $ = s => document.querySelector(s);
const editor = $('#editor');
const me = Math.random().toString(36).slice(2, 8);
let tabs = {}, others = [], dirty = false, timer;
let active = localStorage.getItem('tab') || '', base = '', pr, who = sessionStorage.getItem('who') || '';
localStorage.removeItem('k'); localStorage.removeItem('who');

/* theme */
const setTheme = t => { document.documentElement.dataset.theme = t; $('#theme').textContent = t === 'dark' ? 'Light' : 'Dark'; localStorage.setItem('theme', t); };
setTheme(localStorage.getItem('theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
$('#theme').onclick = () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');

/* password gate */
const sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
async function unlock(v) {
  v = v.trim().toLowerCase();
  if ((await sha(v)) !== HASH) return false;
  base = 'd_' + (await sha('froggy:' + v)).slice(0, 40);
  sessionStorage.setItem('k', v); sessionStorage.setItem('who', who); $('#gate').hidden = true; $('#app').hidden = false; start(); return true;
}
const chips = document.querySelectorAll('#who button');
chips.forEach(b => {
  b.classList.toggle('on', b.dataset.w === who);
  b.onclick = () => { who = b.dataset.w; chips.forEach(x => x.classList.toggle('on', x === b)); $('#pw').focus(); };
});
function shake(el) { el.classList.remove('no'); void el.offsetWidth; el.classList.add('no'); }
$('#pw').addEventListener('keydown', async e => {
  if (e.key !== 'Enter') return;
  if (!who) return shake($('#who'));
  if (!(await unlock(e.target.value))) { e.target.value = ''; shake(e.target); }
});
if (who) unlock(sessionStorage.getItem('k') || '');

/* tabs */
const sorted = () => Object.entries(tabs).map(([id, t]) => ({ ...t, id })).sort((a, b) => a.order - b.order);
const tref = id => ref(db, base + '/doc/tabs/' + id);

function seed() {
  ['Asia', 'Europe', 'Africa', 'North America', 'South America', 'Oceania'].forEach((title, i) => set(tref('t' + i), { title, html: '', order: i, by: me }));
}
function renderTabs() {
  const nav = $('#tabs'); nav.innerHTML = '';
  sorted().forEach(t => {
    const b = document.createElement('button');
    b.className = 'tab' + (t.id === active ? ' on' : '') + (others.some(o => o.tab === t.id) ? ' here' : '');
    b.textContent = t.title; b.draggable = true;
    b.onclick = () => go(t.id);
    b.ondblclick = () => { const n = prompt('Tab name', t.title); if (n && n.trim()) update(tref(t.id), { title: n.trim() }); };
    b.oncontextmenu = e => { e.preventDefault(); if (sorted().length > 1 && confirm('Delete this tab?')) remove(tref(t.id)); };
    b.ondragstart = e => e.dataTransfer.setData('text', t.id);
    b.ondragover = e => e.preventDefault();
    b.ondrop = e => { e.preventDefault(); move(e.dataTransfer.getData('text'), t.id); };
    nav.append(b);
  });
  const add = document.createElement('button');
  add.className = 'tab add'; add.textContent = '+';
  add.onclick = () => { const id = 't' + Date.now().toString(36); set(tref(id), { title: 'Untitled', html: '', order: Date.now(), by: me }); go(id); };
  nav.append(add);
}
function move(from, to) {
  const ids = sorted().map(t => t.id); if (from === to || !ids.includes(from)) return;
  ids.splice(ids.indexOf(from), 1); ids.splice(ids.indexOf(to), 0, from);
  const u = {}; ids.forEach((id, i) => (u[id + '/order'] = i)); update(ref(db, base + '/doc/tabs'), u);
}
function go(id) {
  if (dirty) save();
  active = id; localStorage.setItem('tab', id);
  load(); renderTabs(); ping(); drawCursors();
}

/* editor sync */
const getPos = () => { const s = getSelection(); if (!s.rangeCount) return 0; const a = s.getRangeAt(0), r = a.cloneRange(); r.selectNodeContents(editor); r.setEnd(a.endContainer, a.endOffset); return r.toString().length; };
const setPos = n => { const w = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT); let c; while ((c = w.nextNode())) { if (n <= c.length) { const r = document.createRange(); r.setStart(c, n); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r); return; } n -= c.length; } };

function load() {
  const t = tabs[active]; if (!t) return;
  const html = t.html || '';
  if (editor.dataset.id !== active) { editor.innerHTML = html; editor.dataset.id = active; return; }
  if (t.by === me || dirty || editor.innerHTML === html) return;
  const focused = document.activeElement === editor, pos = focused ? getPos() : 0;
  editor.innerHTML = html; if (focused) setPos(pos);
}
function save() {
  dirty = false; clearTimeout(timer);
  const html = editor.innerHTML, id = editor.dataset.id;
  if (tabs[id]) tabs[id].html = html;
  if (document.activeElement === editor) lastPos = getPos();
  update(ref(db, base), {
    ['doc/tabs/' + id + '/html']: html,
    ['doc/tabs/' + id + '/by']: me,
    ['presence/' + me]: { tab: id, who, pos: lastPos, t: Date.now() }
  });
}
editor.addEventListener('input', () => { dirty = true; clearTimeout(timer); timer = setTimeout(save, 150); });
addEventListener('beforeunload', () => dirty && save());

/* checklist */
function todoRow() {
  const d = document.createElement('div'); d.className = 'todo';
  d.innerHTML = '<input type="checkbox" contenteditable="false"><span><br></span>'; return d;
}
function focusRow(row) { const r = document.createRange(); r.setStart(row.querySelector('span'), 0); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
function addTodo() {
  let n = getSelection().anchorNode; while (n && n.parentNode !== editor) n = n.parentNode;
  const row = todoRow(); n ? n.after(row) : editor.append(row); focusRow(row);
}
editor.addEventListener('change', e => { if (e.target.type === 'checkbox') { e.target.toggleAttribute('checked', e.target.checked); editor.dispatchEvent(new Event('input')); } });
editor.addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  const n = getSelection().anchorNode, row = (n.nodeType === 3 ? n.parentNode : n).closest('.todo');
  if (!row) return;
  e.preventDefault(); const nr = todoRow(); row.after(nr); focusRow(nr); editor.dispatchEvent(new Event('input'));
});

/* ribbon */
document.execCommand('styleWithCSS', false, true);
const run = (c, v) => { editor.focus(); c === 'check' ? addTodo() : document.execCommand(c, false, v); editor.dispatchEvent(new Event('input')); };
$('#ribbon').addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); });
$('#ribbon').addEventListener('click', e => { const b = e.target.closest('button[data-c]'); if (b) run(b.dataset.c); });
$('#ribbon').addEventListener('change', e => { if (e.target.matches('select,input')) run(e.target.dataset.c, e.target.value); });

/* presence + live data */
let lastPos = null, pt, ct;
const COL = { Jumper: ['#f6efe0', '#3b3650'], Froggy: ['#27346b', '#ffffff'], x: ['#d4a95f', '#ffffff'] };
const ping = () => {
  if (dirty) return;
  if (document.activeElement === editor && editor.dataset.id === active) lastPos = getPos();
  set(pr, { tab: active, who, pos: lastPos, t: Date.now() });
};
const pingSoon = () => { clearTimeout(pt); pt = setTimeout(ping, 80); };
document.addEventListener('selectionchange', () => document.activeElement === editor && !dirty && pingSoon());
editor.addEventListener('input', () => drawCursors());
editor.addEventListener('blur', pingSoon);
addEventListener('resize', () => drawCursors());

function caretRect(pos) {
  const w = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT); let c, n = pos;
  while ((c = w.nextNode())) {
    if (n <= c.length) {
      const r = document.createRange(); r.setStart(c, n); r.collapse(true);
      return r.getClientRects()[0] || c.parentNode.getBoundingClientRect();
    }
    n -= c.length;
  }
  return null; // the text is shorter than that position: the edit has not arrived yet
}
const curEls = {};
function drawCursors() {
  const pg = $('#page'), box = pg.getBoundingClientRect(), L = $('#cursors'), seen = {}; let live = false;
  others.forEach(o => {
    if (o.tab !== active || o.pos == null || editor.dataset.id !== active) return;
    seen[o.id] = 1;
    const rc = caretRect(o.pos); if (!rc) return; // keep the cursor where it was
    const col = COL[o.who] || COL.x, recent = Date.now() - o.t < 1600; live = live || recent;
    let d = curEls[o.id]; const isNew = !d; if (isNew) d = curEls[o.id] = document.createElement('div');
    d.className = 'cur' + (recent ? ' live' : ''); d.dataset.n = o.who || 'Someone';
    d.style.cssText = `left:${rc.left - box.left + pg.scrollLeft}px;top:${rc.top - box.top + pg.scrollTop}px;height:${rc.height || 22}px;--c:${col[0]};--t:${col[1]}`;
    if (isNew) L.append(d);
  });
  Object.keys(curEls).forEach(k => { if (!seen[k]) { curEls[k].remove(); delete curEls[k]; } });
  clearTimeout(ct); if (live) ct = setTimeout(drawCursors, 1700);
}
function start() {
  pr = ref(db, base + '/presence/' + me);
  onDisconnect(pr).remove();
  onValue(ref(db, base + '/doc/tabs'), s => {
    const v = s.val(); if (!v) return seed();
    tabs = v; if (!tabs[active]) active = sorted()[0].id;
    renderTabs(); load(); ping(); drawCursors();
  });
  onValue(ref(db, base + '/presence'), s => {
    others = Object.entries(s.val() || {}).filter(([k]) => k !== me).map(([id, v]) => ({ id, ...v }));
    $('#presence').innerHTML = others.map(() => '<i></i>').join('');
    renderTabs(); drawCursors();
  });
}


/* hidden things */
const puz = $('#puzzle'), board = $('#board');
let order, tiles;
const nbrs = c => { const x = c % 3, y = (c / 3) | 0, o = []; if (x) o.push(c - 1); if (x < 2) o.push(c + 1); if (y) o.push(c - 3); if (y < 2) o.push(c + 3); return o; };
function place() {
  const st = board.classList.contains('done') ? 100 : 102;
  order.forEach((t, c) => { tiles[t].style.transform = `translate(${(c % 3) * st}px,${((c / 3) | 0) * st}px)`; });
}
function buildPuzzle() {
  board.innerHTML = ''; board.classList.remove('done');
  order = [0, 1, 2, 3, 4, 5, 6, 7, 8]; let blank = 8, last = -1;
  for (let k = 0; k < 150; k++) { const o = nbrs(blank).filter(c => c !== last), c = o[Math.random() * o.length | 0]; [order[blank], order[c]] = [order[c], order[blank]]; last = blank; blank = c; }
  if (order.every((v, i) => v === i)) return buildPuzzle();
  tiles = [];
  for (let t = 0; t < 9; t++) {
    const b = document.createElement('button'); b.className = 't' + t;
    b.style.backgroundPosition = `${-(t % 3) * 100}px ${-((t / 3) | 0) * 100}px`;
    b.onclick = () => tap(t); board.append(b); tiles[t] = b;
  }
  place();
}
function tap(t) {
  if (board.classList.contains('done')) return;
  const c = order.indexOf(t), b = order.indexOf(8);
  if (!nbrs(c).includes(b)) return;
  [order[c], order[b]] = [order[b], order[c]]; place();
  if (order.every((v, i) => v === i)) { board.classList.add('done'); place(); sparkle(); }
}
function sparkle() {
  for (let i = 0; i < 20; i++) {
    const e = document.createElement('i'), a = Math.random() * 6.28, d = 100 + Math.random() * 130;
    e.className = 'spk'; e.style.background = ['#d4a95f', '#f6efe0', '#b97a5c'][i % 3]; puz.append(e);
    e.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d}px) rotate(200deg)`, opacity: 0 }], { duration: 1200, easing: 'ease-out' }).onfinish = () => e.remove();
  }
}
puz.onclick = e => { if (e.target === puz) puz.hidden = true; };
addEventListener('keydown', e => { if (e.key === 'Escape') puz.hidden = true; });

let hits = 0, ht; /* five quick taps on the small globe */
$('header img').onclick = () => {
  clearTimeout(ht); ht = setTimeout(() => (hits = 0), 2500);
  if (++hits >= 5) { hits = 0; buildPuzzle(); puz.hidden = false; }
};
$('#gate img').onclick = e => e.target.animate([{ rotate: '0deg' }, { rotate: '360deg' }], { duration: 900, easing: 'ease-in-out' });
$('#docname').onclick = () => $('header img').animate([{ transform: 'translateX(0) rotate(0)' }, { transform: `translateX(${innerWidth - 100}px) rotate(720deg)` }, { transform: 'translateX(0) rotate(0)' }], { duration: 2800, easing: 'ease-in-out' });
function star() {
  const e = document.createElement('i'); e.className = 'star'; e.style.top = Math.random() * 40 + '%'; document.body.append(e);
  e.animate([{ transform: 'translateX(-80px)', opacity: 0 }, { opacity: .9, offset: .2 }, { transform: `translate(${innerWidth + 80}px,140px)`, opacity: 0 }], { duration: 1700, easing: 'ease-in' }).onfinish = () => e.remove();
  setTimeout(star, 20000 + Math.random() * 30000);
}
setTimeout(star, 10000);
