/* SplitLedger app */
(function () {
'use strict';
const L = window.Ledger, ME = L.ME;
const VERSION = '1.7.0';

/* ---------- helpers ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const h = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
function fmt(p, opts = {}) {
  const neg = p < 0, a = Math.abs(p);
  const s = (a / 100).toLocaleString('en-IN', { minimumFractionDigits: a % 100 ? 2 : 0, maximumFractionDigits: 2 });
  return (neg ? '−' : (opts.plus && p > 0 ? '+' : '')) + '₹' + s;
}
const toP = v => { const n = parseFloat(String(v ?? '').replace(/[^0-9.]/g, '')); return isFinite(n) ? Math.round(n * 100) : 0; };
const rupees = p => (p / 100).toFixed(p % 100 ? 2 : 0);
const today = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const monthKey = d => d.slice(0, 7);
function dayLabel(d) {
  const t = today(); if (d === t) return 'Today';
  const y = new Date(Date.now() - 864e5); y.setMinutes(y.getMinutes() - y.getTimezoneOffset());
  if (d === y.toISOString().slice(0, 10)) return 'Yesterday';
  return new Date(d + 'T00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}
const srcName = s => s === 'cash' ? 'Cash' : s === 'both' ? 'Cash + Bank' : 'Bank';

const I = {
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
  list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/></svg>',
  users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.4 3.3-5.5 6.5-5.5s5.9 2.1 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.8c1.7.8 2.8 2.6 3 5.2"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  cash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9.5v.01M18 14.5v.01"/></svg>',
  bank: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9.5 12 4l9 5.5M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20.5h18"/></svg>',
  in: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v14M6 12l6 6 6-6"/></svg>',
  out: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20V6M6 12l6-6 6 6"/></svg>',
  swap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h14l-3.5-3.5M20 16H6l3.5 3.5"/></svg>',
  bag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8h14l-1 12H6z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  refund: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.5"/><path d="M4 4v4.5h4.5"/></svg>',
  camera: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l1.5-2.5h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/></svg>',
  flag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4h11l-1.5 4L16 12H5"/></svg>',
  filter: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 6h16M7 12h10M10 18h4"/></svg>',
};

/* ---------- storage (IndexedDB) ---------- */
const DB = {
  db: null,
  open() { return new Promise((res, rej) => { const r = indexedDB.open('splitledger', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => { this.db = r.result; res(); }; r.onerror = () => rej(r.error); }); },
  get(k) { return new Promise((res, rej) => { const r = this.db.transaction('kv').objectStore('kv').get(k); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },
  put(k, v) { return new Promise((res, rej) => { const tx = this.db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); },
  del(k) { return new Promise((res, rej) => { const tx = this.db.transaction('kv', 'readwrite'); tx.objectStore('kv').delete(k); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); },
  keys() { return new Promise((res, rej) => { const r = this.db.transaction('kv').objectStore('kv').getAllKeys(); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },
};
/* ---------- photos ---------- */
const MAX_PHOTOS = 6;
const photoURLs = new Map();
const sessionPhotos = new Set(); // photos added since the app opened are never cleaned up
async function photoURL(id) {
  if (photoURLs.has(id)) return photoURLs.get(id);
  const b = await DB.get('p:' + id); if (!b) return '';
  const u = URL.createObjectURL(b); photoURLs.set(id, u); return u;
}
function fillPhotos(root) { $$('img[data-pid]', root).forEach(async im => { if (!im.getAttribute('src')) im.src = await photoURL(im.dataset.pid); }); }
async function compressImage(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Could not read this image')); i.src = url; });
    const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('Could not process this image')), 'image/jpeg', 0.8));
  } finally { URL.revokeObjectURL(url); }
}
async function savePhoto(file) { const blob = await compressImage(file); const id = 'ph_' + uid(); sessionPhotos.add(id); await DB.put('p:' + id, blob); return id; }
function viewPhoto(id) {
  const ov = h(`<div class="viewer"><img alt="Transaction photo"><button class="xbtn" aria-label="Close">${'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>'}</button></div>`);
  document.body.appendChild(ov); photoURL(id).then(u => $('img', ov).src = u);
  requestAnimationFrame(() => ov.classList.add('show'));
  ov.onclick = () => { ov.classList.remove('show'); setTimeout(() => ov.remove(), 260); };
}
const blobToDataURL = b => new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(b); });
function dataURLToBlob(du) {
  const [head, data] = du.split(','); const mime = (head.match(/data:([^;]+)/) || [])[1] || 'image/jpeg';
  const bin = atob(data); const arr = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}
async function cleanupPhotos() {
  try {
    const used = new Set(S.txns.flatMap(t => t.photos || []));
    for (const k of await DB.keys()) if (typeof k === 'string' && k.startsWith('p:') && !used.has(k.slice(2)) && !sessionPhotos.has(k.slice(2))) await DB.del(k);
  } catch (e) {}
}
const DEFAULT_CATS = ['Food', 'Groceries', 'Travel', 'Rent', 'Shopping', 'Bills', 'Entertainment', 'Health', 'Other'];
const fresh = () => ({ v: 1, friends: [], txns: [], cats: DEFAULT_CATS.slice(), settings: { theme: 'system', backupReminder: true, lastBackup: 0, lastSource: 'bank', setup: false } });
let S = fresh();
let D = L.compute([]);
let saveTimer = null;
function persist() { clearTimeout(saveTimer); saveTimer = setTimeout(() => DB.put('state', S).catch(e => toast('Could not save: ' + e.message)), 60); }
function commit() { D = L.compute(S.txns); persist(); renderAll(); }

/* ---------- people ---------- */
const friendById = id => S.friends.find(f => f.id === id);
const nameOf = id => id === ME ? 'You' : (friendById(id)?.name || 'Unknown');
function addFriend(name) {
  name = name.trim().replace(/\s+/g, ' '); if (!name) return null;
  const ex = S.friends.find(f => f.name.toLowerCase() === name.toLowerCase()); if (ex) return ex.id;
  const id = 'f_' + uid(); S.friends.push({ id, name }); persist(); return id;
}
const friendsSorted = () => S.friends.slice().sort((a, b) => a.name.localeCompare(b.name));

/* ---------- haptics / toast ---------- */
const hapticEl = h('<label class="haptic" aria-hidden="true"><input type="checkbox" switch></label>');
document.body.appendChild(hapticEl);
const ANDROID = !!window.AndroidBridge;
function haptic() { try { if (ANDROID) window.AndroidBridge.haptic(); else hapticEl.click(); } catch (e) {} }
let toastTimer;
function toast(msg, action) {
  const t = $('#toast'); t.innerHTML = `<span>${esc(msg)}</span>`;
  if (action) { const b = h(`<button>${esc(action.label)}</button>`); b.onclick = () => { action.fn(); hideToast(); }; t.appendChild(b); }
  t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(hideToast, action ? 5000 : 2600);
}
function hideToast() { $('#toast').classList.remove('show'); }

/* ---------- install (Add to Home Screen) ---------- */
let installPrompt = null, justInstalled = false;
const isStandalone = () => ANDROID || navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const inFrame = (() => { try { return window.top !== window; } catch (e) { return true; } })();
const canInstall = () => !isStandalone() && !justInstalled && !inFrame;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; try { renderHome(); renderSettings(); } catch (err) {} });
window.addEventListener('appinstalled', () => { installPrompt = null; justInstalled = true; toast('SplitLedger installed'); try { renderHome(); renderSettings(); } catch (err) {} });
const SHARE_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" style="width:18px;height:18px;vertical-align:-3px"><path d="M12 15V3M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>';
async function installApp() {
  if (installPrompt) {
    const p = installPrompt; installPrompt = null;
    p.prompt();
    try { const r = await p.userChoice; if (r.outcome !== 'accepted') installPrompt = p; } catch (e) {}
    renderHome(); renderSettings(); return;
  }
  const steps = isIOS
    ? [`Tap the <b>Share</b> button ${SHARE_ICON} in Safari's toolbar`, 'Scroll down and tap <b>Add to Home Screen</b>', 'Tap <b>Add</b>. SplitLedger appears on your home screen', 'Open it from the new icon from now on']
    : ['Tap Chrome\'s <b>⋮</b> menu (top right)', 'Tap <b>Install app</b> or <b>Add to Home screen</b>', 'Tap <b>Install</b>. SplitLedger appears with your apps', 'Open it from the new icon from now on'];
  const body = h(`<div><p class="muted" style="font-size:.92rem;margin-bottom:10px">Installing makes SplitLedger open full-screen like an app and work offline.</p>
    <ol class="isteps">${steps.map(x => `<li>${x}</li>`).join('')}</ol>
    ${isIOS && /crios|fxios|edgios/i.test(navigator.userAgent) ? '<p class="hint" style="text-align:left">If you don\'t see Add to Home Screen, open this page in Safari.</p>' : ''}</div>`);
  openSheet({ title: 'Install SplitLedger', body });
}

/* ---------- number animation ---------- */
function setNum(el, p, opts) {
  const from = el._v ?? p; el._v = p;
  if (from === p || reduced) { el.textContent = fmt(p, opts); return; }
  const t0 = performance.now(), dur = 520;
  cancelAnimationFrame(el._raf);
  const step = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(Math.round(from + (p - from) * e), opts); if (k < 1) el._raf = requestAnimationFrame(step); };
  el._raf = requestAnimationFrame(step);
}

/* ---------- keyboard-aware sheets ---------- */
if (window.visualViewport) {
  const vv = visualViewport;
  const f = () => document.documentElement.style.setProperty('--kb', Math.max(0, innerHeight - vv.height - vv.offsetTop) + 'px');
  vv.addEventListener('resize', f); vv.addEventListener('scroll', f);
}

