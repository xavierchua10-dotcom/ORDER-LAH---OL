const CFG = window.OL_CONFIG || {};
const $ = document.getElementById('app');
const timeNow = () => new Date().toISOString();
const esc = t => String(t).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rm = sen => 'RM ' + (sen / 100).toFixed(2);
const uid = () => crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16));
const where = p => p[0] === 'T' ? 'Takeaway ' + p.slice(1) : 'Table ' + p;
const today = () => { const d = new Date(); d.setHours(0,0,0,0); return d.toISOString(); };
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} }
};

/* ---------- data: Supabase when configured, else this device only ---------- */
const online = !!(CFG.url && CFG.key);
let sb = null, menu = [], items = [], loaded = false, error = '', settings = {};
const tableCount = () => settings.tables || CFG.tables || 6;
const ownerPin = () => String(settings.pin || CFG.pin || '1234');

const demo = {
  data: null,
  read() {
    try { this.data = JSON.parse(store.get('ol-demo')) || this.data; } catch {}
    if (!this.data) this.data = { items: [], menu: [['Kopi O',220,1],['Teh Tarik',280,1],['Milo Ais',350,1],['Kaya Toast',350,0],['Nasi Lemak',650,0],['Curry Mee',800,0]]
      .map(([name, price, drink]) => ({ id: uid(), name, price, drink: !!drink, out: false })) };
    return this.data;
  },
  save() { store.set('ol-demo', JSON.stringify(this.data)); }
};

async function load() {
  if (!online) { const d = demo.read(); menu = d.menu; items = d.items; settings = d.settings || {}; loaded = true; return refresh(); }
  if (!sb) { error = 'Cannot load. Check internet and reload.'; return refresh(); }
  const [m, i, s] = await Promise.all([
    sb.from('menu').select('*').order('created_at'),
    sb.from('items').select('*').or('paid_at.is.null,stage.neq.served,paid_at.gte.' + today()).order('created_at'),
    sb.from('settings').select('*').eq('id', 1)
  ]);
  if (!s.error) settings = s.data[0] || {}; // an older database has no settings table
  if (m.error || i.error) error = 'No connection to database. Retrying…';
  else { menu = m.data; items = i.data; loaded = true; error = ''; }
  refresh();
}

// op: 'insert' (rows) | 'update' (ids, patch) | 'delete' (ids)
// big green tick after an important tap
let tickBox, tickTimer;
function tick(title, sub) {
  if (tickBox) tickBox.remove();
  clearTimeout(tickTimer);
  const box = tickBox = document.createElement('div');
  box.className = 'tick';
  box.setAttribute('role', 'status');
  box.innerHTML = `<svg width="128" height="128" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48" fill="#1f9d55"/><path d="M28 52l15 15 30-32" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></svg><b>${esc(title)}</b><span>${esc(sub || '')}</span>`;
  box.onclick = () => box.remove();
  document.body.appendChild(box);
  tickTimer = setTimeout(() => box.remove(), 1400);
}

async function write(table, op, a, patch) {
  if (!online) {
    const d = demo.read();
    if (op === 'insert') d[table].push(...a.map(r => ({ id: uid(), created_at: new Date().toISOString(), ...r })));
    if (op === 'update') d[table] = d[table].map(r => a.includes(r.id) ? { ...r, ...patch } : r);
    if (op === 'delete') d[table] = d[table].filter(r => !a.includes(r.id));
    demo.save(); await load(); return true;
  }
  if (!sb) return false;
  const q = sb.from(table);
  let res;
  try { res = await (op === 'insert' ? q.insert(a) : op === 'update' ? q.update(patch).in('id', a) : q.delete().in('id', a)); }
  catch (e) { res = { error: e }; }
  if (res.error) { alert('Not saved. Check internet and try again.'); return false; }
  await load(); return true;
}