/* ---------- sheets ---------- */
const sheets = [];
function openSheet({ title, body, foot, onClose, head }) {
  const el = h(`<div class="sheet" role="dialog"><div class="grab"><i></i></div><div class="sheet-head"><h3>${esc(title || '')}</h3><button class="xbtn" aria-label="Close">${I.x}</button></div><div class="sheet-body"></div></div>`);
  if (head) $('.sheet-head h3', el).replaceWith(head);
  $('.sheet-body', el).appendChild(body);
  if (foot) { const f = h('<div class="sheet-foot"></div>'); f.appendChild(foot); el.appendChild(f); }
  document.body.appendChild(el);
  const api = { el, close };
  sheets.push(api);
  $('#scrim').classList.add('show');
  el.getBoundingClientRect();
  requestAnimationFrame(() => el.classList.add('show'));
  $('.xbtn', el).onclick = () => close();
  // drag to dismiss
  let y0 = null, dy = 0, t0 = 0;
  const startDrag = e => { y0 = e.touches[0].clientY; t0 = performance.now(); dy = 0; el.classList.add('dragging'); };
  const moveDrag = e => { if (y0 === null) return; dy = Math.max(0, e.touches[0].clientY - y0); el.style.transform = `translateY(${dy}px)`; e.preventDefault(); };
  const endDrag = () => { if (y0 === null) return; el.classList.remove('dragging'); const v = dy / (performance.now() - t0); if (dy > 130 || v > 0.6) close(); else el.style.transform = ''; y0 = null; };
  for (const z of [$('.grab', el), $('.sheet-head', el)]) {
    z.addEventListener('touchstart', startDrag, { passive: true });
    z.addEventListener('touchmove', moveDrag, { passive: false });
    z.addEventListener('touchend', endDrag);
  }
  let closed = false;
  function close() {
    if (closed) return; closed = true;
    const i = sheets.indexOf(api); if (i >= 0) sheets.splice(i, 1);
    el.style.transform = ''; el.classList.remove('show');
    if (!sheets.length) $('#scrim').classList.remove('show');
    if (document.activeElement && el.contains(document.activeElement)) document.activeElement.blur();
    setTimeout(() => el.remove(), 450);
    onClose && onClose();
  }
  return api;
}
$('#scrim').onclick = () => { const s = sheets[sheets.length - 1]; s && s.close(); };

function askText(title, placeholder, initial = '') {
  return new Promise(resolve => {
    const body = h(`<div><input class="input" placeholder="${esc(placeholder)}" value="${esc(initial)}" autocomplete="off" autocapitalize="words" enterkeyhint="done"></div>`);
    const foot = h('<button class="btn">Done</button>');
    const inp = $('input', body);
    let done = false;
    const s = openSheet({ title, body, foot, onClose: () => { if (!done) resolve(null); } });
    const ok = () => { if (!inp.value.trim()) return; done = true; resolve(inp.value.trim()); s.close(); };
    foot.onclick = ok; inp.onkeydown = e => { if (e.key === 'Enter') ok(); };
    inp.focus();
  });
}

function ask(title, msg, ok = 'Continue', danger = false) {
  return new Promise(resolve => {
    const body = h(`<div><p style="font-size:.95rem;line-height:1.45">${esc(msg)}</p></div>`);
    const foot = h(`<div class="row2"><button class="btn ghost" data-r="0">Cancel</button><button class="btn" data-r="1" style="${danger ? 'background:var(--neg)' : ''}">${esc(ok)}</button></div>`);
    let done = false;
    const s = openSheet({ title, body, foot, onClose: () => { if (!done) resolve(false); } });
    foot.onclick = e => { const b = e.target.closest('[data-r]'); if (!b) return; done = true; resolve(b.dataset.r === '1'); s.close(); };
  });
}
/* ---------- transaction descriptions ---------- */
function txTitle(t) {
  switch (t.type) {
    case 'expense': return t.desc || t.cat || 'Expense';
    case 'income': return t.desc || 'Income';
    case 'refund': return 'Refund' + (t.desc ? ' · ' + t.desc : '');
    case 'transfer': return t.desc || (t.from === 'bank' ? 'Cash withdrawal' : 'Cash deposit');
    case 'opening': return 'Opening balance';
    case 'settle': {
      const n = nameOf(t.friend);
      if (t.dir === 'in') return t.kind === 'borrow' ? `Borrowed from ${n}` : `${n} paid you back`;
      return t.kind === 'lend' ? `Lent to ${n}` : `You paid ${n}`;
    }
  }
  return 'Transaction';
}
const paidByText = t => t.payers.map(p => `${nameOf(p.who)} ${fmt(p.amount)}${p.who === ME && t.payers.length > 1 ? ' ' + srcName(p.source) : ''}`).join(' · ');
function txIcon(t) {
  if (t.type === 'expense') return t.kind === 'split' ? ['split', I.users] : ['', I.bag];
  if (t.type === 'income' || t.type === 'refund' || (t.type === 'settle' && t.dir === 'in')) return ['in', t.type === 'refund' ? I.refund : I.in];
  if (t.type === 'transfer') return ['', I.swap];
  if (t.type === 'opening') return ['', I.flag];
  return ['', I.out];
}
function txRow(t) {
  const [ic, svg] = txIcon(t);
  let sub = '', amt = '', s2 = '';
  if (t.type === 'expense') {
    sub = `<span class="tag ${t.kind === 'split' ? 'split' : ''}">${t.kind === 'split' ? 'Split' : 'Personal'}</span>${esc(paidByText(t))}`;
    amt = fmt(t.amount);
    const ms = L.myShare(t); s2 = t.kind === 'split' ? `Your share ${fmt(ms)}` : (L.myPaid(t) ? [...new Set(t.payers.filter(p => p.who === ME).map(p => srcName(p.source)))].join(' + ') : `Paid by ${esc(nameOf(t.payers[0].who))}`);
  } else if (t.type === 'transfer') { sub = `${srcName(t.from)} → ${srcName(t.to)}`; amt = fmt(t.amount); }
  else if (t.type === 'opening') { sub = `Cash ${fmt(t.cash || 0)} · Bank ${fmt(t.bank || 0)}`; amt = fmt((t.cash || 0) + (t.bank || 0)); }
  else {
    const inflow = t.type !== 'settle' || t.dir === 'in';
    sub = esc(t.type === 'refund' ? (t.cat || 'Refund') : t.type === 'income' ? 'Income' : (t.kind === 'borrow' || t.kind === 'lend' ? 'Loan' : 'Settle up')) + ' · ' + srcName(t.source);
    amt = `<span class="${inflow ? 'pos' : ''}">${inflow ? '+' : '−'}${fmt(t.amount)}</span>`;
  }
  return `<div class="txwrap" data-id="${t.id}"><div class="txactions"><button class="ed" data-act="edit">Edit</button><button class="del" data-act="del">Delete</button></div>
  <div class="tx"><div class="ticon ${ic}">${svg}</div><div class="tmain"><div class="ttitle">${esc(txTitle(t))}${t.photos && t.photos.length ? `<span class="pic">${I.camera}</span>` : ''}</div><div class="tsub">${sub}</div></div>
  <div class="tamt num"><div class="a">${amt}</div>${s2 ? `<div class="s">${s2}</div>` : ''}</div></div></div>`;
}
const sortedTxns = () => S.txns.slice().sort((a, b) => b.date.localeCompare(a.date) || (a.type === 'opening') - (b.type === 'opening') || (b.ts || 0) - (a.ts || 0));

/* swipe rows + taps (delegated) */
let openRow = null;
function closeRow() { if (openRow) { openRow.style.transform = ''; openRow = null; } }
function bindList(container) {
  let row = null, sx = 0, sy = 0, base = 0, dx = 0, decided = false, horiz = false, swiped = false;
  container.addEventListener('touchstart', e => {
    const tx = e.target.closest('.tx'); if (!tx) return;
    if (openRow && openRow !== tx) closeRow();
    row = tx; sx = e.touches[0].clientX; sy = e.touches[0].clientY; base = tx === openRow ? -152 : 0; dx = base; decided = false; horiz = false;
  }, { passive: true });
  container.addEventListener('touchmove', e => {
    if (!row) return;
    const mx = e.touches[0].clientX - sx, my = e.touches[0].clientY - sy;
    if (!decided) { if (Math.abs(mx) < 8 && Math.abs(my) < 8) return; decided = true; horiz = Math.abs(mx) > Math.abs(my); if (horiz) row.classList.add('dragging'); else { row = null; return; } }
    e.preventDefault();
    dx = Math.min(0, Math.max(-210, base + mx)); if (dx < -152) dx = -152 + (dx + 152) * 0.35;
    row.style.transform = `translateX(${dx}px)`;
  }, { passive: false });
  container.addEventListener('touchend', () => {
    if (!row) return;
    if (horiz) {
      row.classList.remove('dragging'); swiped = true; setTimeout(() => swiped = false, 60);
      if (dx < -60) { row.style.transform = 'translateX(-152px)'; openRow = row; haptic(); } else { row.style.transform = ''; if (openRow === row) openRow = null; }
    }
    row = null;
  });
  container.addEventListener('click', e => {
    const wrap = e.target.closest('.txwrap'); if (!wrap) return;
    const t = S.txns.find(x => x.id === wrap.dataset.id); if (!t) return;
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'edit') { closeRow(); editTxn(t); return; }
    if (act === 'del') { closeRow(); deleteTxn(t); return; }
    if (swiped) return;
    if (openRow) { closeRow(); return; }
    showTxn(t);
  });
}

/* ---------- views ---------- */
let current = 'home';
const TITLES = { home: 'Home', history: 'History', friends: 'Friends', settings: 'Settings' };
function setView(v) {
  if (v === current) { $('#v-' + v).scrollTo({ top: 0, behavior: 'smooth' }); return; }
  current = v; closeRow();
  $$('.view').forEach(x => x.classList.toggle('active', x.id === 'v-' + v));
  $$('.tab').forEach(x => x.classList.toggle('active', x.dataset.view === v));
  $('#title').textContent = TITLES[v];
  $('#topbar').classList.toggle('scrolled', $('#v-' + v).scrollTop > 4);
  $('#fab').style.display = v === 'settings' ? 'none' : '';
}
function renderAll() { renderHome(); renderHistory(); renderFriends(); renderSettings(); }

/* Home */
let homeBuilt = false;
function buildHome() {
  $('#v-home').innerHTML = `
  <div class="stack">
    <div id="h-banner"></div>
    <div class="card"><div class="label">Total balance</div><div class="huge num" id="h-total" style="margin-top:6px">₹0</div></div>
    <div class="row2">
      <div class="card"><div class="bal-icon">${I.cash}</div><div class="label">Cash in hand</div><div class="big num" id="h-cash">₹0</div></div>
      <div class="card"><div class="bal-icon">${I.bank}</div><div class="label">Bank account</div><div class="big num" id="h-bank">₹0</div></div>
    </div>
    <div class="row2">
      <button class="card" style="text-align:left" data-go="friends"><div class="label">Owed to you</div><div class="big num pos" id="h-owed" style="font-size:1.4rem">₹0</div></button>
      <button class="card" style="text-align:left" data-go="friends"><div class="label">You owe</div><div class="big num neg" id="h-owe" style="font-size:1.4rem">₹0</div></button>
    </div>
  </div>
  <div class="section-title"><h2 id="h-month">This month</h2></div>
  <div class="card"><div class="row2" style="margin-bottom:6px">
    <div><div class="label">You spent</div><div class="big num" id="h-spent" style="font-size:1.4rem">₹0</div></div>
    <div><div class="label">Money in</div><div class="big num pos" id="h-in" style="font-size:1.4rem">₹0</div></div></div>
    <div id="h-cats"></div></div>
  <div class="section-title"><h2>Recent</h2><button class="link" data-go="history">See all</button></div>
  <div id="h-recent"></div>`;
  $('#v-home').addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g) setView(g.dataset.go); });
  bindList($('#h-recent'));
  homeBuilt = true;
}
function renderHome() {
  if (!homeBuilt) buildHome();
  setNum($('#h-total'), D.bal.cash + D.bal.bank);
  setNum($('#h-cash'), D.bal.cash); setNum($('#h-bank'), D.bal.bank);
  $('#h-cash').classList.toggle('neg', D.bal.cash < 0); $('#h-bank').classList.toggle('neg', D.bal.bank < 0);
  setNum($('#h-owed'), D.owedToMe); setNum($('#h-owe'), D.iOwe);
  const mk = monthKey(today());
  $('#h-month').textContent = new Date().toLocaleDateString('en-IN', { month: 'long' });
  let spent = 0, inc = 0; const cats = {};
  for (const t of S.txns) {
    if (monthKey(t.date) !== mk) continue;
    if (t.type === 'expense') { const s = L.myShare(t); spent += s; cats[t.cat || 'Other'] = (cats[t.cat || 'Other'] || 0) + s; }
    else if (t.type === 'refund') { spent -= t.amount; cats[t.cat || 'Other'] = (cats[t.cat || 'Other'] || 0) - t.amount; }
    else if (t.type === 'income') inc += t.amount;
  }
  setNum($('#h-spent'), spent); setNum($('#h-in'), inc);
  const top = Object.entries(cats).filter(c => c[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const max = top[0]?.[1] || 1;
  $('#h-cats').innerHTML = top.length ? '<div style="margin-top:10px">' + top.map(([c, v]) => `<div class="catbar"><span>${esc(c)}</span><div class="track"><div class="fill" style="width:${Math.max(4, v / max * 100)}%"></div></div><span class="num muted">${fmt(v)}</span></div>`).join('') + '</div>' : '';
  const rec = sortedTxns().slice(0, 5);
  $('#h-recent').innerHTML = rec.length ? `<div class="list">${rec.map(txRow).join('')}</div>` : `<div class="card empty"><div class="serif">Nothing here yet</div>Tap + to add your first transaction.</div>`;
  const showInstall = canInstall() && !S.settings.installDismissed && (installPrompt || isIOS);
  const since = S.settings.lastBackup || Math.min(...S.txns.map(t => t.ts || Date.now()), Date.now());
  const due = S.settings.backupReminder && S.txns.length > 1 && Date.now() - since > 7 * 864e5;
  $('#h-banner').innerHTML = (showInstall ? `<div class="installcard"><img src="icons/icon-192.png" alt=""><div class="tmain"><div class="ttitle">Install SplitLedger</div><div class="tsub">Works offline, like an app</div></div><button class="ibtn" id="h-inst">Install</button><button class="rm" id="h-instx" aria-label="Dismiss">${I.x}</button></div>` : '')
    + (due ? `<div class="banner"><span>It's been a while since your last backup.</span><button class="link" id="h-bk">Back up</button></div>` : '');
  if (due) $('#h-bk').onclick = exportJSON;
  if (showInstall) { $('#h-inst').onclick = installApp; $('#h-instx').onclick = () => { S.settings.installDismissed = true; persist(); renderHome(); }; }
}

/* History */
const HF = { q: '', type: 'all', source: '', friend: '', cat: '', from: '', to: '', more: false };
let histBuilt = false, histItems = [], histShown = 0, histObs = null;
function buildHistory() {
  const v = $('#v-history');
  v.innerHTML = `<div class="search">${I.search}<input id="hq" type="search" placeholder="Search" autocomplete="off"><button id="hmore" class="xbtn" aria-label="More filters">${I.filter}</button></div>
  <div class="chips" id="htypes"></div><div id="hmorebox"></div><div id="hlist"></div><div id="hsent" style="height:1px"></div>`;
  $('#hq').addEventListener('input', e => { HF.q = e.target.value.toLowerCase(); scheduleHist(); });
  $('#hmore').onclick = () => { HF.more = !HF.more; drawMore(); };
  $('#htypes').onclick = e => { const c = e.target.closest('[data-t]'); if (!c) return; HF.type = c.dataset.t; drawTypes(); renderHistory(); };
  bindList($('#hlist'));
  histObs = new IntersectionObserver(es => { if (es[0].isIntersecting) appendHist(); }, { root: v, rootMargin: '600px' });
  histObs.observe($('#hsent'));
  histBuilt = true; drawTypes(); drawMore();
}
function drawTypes() {
  const T = [['all', 'All'], ['expense', 'Expenses'], ['split', 'Split'], ['in', 'Money in'], ['transfer', 'Transfers'], ['settle', 'Friend payments']];
  $('#htypes').innerHTML = T.map(([k, l]) => `<button class="chip ${HF.type === k ? 'on' : ''}" data-t="${k}">${l}</button>`).join('');
}
function drawMore() {
  const b = $('#hmorebox');
  if (!HF.more) { b.innerHTML = ''; return; }
  b.innerHTML = `<div class="morefilters">
    <select class="input" data-hf="source"><option value="">Cash & Bank</option><option value="cash">Cash only</option><option value="bank">Bank only</option></select>
    <select class="input" data-hf="friend"><option value="">Any friend</option>${friendsSorted().map(f => `<option value="${f.id}">${esc(f.name)}</option>`).join('')}</select>
    <select class="input" data-hf="cat"><option value="">Any category</option>${S.cats.map(c => `<option>${esc(c)}</option>`).join('')}</select>
    <button class="input" id="hclear" style="color:var(--accent);font-weight:600">Clear filters</button>
    <input class="input" type="date" data-hf="from" aria-label="From date"><input class="input" type="date" data-hf="to" aria-label="To date"></div>`;
  $$('[data-hf]', b).forEach(el => { el.value = HF[el.dataset.hf]; el.onchange = () => { HF[el.dataset.hf] = el.value; renderHistory(); }; });
  $('#hclear').onclick = () => { Object.assign(HF, { source: '', friend: '', cat: '', from: '', to: '', type: 'all' }); drawTypes(); drawMore(); renderHistory(); };
}
let histRaf = 0;
function scheduleHist() { cancelAnimationFrame(histRaf); histRaf = requestAnimationFrame(renderHistory); }
function involves(t, f) {
  if (t.type === 'settle') return t.friend === f;
  if (t.type === 'expense') return t.payers.some(p => p.who === f) || t.shares.some(s => s.who === f);
  return false;
}
function matchHist(t) {
  const ty = HF.type;
  if (ty === 'expense' && t.type !== 'expense') return false;
  if (ty === 'split' && !(t.type === 'expense' && t.kind === 'split')) return false;
  if (ty === 'in' && !(t.type === 'income' || t.type === 'refund' || (t.type === 'settle' && t.dir === 'in'))) return false;
  if (ty === 'transfer' && t.type !== 'transfer') return false;
  if (ty === 'settle' && t.type !== 'settle') return false;
  if (HF.source) { const d = L.txnBalance(t); if (!d[HF.source]) return false; }
  if (HF.friend && !involves(t, HF.friend)) return false;
  if (HF.cat && t.cat !== HF.cat) return false;
  if (HF.from && t.date < HF.from) return false;
  if (HF.to && t.date > HF.to) return false;
  if (HF.q) {
    const hay = (txTitle(t) + ' ' + (t.desc || '') + ' ' + (t.cat || '') + ' ' + (t.type === 'expense' ? t.payers.concat(t.shares).map(p => nameOf(p.who)).join(' ') : '') + ' ' + (t.amount / 100)).toLowerCase();
    if (!hay.includes(HF.q)) return false;
  }
  return true;
}
function renderHistory() {
  if (!histBuilt) buildHistory();
  histItems = sortedTxns().filter(matchHist); histShown = 0;
  $('#hlist').innerHTML = histItems.length ? '' : `<div class="empty"><div class="serif">No transactions</div>${S.txns.length ? 'Try a different filter.' : 'Tap + to add one.'}</div>`;
  appendHist();
}
function appendHist() {
  if (histShown >= histItems.length) return;
  const list = $('#hlist'), chunk = histItems.slice(histShown, histShown + 60);
  let html = '', lastDay = histShown ? histItems[histShown - 1].date : null, open = false;
  let lastList = list.lastElementChild && list.lastElementChild.classList.contains('list') ? list.lastElementChild : null;
  const parts = [];
  for (const t of chunk) {
    if (t.date !== lastDay) { if (open) html += '</div>'; html += `<div class="day">${dayLabel(t.date)}</div><div class="list">`; open = true; lastDay = t.date; parts.push(null); }
    else if (!open && lastList) { lastList.insertAdjacentHTML('beforeend', txRow(t)); continue; }
    html += txRow(t);
  }
  if (open) html += '</div>';
  list.insertAdjacentHTML('beforeend', html);
  histShown += chunk.length;
}

/* Friends */
function renderFriends() {
  const v = $('#v-friends');
  const fs = friendsSorted().map(f => ({ f, n: D.friendNet.get(f.id) || 0 }));
  const owes = fs.filter(x => x.n > 0).sort((a, b) => b.n - a.n), owe = fs.filter(x => x.n < 0).sort((a, b) => a.n - b.n), settled = fs.filter(x => !x.n);
  const row = ({ f, n }) => `<button class="friend" style="width:100%;text-align:left" data-fid="${f.id}"><div class="avatar">${esc(f.name[0].toUpperCase())}</div>
    <div class="tmain"><div class="ttitle">${esc(f.name)}</div><div class="status ${n > 0 ? 'pos' : n < 0 ? 'neg' : 'muted'}">${n > 0 ? 'Owes you' : n < 0 ? 'You owe' : 'Settled up'}</div></div>
    <div class="num ${n > 0 ? 'pos' : n < 0 ? 'neg' : 'muted'}" style="font-weight:600">${n ? fmt(Math.abs(n)) : ''}</div></button>`;
  const group = (title, arr) => arr.length ? `<div class="day">${title}</div><div class="list">${arr.map(row).join('')}</div>` : '';
  v.innerHTML = `<div class="row2">
      <div class="card"><div class="label">Owed to you</div><div class="big num pos" style="font-size:1.4rem">${fmt(D.owedToMe)}</div></div>
      <div class="card"><div class="label">You owe</div><div class="big num neg" style="font-size:1.4rem">${fmt(D.iOwe)}</div></div></div>
    ${fs.length ? group('Owes you', owes) + group('You owe', owe) + group('Settled', settled) : `<div class="card empty" style="margin-top:16px"><div class="serif">No friends yet</div>Add friends when you split an expense, or add one now.</div>`}
    ${D.others.length ? `<details style="margin-top:6px"><summary class="day" style="list-style:none;cursor:pointer">Between friends ▾</summary><div class="list">${D.others.map(o => `<div class="friend"><div class="tmain"><div class="ttitle">${esc(nameOf(o.from))} → ${esc(nameOf(o.to))}</div><div class="status muted">From shared expenses</div></div><div class="num" style="font-weight:600">${fmt(o.amount)}</div></div>`).join('')}</div></details>` : ''}
    <button class="btn ghost" id="addfriend" style="margin-top:20px">Add a friend</button>`;
  v.onclick = async e => {
    const b = e.target.closest('[data-fid]'); if (b) return showFriend(b.dataset.fid);
    if (e.target.closest('#addfriend')) { const n = await askText('New friend', 'Name'); if (n) { addFriend(n); renderFriends(); haptic(); } }
  };
}
function showFriend(id) {
  const f = friendById(id); if (!f) return;
  const n = D.friendNet.get(id) || 0;
  const txs = sortedTxns().filter(t => involves(t, id));
  const body = h(`<div><div style="text-align:center;padding:6px 0 14px"><div class="label">${n > 0 ? `${esc(f.name)} owes you` : n < 0 ? `You owe ${esc(f.name)}` : 'All settled up'}</div>
    <div class="huge num ${n > 0 ? 'pos' : n < 0 ? 'neg' : ''}" style="margin-top:4px">${fmt(Math.abs(n))}</div></div>
    ${n ? '<button class="btn" data-a="settle">Settle up</button>' : ''}
    <div class="row2" style="margin-top:10px"><button class="btn ghost" data-a="rename">Rename</button><button class="btn ghost" data-a="del">Delete</button></div>
    <div class="day">Shared transactions</div><div class="fl">${txs.length ? `<div class="list">${txs.map(txRow).join('')}</div>` : '<div class="empty">Nothing shared yet.</div>'}</div></div>`);
  const s = openSheet({ title: f.name, body });
  bindList($('.fl', body));
  body.addEventListener('click', async e => {
    const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
    if (a === 'settle') { s.close(); openForm(n > 0 ? { type: 'in', inKind: 'repay', friend: id, amount: rupees(n) } : { type: 'out', outKind: 'repay', friend: id, amount: rupees(-n) }); }
    if (a === 'rename') { const nn = await askText('Rename', 'Name', f.name); if (nn) { f.name = nn.trim(); s.close(); commit(); } }
    if (a === 'del') {
      if (txs.length) { toast(`${f.name} has transactions, so they can't be deleted`); return; }
      S.friends = S.friends.filter(x => x.id !== id); s.close(); commit();
    }
  });
}

/* Settings */
function renderSettings() {
  const st = S.settings, v = $('#v-settings');
  const opening = S.txns.find(t => t.type === 'opening');
  v.innerHTML = `
  ${canInstall() ? `<div class="day">App</div><div class="list"><button class="setrow" data-s="install"><span>Install app</span><span class="v">${installPrompt ? 'Ready' : isIOS ? 'Add to Home Screen' : 'How to'}</span></button></div>` : ''}
  <div class="day">Appearance</div>
  <div class="seg" id="theme">${['system', 'light', 'dark'].map(k => `<button class="${st.theme === k ? 'on' : ''}" data-k="${k}">${k[0].toUpperCase() + k.slice(1)}</button>`).join('')}</div>
  <div class="day">Money</div>
  <div class="list"><button class="setrow" data-s="opening"><span>Opening balance</span><span class="v num">${opening ? fmt((opening.cash || 0) + (opening.bank || 0)) + ' · ' + new Date(opening.date + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Not set'}</span></button>
  <button class="setrow" data-s="cats"><span>Categories</span><span class="v">${S.cats.length}</span></button></div>
  <div class="day">Backup</div>
  <div class="list">
    <button class="setrow" data-s="export"><span>Back up now</span><span class="v">${st.lastBackup ? new Date(st.lastBackup).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : 'Never'}</span></button>
    <button class="setrow" data-s="import"><span>Restore from backup</span><span class="v">JSON</span></button>
    <button class="setrow" data-s="csv"><span>Export to CSV</span><span class="v">Spreadsheet</span></button>
    <button class="setrow" data-s="remind"><span>Weekly backup reminder</span><span class="switch ${st.backupReminder ? 'on' : ''}"></span></button>
  </div>
  <p class="hint" style="text-align:left;margin:8px 6px 0">${ANDROID ? 'Your data is stored only on this phone. Uninstalling the app deletes it, so keep a backup (saved to Downloads › SplitLedger).' : 'Your data is stored only on this iPhone. Deleting the home screen icon deletes it, so keep a backup in Files or iCloud Drive.'}</p>
  <div class="day">Danger zone</div>
  <div class="list"><button class="setrow danger" data-s="reset"><span>Erase all data</span></button></div>
  <p class="hint">SplitLedger ${VERSION} · ${S.txns.length} transactions</p>`;
  $('#theme').onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; st.theme = b.dataset.k; applyTheme(); persist(); renderSettings(); };
  v.querySelectorAll('[data-s]').forEach(b => b.onclick = () => {
    const k = b.dataset.s;
    if (k === 'install') installApp();
    if (k === 'opening') openingSheet();
    if (k === 'cats') catsSheet();
    if (k === 'export') exportJSON();
    if (k === 'import') $('#importFile').click();
    if (k === 'csv') exportCSV();
    if (k === 'remind') { st.backupReminder = !st.backupReminder; persist(); renderSettings(); renderHome(); }
    if (k === 'reset') (async () => {
      if (!await ask('Erase all data?', 'This deletes every transaction, friend and setting on this iPhone. It cannot be undone.', 'Erase', true)) return;
      if (!await ask('Are you absolutely sure?', 'Consider backing up first. Your data cannot be recovered after this.', 'Erase everything', true)) return;
      S = fresh(); S.settings.setup = true; commit(); toast('All data erased');
    })();
  });
}
function applyTheme() {
  const t = S.settings.theme;
  if (t === 'system') document.documentElement.removeAttribute('data-theme'); else document.documentElement.dataset.theme = t;
}
function openingSheet(first) {
  const op = S.txns.find(t => t.type === 'opening');
  const body = h(`<div>${first ? '<p class="muted" style="font-size:.92rem;margin-bottom:6px">Welcome. Enter the money you have right now so your balances start correct. You can change this later in Settings.</p>' : ''}
    <label class="field"><span class="label">Cash in hand</span><input class="input num" inputmode="decimal" placeholder="0" data-k="cash" value="${op ? rupees(op.cash || 0) : ''}"></label>
    <label class="field"><span class="label">Bank account</span><input class="input num" inputmode="decimal" placeholder="0" data-k="bank" value="${op ? rupees(op.bank || 0) : ''}"></label>
    <label class="field"><span class="label">As of date</span><input class="input" type="date" data-k="date" value="${op ? op.date : today()}" max="${today()}"></label>
    <p class="hint" style="text-align:left;margin:6px 2px 0">The date your starting balances were correct. Add transactions after this date.</p>
    ${first ? '<button class="link" data-k="restore" style="margin-top:16px;display:block;width:100%;text-align:center">Restore from a backup instead</button>' : ''}</div>`);
  const foot = h(`<button class="btn">${first ? 'Get started' : 'Save'}</button>`);
  const s = openSheet({ title: first ? 'Set up SplitLedger' : 'Opening balance', body, foot, onClose: () => { if (first && !S.settings.setup) { S.settings.setup = true; persist(); } } });
  const restore = $('[data-k="restore"]', body); if (restore) restore.onclick = () => { s.close(); $('#importFile').click(); };
  foot.onclick = () => {
    const cash = toP($('[data-k="cash"]', body).value), bank = toP($('[data-k="bank"]', body).value);
    const date = $('[data-k="date"]', body).value || today();
    if (op) { op.cash = cash; op.bank = bank; op.date = date; op.ts = 0; } else if (cash || bank) S.txns.push({ id: uid(), type: 'opening', cash, bank, date, ts: 0 });
    S.settings.setup = true; s.close(); commit(); haptic();
  };
}
function catsSheet() {
  const body = h('<div></div>');
  const draw = () => {
    body.innerHTML = `<div class="list">${S.cats.map((c, i) => `<div class="setrow"><span>${esc(c)}</span>${c === 'Other' ? '' : `<button class="rm" data-i="${i}" aria-label="Remove">${I.x}</button>`}</div>`).join('')}</div>
      <button class="btn ghost" style="margin-top:14px" data-add>Add category</button>`;
  };
  draw();
  body.onclick = async e => {
    const r = e.target.closest('[data-i]'); if (r) { S.cats.splice(+r.dataset.i, 1); persist(); draw(); return; }
    if (e.target.closest('[data-add]')) { const n = await askText('New category', 'Name'); if (n && !S.cats.some(c => c.toLowerCase() === n.toLowerCase())) { S.cats.splice(S.cats.length - 1, 0, n); persist(); draw(); renderSettings(); } }
  };
  openSheet({ title: 'Categories', body, onClose: renderSettings });
}

/* ---------- export / import ---------- */
async function shareOrDownload(name, text, type) {
  const blob = new Blob([text], { type });
  if (ANDROID) {
    const b64 = (await blobToDataURL(blob)).split(',')[1];
    const res = window.AndroidBridge.saveFile(name, b64, type);
    if (res === 'ok') { toast('Saved to Downloads › SplitLedger'); return true; }
    toast('Could not save: ' + res); return false;
  }
  const file = new File([blob], name, { type });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return true; }
  } catch (e) { if (e.name === 'AbortError') return false; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); return true;
}
async function exportJSON() {
  const photos = {};
  for (const id of new Set(S.txns.flatMap(t => t.photos || []))) { const b = await DB.get('p:' + id).catch(() => null); if (b) photos[id] = await blobToDataURL(b); }
  const ok = await shareOrDownload(`SplitLedger-backup-${today()}.json`, JSON.stringify({ app: 'SplitLedger', exported: new Date().toISOString(), data: S, photos }), 'application/json');
  if (ok) { S.settings.lastBackup = Date.now(); persist(); renderSettings(); renderHome(); if (!ANDROID) toast('Backup created'); }
}
function exportCSV() {
  const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [['Date', 'Type', 'Description', 'Category', 'Total', 'Your share', 'You paid', 'Cash change', 'Bank change', 'Paid by', 'Split']];
  for (const t of sortedTxns()) {
    const d = L.txnBalance(t);
    rows.push([t.date, t.type === 'expense' ? (t.kind === 'split' ? 'Split expense' : 'Personal expense') : t.type, txTitle(t), t.cat || '',
      ((t.amount ?? ((t.cash || 0) + (t.bank || 0))) / 100).toFixed(2), (L.myShare(t) / 100).toFixed(2), (L.myPaid(t) / 100).toFixed(2), (d.cash / 100).toFixed(2), (d.bank / 100).toFixed(2),
      t.type === 'expense' ? paidByText(t) : '', t.type === 'expense' ? t.shares.map(s => `${nameOf(s.who)} ${(s.amount / 100).toFixed(2)}`).join('; ') : '']);
  }
  shareOrDownload(`SplitLedger-${today()}.csv`, rows.map(r => r.map(q).join(',')).join('\n'), 'text/csv');
}
$('#importFile').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const j = JSON.parse(await f.text()); const d = j.data || j;
    if (!Array.isArray(d.txns) || !Array.isArray(d.friends)) throw new Error('Not a SplitLedger backup');
    if (S.txns.length && !await ask('Restore backup?', `This replaces your current data with the backup (${d.txns.length} transactions).`, 'Restore', true)) return;
    if (j.photos) for (const [id, du] of Object.entries(j.photos)) { try { await DB.put('p:' + id, dataURLToBlob(du)); photoURLs.delete(id); } catch (e) {} }
    S = Object.assign(fresh(), d); S.settings = Object.assign(fresh().settings, d.settings, { setup: true });
    sheets.slice().forEach(x => x.close());
    applyTheme(); commit(); toast(`Restored ${d.txns.length} transactions`); haptic();
  } catch (err) { toast('Could not restore: ' + err.message); }
});