// owner settings, shared by all phones
async function saveSettings(patch) {
  if (!online) { const d = demo.read(); d.settings = { ...d.settings, ...patch }; demo.save(); await load(); return true; }
  if (!sb) return false;
  let res;
  try { res = await sb.from('settings').upsert({ id: 1, ...patch }); }
  catch (e) { res = { error: e }; }
  if (res.error) { alert('Not saved. Check internet, and run the new setup.sql.'); return false; }
  await load(); return true;
}

/* ---------- sound ---------- */
let audio = null, known = null, needsSound = false;
function unlock() {
  try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch {}
  if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => {});
}
function ding() {
  if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
  if (!audio || needsSound) return;
  [0, .25].forEach((t, n) => {
    const o = audio.createOscillator(), g = audio.createGain(), at = audio.currentTime + t;
    o.frequency.value = n ? 1175 : 880; o.connect(g); g.connect(audio.destination);
    g.gain.setValueAtTime(.6, at); g.gain.exponentialRampToValueAtTime(.001, at + .5);
    o.start(at); o.stop(at + .5);
  });
}

/* ---------- what each page shares ---------- */
const live = () => items.filter(i => !i.paid_at && !i.cancelled);
const readyItems = () => items.filter(i => i.stage === 'ready' && !i.cancelled);
const cooking = () => items.filter(i => i.stage === 'new' && (!i.cancelled || !i.seen));
const placesOf = list => [...new Set(list.map(i => i.place))];
const total = list => list.reduce((t, i) => t + i.price, 0);

/* ---------- drawing ---------- */
let page = null, acts = [], busy = false;
const dot = n => n ? `<i class="dot">${n}</i>` : '';
const ART = {
  waiter: '<svg class="art" aria-hidden="true" viewBox="0 0 100 100"><rect width="100" height="100" rx="26" fill="#1f6fd1"/><g fill="#fff"><path d="M24 56a26 26 0 0 1 52 0z"/><circle cx="50" cy="28" r="5"/><rect x="17" y="60" width="66" height="8" rx="4"/></g><path d="M34 80h32" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  kitchen: '<svg class="art" aria-hidden="true" viewBox="0 0 100 100"><rect width="100" height="100" rx="26" fill="#e8760c"/><g fill="#fff"><circle cx="32" cy="42" r="15"/><circle cx="50" cy="34" r="18"/><circle cx="68" cy="42" r="15"/><path d="M31 44h38v26H31z"/><rect x="31" y="74" width="38" height="9" rx="3"/></g></svg>',
  cashier: '<svg class="art" aria-hidden="true" viewBox="0 0 100 100"><rect width="100" height="100" rx="26" fill="#1f9d55"/><g fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"><rect x="17" y="29" width="66" height="42" rx="7"/><circle cx="50" cy="50" r="10"/></g></svg>',
  owner: '<svg class="art" aria-hidden="true" viewBox="0 0 100 100"><rect width="100" height="100" rx="26" fill="#7a52cc"/><g fill="#fff"><path d="M24 22h52l8 20a10 10 0 0 1-17 5 11 11 0 0 1-17 0 11 11 0 0 1-17 0 10 10 0 0 1-17-5z"/><path d="M23 57h54v23H58V65H42v15H23z"/></g></svg>',
};
const ICON = { 'Kopi O': '☕', 'Teh Tarik': '🍵', 'Milo Ais': '🥤', 'Kaya Toast': '🍞', 'Nasi Lemak': '🍛', 'Curry Mee': '🍜' };
const foodIcon = m => ICON[m.name] || (m.drink ? '🥤' : '🍴');
const BELL = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"></path></svg>';
const on = fn => fn ? ` data-on="${acts.push(fn) - 1}"` : '';