/* ---------- transaction detail / delete ---------- */
function showTxn(t) {
  const d = L.txnBalance(t);
  let rows = `<div class="kv"><span>Date</span><span>${dayLabel(t.date)}</span></div>`;
  if (t.type === 'expense') {
    rows += `<div class="kv"><span>Type</span><span>${t.kind === 'split' ? 'Split with friends' : 'Personal'}</span></div>`;
    if (t.cat) rows += `<div class="kv"><span>Category</span><span>${esc(t.cat)}</span></div>`;
    rows += `<div class="day">Paid by</div>` + t.payers.map(p => `<div class="kv"><span>${esc(nameOf(p.who))}${p.who === ME ? ' · ' + srcName(p.source) : ''}</span><span class="num">${fmt(p.amount)}</span></div>`).join('');
    if (t.kind === 'split') rows += `<div class="day">Split ${t.method === 'equal' ? 'equally' : 'by ' + t.method}</div>` + t.shares.map(s => `<div class="kv"><span>${esc(nameOf(s.who))}</span><span class="num">${fmt(s.amount)}</span></div>`).join('');
    const debts = L.expenseDebts(t.payers, t.shares);
    if (debts.length) rows += `<div class="day">Who owes whom</div>` + debts.map(x => `<div class="kv"><span>${esc(nameOf(x.from))} → ${esc(nameOf(x.to))}</span><span class="num">${fmt(x.amount)}</span></div>`).join('');
  } else if (t.cat) rows += `<div class="kv"><span>Category</span><span>${esc(t.cat)}</span></div>`;
  if (t.type === 'settle' && t.kind === 'repay') {
    const ap = t.applied ?? t.amount;
    rows += `<div class="day">With ${esc(nameOf(t.friend))}</div><div class="kv"><span>Settled in the app</span><span class="num">${fmt(ap)}</span></div>`;
    if (ap < t.amount) rows += `<div class="kv"><span>Older debt (not tracked)</span><span class="num">${fmt(t.amount - ap)}</span></div>`;
  }
  const eff = [d.cash ? `Cash ${fmt(d.cash, { plus: true })}` : '', d.bank ? `Bank ${fmt(d.bank, { plus: true })}` : ''].filter(Boolean).join(' · ') || 'No change';
  rows += `<div class="day">Your balances</div><div class="kv"><span>Effect</span><span class="num">${eff}</span></div>`;
  if (t.desc && t.type !== 'expense' && t.type !== 'income') rows += `<div class="kv"><span>Note</span><span>${esc(t.desc)}</span></div>`;
  if (t.photos && t.photos.length) rows += `<div class="day">Photos</div><div class="photos big">${t.photos.map(id => `<div class="ph"><img data-pid="${id}" data-view="${id}" alt="Photo"></div>`).join('')}</div>`;
  const amt = t.type === 'opening' ? (t.cash || 0) + (t.bank || 0) : t.amount;
  const body = h(`<div><div style="text-align:center;padding:4px 0 10px"><div class="huge num">${fmt(amt)}</div></div>${rows}</div>`);
  fillPhotos(body);
  body.addEventListener('click', e => { const v = e.target.closest('[data-view]'); if (v) viewPhoto(v.dataset.view); });
  const foot = h(`<div class="row2"><button class="btn ghost" data-a="del" style="color:var(--neg)">Delete</button><button class="btn" data-a="edit">Edit</button></div>`);
  const s = openSheet({ title: txTitle(t), body, foot });
  foot.onclick = e => { const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return; s.close(); if (a === 'edit') setTimeout(() => editTxn(t), 120); else deleteTxn(t); };
}
function deleteTxn(t) {
  const i = S.txns.indexOf(t); if (i < 0) return;
  S.txns.splice(i, 1); commit(); haptic();
  toast('Transaction deleted', { label: 'Undo', fn: () => { S.txns.splice(i, 0, t); commit(); } });
}
function editTxn(t) {
  if (t.type === 'opening') return openingSheet();
  const p = { edit: t, amount: rupees(t.amount), desc: t.desc || '', date: t.date, cat: t.cat, photos: (t.photos || []).slice() };
  if (t.type === 'expense') Object.assign(p, {
    type: 'expense', kind: t.kind, method: t.method || 'equal',
    payers: (() => {
      const mine = t.payers.filter(x => x.who === ME), mixed = new Set(mine.map(x => x.source)).size > 1, rows = [];
      let merged = false;
      for (const x of t.payers) {
        if (x.who === ME && mixed) {
          if (merged) continue; merged = true;
          const tot = mine.reduce((a, m) => a + m.amount, 0), c = mine.filter(m => m.source === 'cash').reduce((a, m) => a + m.amount, 0);
          rows.push({ who: ME, amt: rupees(tot), source: 'both', cashAmt: rupees(c) });
        } else rows.push({ who: x.who, amt: rupees(x.amount), source: x.source || S.settings.lastSource });
      }
      return rows;
    })(),
    parts: t.shares.map(s => s.who),
    vals: Object.fromEntries((t.split || []).map(s => [s.who, t.method === 'exact' ? rupees(s.value) : String(s.value)])),
  });
  if (t.source === 'both') p.cashPart = rupees(t.cashPart || 0);
  if (t.type === 'income' || t.type === 'refund') Object.assign(p, { type: 'in', inKind: t.type, source: t.source });
  else if (t.type === 'settle') Object.assign(p, t.dir === 'in' ? { type: 'in', inKind: t.kind, friend: t.friend, source: t.source } : { type: 'out', outKind: t.kind, friend: t.friend, source: t.source });
  else if (t.type === 'transfer') Object.assign(p, { type: 'transfer', from: t.from, to: t.to });
  openForm(p);
}

/* ---------- the transaction form ---------- */
function openForm(preset = {}) {
  const last = S.settings.lastSource || 'bank';
  const F = Object.assign({
    type: 'expense', amount: '', desc: '', cat: S.cats[0] || 'Other', date: today(), kind: 'personal',
    payers: [{ who: ME, amt: '', source: last }], parts: [ME], method: 'equal', vals: {},
    inKind: 'income', outKind: 'repay', friend: null, source: last, from: 'bank', to: 'cash', edit: null, photos: [],
  }, preset);
  if (!F.cat) F.cat = S.cats[0] || 'Other';
  const editing = F.edit;
  const Dx = editing ? L.compute(S.txns.filter(x => x.id !== editing.id)) : D;
  const body = h('<div></div>');
  const foot = h(`<div><button class="btn" id="fsave">${editing ? 'Save changes' : 'Save'}</button><div class="hint" id="fhint"></div></div>`);
  const head = h(`<div class="seg" id="ftype" style="flex:1;margin-right:12px">${[['expense', 'Expense'], ['in', 'Money in'], ['out', 'Pay friend'], ['transfer', 'Transfer']].map(([k, l]) => `<button data-act="type" data-v="${k}">${l}</button>`).join('')}</div>`);
  const sheet = openSheet({ title: '', body, foot, head });
  const markType = () => $$('button', head).forEach(b => b.classList.toggle('on', b.dataset.v === F.type));
  head.onclick = e => { const b = e.target.closest('[data-v]'); if (!b || editing) return; F.type = b.dataset.v; markType(); draw(); };
  if (editing) head.style.opacity = '.55';
  markType();

  function initVals() {
    const n = F.parts.length; F.vals = {};
    if (F.method === 'exact') { const sh = L.apportion(toP(F.amount), F.parts.map(() => 1)); F.parts.forEach((w, i) => F.vals[w] = sh[i] ? rupees(sh[i]) : ''); }
    if (F.method === 'percent') { const pc = L.apportion(10000, F.parts.map(() => 1)); F.parts.forEach((w, i) => F.vals[w] = String(pc[i] / 100)); }
    if (F.method === 'shares') F.parts.forEach(w => F.vals[w] = '1');
    void n;
  }
  const personChips = (sel, act, multi) => {
    const people = (multi ? [{ id: ME, name: 'You' }] : []).concat(friendsSorted());
    return `<div class="pchips">${people.map(p => `<button class="pchip ${multi ? (sel.includes(p.id) ? 'on' : '') : (sel === p.id ? 'on' : '')}" data-act="${act}" data-who="${p.id}">${esc(p.name)}</button>`).join('')}<button class="pchip new" data-act="newfriend" data-for="${act}">+ New</button></div>`;
  };
  const srcPick = (val, act) => `<div class="srcpick">${[['cash', I.cash + 'Cash'], ['bank', I.bank + 'Bank'], ['both', 'Cash + Bank']].map(([s, l]) => `<button class="srcbtn ${val === s ? 'on' : ''}" data-act="${act}" data-v="${s}">${l}</button>`).join('')}</div>
    ${val === 'both' ? `<div class="bothrow" style="margin-top:10px"><label class="bothcell"><span>${I.cash}Cash</span><input class="input num" data-f="scash" inputmode="decimal" placeholder="₹0" value="${esc(F.cashPart || '')}"></label><div class="bothcell"><span>${I.bank}Bank</span><div class="bankval num" data-bank="s">₹0</div></div></div>` : ''}`;
  const catPick = () => `<div class="field"><span class="label">Category</span><div class="catpick">${S.cats.map(c => `<button class="chip accent ${F.cat === c ? 'on' : ''}" data-act="cat" data-v="${esc(c)}">${esc(c)}</button>`).join('')}</div></div>`;

  function draw() {
    let html = `<div class="amount-in"><span>₹</span><input data-f="amount" inputmode="decimal" placeholder="0" value="${esc(F.amount)}" autocomplete="off" style="width:${Math.max(1, F.amount.length) * 0.62 + 0.3}em"></div>`;
    if (F.type === 'expense') {
      html += `<div class="seg" style="margin-top:6px"><button class="${F.kind === 'personal' ? 'on' : ''}" data-act="kind" data-v="personal">Personal expense</button><button class="${F.kind === 'split' ? 'on' : ''}" data-act="kind" data-v="split">Split with friends</button></div>
      <label class="field"><span class="label">Description</span><input class="input" data-f="desc" placeholder="${F.kind === 'split' ? 'e.g. Dinner at Truffles' : 'e.g. Groceries'}" value="${esc(F.desc)}" autocapitalize="sentences" enterkeyhint="done"></label>
      ${catPick()}
      <div class="box"><div class="box-head"><b>Paid by</b>${F.payers.length > 1 ? '' : '<span class="label">Full amount</span>'}</div>
      ${F.payers.map((p, i) => `<div class="prow" style="${F.payers.length === 1 ? 'grid-template-columns:1fr' : ''}">
        <select class="input" data-f="pwho" data-i="${i}"><option value="${ME}" ${p.who === ME ? 'selected' : ''}>You</option>${friendsSorted().map(f => `<option value="${f.id}" ${p.who === f.id ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}<option value="__new">+ New friend…</option></select>
        ${F.payers.length > 1 ? `<input class="input num" data-f="pamt" data-i="${i}" inputmode="decimal" placeholder="₹0" value="${esc(p.amt)}"><button class="rm" data-act="rmpayer" data-i="${i}" aria-label="Remove">${I.x}</button>` : ''}
        ${p.who === ME ? `<div class="mini-src" style="${F.payers.length === 1 ? 'grid-column:1' : ''}">${[['cash', 'Cash'], ['bank', 'Bank'], ['both', 'Cash + Bank']].map(([s, l]) => `<button class="${p.source === s ? 'on' : ''}" data-act="psrc" data-i="${i}" data-v="${s}">${l}</button>`).join('')}</div>
        ${p.source === 'both' ? `<div class="bothrow" style="${F.payers.length === 1 ? 'grid-column:1' : ''}"><label class="bothcell"><span>${I.cash}Cash</span><input class="input num" data-f="pcash" data-i="${i}" inputmode="decimal" placeholder="₹0" value="${esc(p.cashAmt || '')}"></label><div class="bothcell"><span>${I.bank}Bank</span><div class="bankval num" data-bank="${i}">₹0</div></div></div>` : ''}` : ''}
      </div>`).join('')}
      <button class="addrow" data-act="addpayer">${I.plus}Add another payer</button><div class="remain" id="fremain"></div></div>`;
      if (F.kind === 'split') {
        html += `<div class="box"><div class="box-head"><b>Split between</b></div>${personChips(F.parts, 'part', true)}
        <div class="seg" style="margin-top:12px">${[['equal', 'Equal'], ['exact', '₹ Exact'], ['percent', '%'], ['shares', 'Shares']].map(([k, l]) => `<button class="${F.method === k ? 'on' : ''}" data-act="method" data-v="${k}">${l}</button>`).join('')}</div>
        <div style="margin-top:8px">${F.parts.map(w => `<div class="share"><span>${esc(nameOf(w))}</span>${F.method === 'equal' ? '<span></span>' : `<input class="input num" data-f="val" data-who="${w}" inputmode="decimal" value="${esc(F.vals[w] ?? '')}" placeholder="${F.method === 'percent' ? '%' : F.method === 'shares' ? '1' : '₹0'}">`}<span class="amt num" data-share="${w}">—</span></div>`).join('')}</div>
        <div class="remain" id="fsplitinfo"></div></div>`;
      }
    } else if (F.type === 'in') {
      html += `<div class="chips" style="margin-top:4px">${[['income', 'Income'], ['repay', 'Friend paid back'], ['refund', 'Refund'], ['borrow', 'Borrowed']].map(([k, l]) => `<button class="chip ${F.inKind === k ? 'on' : ''}" data-act="inkind" data-v="${k}">${l}</button>`).join('')}</div>`;
      if (F.inKind === 'repay' || F.inKind === 'borrow') html += `<div class="field"><span class="label">${F.inKind === 'repay' ? 'Who paid you?' : 'Borrowed from'}</span>${personChips(F.friend, 'friend', false)}</div>`;
      html += `<div class="field"><span class="label">Received in</span>${srcPick(F.source, 'src')}</div>`;
      if (F.inKind === 'refund') html += catPick();
      html += `<label class="field"><span class="label">${F.inKind === 'income' ? 'Description' : 'Note (optional)'}</span><input class="input" data-f="desc" placeholder="${F.inKind === 'income' ? 'e.g. Salary' : ''}" value="${esc(F.desc)}" enterkeyhint="done"></label>`;
    } else if (F.type === 'out') {
      html += `<div class="chips" style="margin-top:4px">${[['repay', 'Pay back what I owe'], ['lend', 'Lend money']].map(([k, l]) => `<button class="chip ${F.outKind === k ? 'on' : ''}" data-act="outkind" data-v="${k}">${l}</button>`).join('')}</div>
      <div class="field"><span class="label">To</span>${personChips(F.friend, 'friend', false)}</div>
      <div class="field"><span class="label">Paid from</span>${srcPick(F.source, 'src')}</div>
      <label class="field"><span class="label">Note (optional)</span><input class="input" data-f="desc" value="${esc(F.desc)}" enterkeyhint="done"></label>`;
    } else if (F.type === 'transfer') {
      html += `<div class="seg" style="margin-top:6px"><button class="${F.from === 'bank' ? 'on' : ''}" data-act="dir" data-v="bank">Bank → Cash</button><button class="${F.from === 'cash' ? 'on' : ''}" data-act="dir" data-v="cash">Cash → Bank</button></div>
      <p class="hint">${F.from === 'bank' ? 'ATM withdrawal: moves money from your bank into cash.' : 'Cash deposit: moves cash into your bank.'} Not counted as spending.</p>
      <label class="field"><span class="label">Note (optional)</span><input class="input" data-f="desc" value="${esc(F.desc)}" enterkeyhint="done"></label>`;
    }
    html += `<div class="field"><span class="label">Photos${F.photos.length ? ` · ${F.photos.length}` : ''}</span><div class="photos">${F.photos.map(id => `<div class="ph"><img data-pid="${id}" data-act="viewphoto" data-pid2="${id}" alt="Photo"><button class="phx" data-act="rmphoto" data-pid2="${id}" aria-label="Remove photo">${I.x}</button></div>`).join('')}${F.photos.length < MAX_PHOTOS ? `<label class="ph add">${I.camera}<span>Add photo</span><input type="file" accept="image/*" multiple data-f="photo" hidden></label>` : ''}</div></div>`;
    html += `<label class="field"><span class="label">Date</span><input class="input" type="date" data-f="date" value="${esc(F.date)}" max="2100-12-31"></label>`;
    body.innerHTML = html;
    fillPhotos(body);
    refresh();
  }

  function srcErr() {
    if (F.source !== 'both') return '';
    const c = toP(F.cashPart), t = toP(F.amount);
    return c <= 0 ? 'Enter the cash part' : c >= t ? `Cash part must be less than ${fmt(t)}` : '';
  }
  function calc() {
    const total = toP(F.amount), r = { total, err: '', warn: '', txn: null };
    const base = { id: editing ? editing.id : uid(), ts: editing ? editing.ts : Date.now(), date: F.date || today(), desc: F.desc.trim(), ...(F.photos.length ? { photos: F.photos.slice() } : {}) };
    if (F.type === 'expense') {
      const rows = F.payers.length === 1 ? [{ ...F.payers[0], amount: total }] : F.payers.map(p => ({ ...p, amount: toP(p.amt) }));
      let bothErr = '';
      const payers = [];
      for (const p of rows) {
        if (p.who !== ME) { payers.push({ who: p.who, amount: p.amount }); continue; }
        if (p.source === 'both') {
          const c = toP(p.cashAmt), b = p.amount - c;
          if (p.amount > 0 && !bothErr && (c <= 0 || b <= 0)) bothErr = c <= 0 ? 'Enter how much you paid in cash' : `Cash part must be less than ${fmt(p.amount)}`;
          payers.push({ who: ME, amount: c, source: 'cash' }, { who: ME, amount: b, source: 'bank' });
        } else payers.push({ who: ME, amount: p.amount, source: p.source });
      }
      r.rows = rows;
      const paid = payers.reduce((a, p) => a + p.amount, 0); r.remaining = total - paid;
      const method = F.kind === 'personal' ? 'equal' : F.method;
      const parts = F.kind === 'personal' ? [{ who: ME, value: 1 }] : F.parts.map(w => ({ who: w, value: method === 'exact' ? toP(F.vals[w]) : Number(F.vals[w] || 0) }));
      const shares = total > 0 ? L.computeShares(total, method, parts) : null;
      r.shares = shares; r.method = method; r.parts = parts;
      if (!total) r.err = 'Enter an amount';
      else if (F.kind === 'split' && !F.parts.some(w => w !== ME)) r.err = 'Pick at least one friend to split with';
      else if (F.payers.length > 1 && rows.some(p => p.amount <= 0)) r.err = 'Each payer needs an amount';
      else if (bothErr) r.err = bothErr;
      else if (r.remaining > 0) r.err = `${fmt(r.remaining)} still to be covered by payers`;
      else if (r.remaining < 0) r.err = `Payers add up to ${fmt(-r.remaining)} more than the total`;
      else if (!shares) r.err = method === 'exact' ? 'Exact amounts must add up to the total' : method === 'percent' ? 'Percentages must add up to 100%' : 'Enter shares';
      else r.txn = { ...base, type: 'expense', kind: F.kind, amount: total, cat: F.cat, payers, method, split: parts, shares };
    } else if (F.type === 'in') {
      const needF = F.inKind === 'repay' || F.inKind === 'borrow';
      if (!total) r.err = 'Enter an amount';
      else if (needF && !F.friend) r.err = 'Choose a friend';
      else if (!F.source) r.err = 'Choose Cash or Bank';
      else if (srcErr()) r.err = srcErr();
      else if (F.inKind === 'income') r.txn = { ...base, type: 'income', amount: total, source: F.source };
      else if (F.inKind === 'refund') r.txn = { ...base, type: 'refund', amount: total, source: F.source, cat: F.cat };
      else r.txn = { ...base, type: 'settle', dir: 'in', kind: F.inKind, friend: F.friend, amount: total, source: F.source };
      if (r.txn && F.inKind === 'repay') {
        const owed = Math.max(0, Dx.friendNet.get(F.friend) || 0), n = nameOf(F.friend);
        if (total > owed) {
          r.txn.applied = owed;
          r.info = owed > 0 ? `${n} owes you ${fmt(owed)} in the app, so that's settled. The extra ${fmt(total - owed)} is recorded as an older debt and won't change ${n}'s balance.`
            : `${n} doesn't owe you anything in the app, so this is recorded as an older debt and won't change ${n}'s balance. To record a loan, choose Borrowed.`;
        }
      }
    } else if (F.type === 'out') {
      if (!total) r.err = 'Enter an amount'; else if (!F.friend) r.err = 'Choose a friend'; else if (!F.source) r.err = 'Choose Cash or Bank';
      else if (srcErr()) r.err = srcErr();
      else {
        r.txn = { ...base, type: 'settle', dir: 'out', kind: F.outKind, friend: F.friend, amount: total, source: F.source };
        if (F.outKind === 'repay') {
          const owe = Math.max(0, -(Dx.friendNet.get(F.friend) || 0)), n = nameOf(F.friend);
          if (total > owe) {
            r.txn.applied = owe;
            r.info = owe > 0 ? `You owe ${n} ${fmt(owe)} in the app, so that's settled. The extra ${fmt(total - owe)} is recorded as an older debt and won't make ${n} owe you.`
              : `You don't owe ${n} anything in the app, so this is recorded as paying an older debt and won't make ${n} owe you. To lend money instead, choose Lend money.`;
          }
        }
      }
    } else if (F.type === 'transfer') {
      if (!total) r.err = 'Enter an amount';
      else r.txn = { ...base, type: 'transfer', from: F.from, to: F.from === 'bank' ? 'cash' : 'bank', amount: total };
    }
    if (r.txn && (F.type === 'in' || F.type === 'out') && F.source === 'both') r.txn.cashPart = toP(F.cashPart);
    if (r.txn && !r.warn) {
      const d = L.txnBalance(r.txn), od = editing ? L.txnBalance(editing) : { cash: 0, bank: 0 };
      const nc = D.bal.cash + d.cash - od.cash, nb = D.bal.bank + d.bank - od.bank;
      if ((d.cash < 0 && nc < 0)) r.warn = `Cash will be ${fmt(nc)} after this`;
      else if (d.bank < 0 && nb < 0) r.warn = `Bank will be ${fmt(nb)} after this`;
    }
    return r;
  }

  function refresh() {
    const r = calc();
    (r.rows || []).forEach((p, i) => { const el = $(`[data-bank="${i}"]`, body); if (el) el.textContent = fmt(Math.max(0, p.amount - toP(p.cashAmt))); });
    const sb = $('[data-bank="s"]', body); if (sb) sb.textContent = fmt(Math.max(0, toP(F.amount) - toP(F.cashPart)));
    const rem = $('#fremain', body);
    if (rem) {
      if (F.payers.length > 1) rem.innerHTML = r.remaining === 0 && r.total ? `<span class="pos">✓ Fully covered</span><span class="num">${fmt(r.total)}</span>` : `<span class="${r.remaining < 0 ? 'neg' : 'muted'}">${r.remaining < 0 ? 'Over by' : 'Remaining'}</span><span class="num ${r.remaining < 0 ? 'neg' : ''}">${fmt(Math.abs(r.remaining))}</span>`;
      else rem.innerHTML = '';
    }
    if (F.type === 'expense' && F.kind === 'split') {
      const map = new Map((r.shares || []).map(s => [s.who, s.amount]));
      $$('[data-share]', body).forEach(el => el.textContent = map.has(el.dataset.share) && r.total ? fmt(map.get(el.dataset.share)) : '—');
      const info = $('#fsplitinfo', body);
      if (info) {
        if (F.method === 'exact') { const s = F.parts.reduce((a, w) => a + toP(F.vals[w]), 0); info.innerHTML = `<span class="muted">Assigned</span><span class="num ${s === r.total ? 'pos' : 'neg'}">${fmt(s)} of ${fmt(r.total)}</span>`; }
        else if (F.method === 'percent') { const s = F.parts.reduce((a, w) => a + Number(F.vals[w] || 0), 0); info.innerHTML = `<span class="muted">Total</span><span class="num ${Math.abs(s - 100) < .001 ? 'pos' : 'neg'}">${+s.toFixed(2)}%</span>`; }
        else info.innerHTML = '';
      }
    }
    const hint = $('#fhint', foot);
    hint.textContent = r.err || [r.info, r.warn].filter(Boolean).join('\n'); hint.classList.toggle('err', !!r.err && !!r.total);
    $('#fsave', foot).disabled = !r.txn;
    return r;
  }

  body.addEventListener('input', e => {
    const el = e.target, f = el.dataset.f; if (!f) return;
    if (f === 'amount') {
      let v = el.value.replace(/[^0-9.]/g, ''); const i = v.indexOf('.'); if (i >= 0) v = v.slice(0, i + 1) + v.slice(i + 1).replace(/\./g, '').slice(0, 2);
      if (v !== el.value) el.value = v; F.amount = v; el.style.width = (Math.max(1, v.length) * 0.62 + 0.3) + 'em';
      if (F.type === 'expense' && F.kind === 'split' && F.method === 'exact') { initVals(); $$('[data-f="val"]', body).forEach(x => x.value = F.vals[x.dataset.who] ?? ''); }
    }
    else if (f === 'desc') F.desc = el.value;
    else if (f === 'date') F.date = el.value;
    else if (f === 'pamt') F.payers[+el.dataset.i].amt = el.value;
    else if (f === 'pcash') F.payers[+el.dataset.i].cashAmt = el.value;
    else if (f === 'scash') F.cashPart = el.value;
    else if (f === 'val') F.vals[el.dataset.who] = el.value;
    refresh();
  });
  body.addEventListener('change', async e => {
    const el = e.target;
    if (el.dataset.f === 'photo') {
      const files = Array.from(el.files || []).slice(0, MAX_PHOTOS - F.photos.length); el.value = '';
      if (!files.length) return;
      toast(files.length > 1 ? `Adding ${files.length} photos…` : 'Adding photo…');
      for (const f of files) { try { F.photos.push(await savePhoto(f)); } catch (err) { toast(err.message); } }
      hideToast(); haptic(); draw(); return;
    }
    if (el.dataset.f === 'pwho') {
      const i = +el.dataset.i;
      if (el.value === '__new') { const n = await askText('New friend', 'Name'); if (n) F.payers[i].who = addFriend(n); draw(); return; }
      F.payers[i].who = el.value; draw();
    }
  });
  body.addEventListener('click', async e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act, v = b.dataset.v;
    if (a === 'kind') { F.kind = v; if (v === 'split' && F.parts.length < 2) F.parts = [ME]; initVals(); }
    else if (a === 'cat') { F.cat = v; $$('[data-act="cat"]', body).forEach(x => x.classList.toggle('on', x.dataset.v === v)); haptic(); return; }
    else if (a === 'psrc') { F.payers[+b.dataset.i].source = v; if (v === 'both') setTimeout(() => { const x = $(`[data-f="pcash"][data-i="${b.dataset.i}"]`, body); x && x.focus(); }, 0); }
    else if (a === 'addpayer') {
      if (F.payers.length === 1) F.payers[0].amt = F.amount;
      const used = new Set(F.payers.map(p => p.who)); const next = friendsSorted().find(f => !used.has(f.id));
      F.payers.push(next ? { who: next.id, amt: '' } : { who: ME, amt: '', source: F.payers[0].source === 'cash' ? 'bank' : 'cash' });
    }
    else if (a === 'rmpayer') { F.payers.splice(+b.dataset.i, 1); }
    else if (a === 'part') { const w = b.dataset.who; F.parts = F.parts.includes(w) ? F.parts.filter(x => x !== w) : F.parts.concat(w); initVals(); }
    else if (a === 'method') { F.method = v; initVals(); }
    else if (a === 'inkind') { F.inKind = v; }
    else if (a === 'outkind') { F.outKind = v; }
    else if (a === 'friend') { F.friend = b.dataset.who; }
    else if (a === 'src') { F.source = v; if (v === 'both') setTimeout(() => { const x = $('[data-f="scash"]', body); x && x.focus(); }, 0); }
    else if (a === 'dir') { F.from = v; }
    else if (a === 'viewphoto') { viewPhoto(b.dataset.pid2); return; }
    else if (a === 'rmphoto') { F.photos = F.photos.filter(x => x !== b.dataset.pid2); }
    else if (a === 'newfriend') {
      const n = await askText('New friend', 'Name'); if (!n) return; const id = addFriend(n);
      if (b.dataset.for === 'part') { if (!F.parts.includes(id)) F.parts.push(id); initVals(); } else F.friend = id;
    }
    else return;
    haptic(); draw();
  });
  foot.querySelector('#fsave').onclick = async () => {
    const r = refresh(); if (!r.txn) return;
    if (r.txn.date > today() && !await ask('Future date', 'This transaction is dated in the future. Save it anyway?', 'Save')) return;
    if (editing) { const i = S.txns.findIndex(x => x.id === editing.id); S.txns[i] = r.txn; } else S.txns.push(r.txn);
    const src = r.txn.source || (r.txn.payers || []).find(p => p.who === ME)?.source; if (src && src !== 'both') S.settings.lastSource = src;
    const d = L.txnBalance(r.txn);
    const eff = [d.cash ? `Cash ${fmt(d.cash, { plus: true })}` : '', d.bank ? `Bank ${fmt(d.bank, { plus: true })}` : ''].filter(Boolean).join(' · ');
    sheet.close(); commit(); haptic();
    toast((editing ? 'Updated' : 'Saved') + (eff ? ' · ' + eff : ''));
  };
  draw();
  if (!editing && !preset.amount) setTimeout(() => { const a = $('[data-f="amount"]', body); a && a.focus({ preventScroll: true }); }, 0);
}