function render() {
  const v = page.view();
  const scroll = $.querySelector('.body');
  const keep = scroll && scroll.dataset.s === v.title ? scroll.scrollTop : 0;
  acts = [];
  const tiles = v.tiles || [], cards = v.cards || [];
  $.innerHTML =
    (error ? `<div class="bar">${esc(error)}</div>` : '')
    + `<header>${v.back ? `<button class="back" aria-label="Back"${on(v.back)}>←</button>` : ''}<div class="titles"><h1>${esc(v.title)}</h1><div class="hint">${esc(v.hint || '')}</div></div>`
    + (online ? '' : '<span class="demo" title="Demo mode: this device only">Demo</span>')
    + (page.watch ? `<button class="sound ${needsSound ? 'off' : ''}" aria-label="${needsSound ? 'Turn sound on' : 'Sound on'}">${BELL}</button>` : '')
    + '</header>'
    + `<div class="body" data-s="${esc(v.title)}">`
    + (tiles.length ? `<div class="tiles" style="grid-template-columns:repeat(${v.cols || 1},minmax(0,1fr))">` + tiles.map(t =>
        `<button class="tile ${t.cls || ''}"${on(t.go)}${t.off ? ' disabled' : ''}>${t.art ? ART[t.art] : t.icon ? `<i class="emoji">${t.icon}</i>` : ''}<div><b>${esc(t.label)}</b><span>${esc(t.sub || '')}</span></div>${dot(t.dot)}</button>`).join('') + '</div>' : '')
    + cards.map(c => `<div class="card ${c.cls || ''}"><div class="head"><b>${esc(c.title)}</b><span>${esc(c.right || '')}</span></div>`
        + (c.lines || []).map(l => `<div class="line ${l.cls || ''}">${esc(l.text)}${l.note ? `<em>${esc(l.note)}</em>` : ''}</div>`).join('')
        + (c.buttons ? '<div class="btns">' + c.buttons.map(b => `<button class="btn ${b.cls || ''}"${on(b.go)}>${esc(b.label)}</button>`).join('') + '</div>' : '')
        + '</div>').join('')
    + (v.empty && loaded && !tiles.length && !cards.length ? `<div class="empty">${esc(v.empty)}</div>` : '')
    + (v.html || '') + '</div>'
    + (v.action ? `<div class="action"><button${on(v.action.go)}>${esc(v.action.label)}</button></div>` : '')
    + (v.tabs ? '<nav>' + v.tabs.map(t => `<button class="${t.on ? 'on' : ''}"${on(t.go)}>${esc(t.label)}${dot(t.dot)}</button>`).join('') + '</nav>' : '')
    + (v.pop || '');
  if (page.wire) page.wire(on);
  const next = $.querySelector('.body');
  if (next) next.scrollTop = keep;
}

// ding on new work, and never redraw while someone is typing
function refresh() {
  if (page.watch && loaded) {
    const now = page.watch();
    if (known && now.some(id => !known.includes(id))) ding();
    known = now;
  }
  if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
  render();
}

function start(p) {
  page = p;
  needsSound = !!p.watch;
  $.addEventListener('click', async e => {
    unlock();
    if (e.target.closest('.sound')) { needsSound = !needsSound; ding(); return render(); }
    const b = e.target.closest('[data-on]');
    if (!b || busy) return;
    busy = true; // stops double taps sending twice
    try { await acts[+b.dataset.on](); }
    finally { busy = false; render(); }
  });
  if (online && window.supabase) {
    sb = window.supabase.createClient(CFG.url, CFG.key);
    sb.channel('ol').on('postgres_changes', { event: '*', schema: 'public' }, load).subscribe();
  }
  render();
  load();
  if (online) setInterval(load, 8000); // backup if live updates drop
  else window.addEventListener('storage', load);
  setInterval(refresh, 15000); // keeps waiting times current
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (!needsSound) unlock(); load(); } });
}

// tabs for one role
const tabsFor = (list, current, pick) => list.map(([id, label, n]) => ({ label, dot: n, on: id === current, go: () => pick(id) }));
const home = () => { location.href = 'index.html?home'; };