/* ---------- boot ---------- */
function initChrome() {
  const icons = { home: I.home, history: I.list, friends: I.users, settings: I.gear };
  $$('.tab').forEach(t => { t.innerHTML = icons[t.dataset.view] + `<span>${TITLES[t.dataset.view]}</span>`; t.onclick = () => { setView(t.dataset.view); haptic(); }; });
  $('#fab').innerHTML = I.plus;
  $('#fab').onclick = () => { haptic(); openForm(); };
  $$('.view').forEach(v => v.addEventListener('scroll', () => { if (v.classList.contains('active')) $('#topbar').classList.toggle('scrolled', v.scrollTop > 4); }, { passive: true }));
  document.addEventListener('gesturestart', e => e.preventDefault());
  document.addEventListener('gesturechange', e => e.preventDefault());
}
async function boot() {
  initChrome();
  try {
    await DB.open();
    const saved = await DB.get('state');
    if (saved) { S = Object.assign(fresh(), saved); S.settings = Object.assign(fresh().settings, saved.settings); }
  } catch (e) { toast('Storage unavailable: data will not be saved'); }
  applyTheme();
  if (!S.settings.repayCapped) {
    const order = S.txns.slice().sort((a, b) => a.date.localeCompare(b.date) || (a.ts || 0) - (b.ts || 0));
    const done = [];
    for (const t of order) {
      if (t.type === 'settle' && t.kind === 'repay' && t.applied === undefined) {
        const net = L.compute(done).friendNet.get(t.friend) || 0;
        const cap = Math.max(0, t.dir === 'out' ? -net : net);
        if (t.amount > cap) t.applied = cap;
      }
      done.push(t);
    }
    S.settings.repayCapped = true; persist();
  }
  D = L.compute(S.txns);
  renderAll();
  if (!S.settings.setup && !S.txns.length) setTimeout(() => openingSheet(true), 350);
  cleanupPhotos();
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  window.__SLBack = () => {
    const v = document.querySelector('.viewer'); if (v) { v.click(); return true; }
    if (sheets.length) { sheets[sheets.length - 1].close(); return true; }
    if (current !== 'home') { setView('home'); return true; }
    return false;
  };
  if (ANDROID) document.documentElement.classList.add('android');
  if (!ANDROID && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  window.__SL = { get S() { return S; }, set S(v) { S = v; }, commit, L };
}
boot();
})();
