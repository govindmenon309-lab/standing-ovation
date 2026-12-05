'use strict';
const SB_URL = 'https://bebrauefbyfstsqdeahb.supabase.co';
const SB_KEY = 'sb_publishable_NZ5rBUfod7m1HwhYM0J-_w_4ylDk4Sr'; // publishable key; protected by row-level security
const sb = window.supabase.createClient(SB_URL, SB_KEY);
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function toast(msg, err) {
  let t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
  t.className = 'toast' + (err ? ' err' : ''); t.textContent = msg; t.style.display = 'block';
  clearTimeout(toast.t); toast.t = setTimeout(() => t.style.display = 'none', 2800);
}

/* ---------- fuzzy name matching (nickname & typo tolerant) ---------- */
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
function lev(a, b) {
  if (a === b) return 0; if (Math.abs(a.length - b.length) > 3) return 9;
  let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; }
  return p[b.length];
}
function subseq(q, t) { let i = 0; for (const ch of t) if (ch === q[i]) i++; return i === q.length; }
function score(query, person) {
  const q = norm(query); if (!q) return 0;
  let best = 0;
  for (const raw of [person.name, ...(person.aliases || [])]) {
    const c = norm(raw); if (!c) continue;
    let s = 0;
    if (c === q) s = 100; else if (c.startsWith(q)) s = 92; else if (c.split(' ').some(w => w.startsWith(q))) s = 84; else if (c.includes(q)) s = 70;
    else {
      const qt = q.split(' '), ct = c.split(' '); let tot = 0;
      for (const w of qt) {
        let b = 0;
        for (const x of ct) {
          if (x.startsWith(w)) b = Math.max(b, 1);
          else { const d = lev(w, x.slice(0, Math.max(w.length, 1))); const dd = Math.min(d, lev(w, x));
            if (w.length >= 3 && dd <= 1) b = Math.max(b, .75); else if (w.length >= 5 && dd <= 2) b = Math.max(b, .55); else if (w.length >= 3 && subseq(w, x)) b = Math.max(b, .3); }
        }
        tot += b;
      }
      s = (tot / qt.length) * 60; if (tot / qt.length < .5) s = s * .5;
    }
    best = Math.max(best, s);
  }
  return best;
}
function search(query, people, limit = 6) {
  return people.map(p => ({ p, s: score(query, p) })).filter(x => x.s >= 25).sort((a, b) => b.s - a.s || a.p.name.localeCompare(b.p.name)).slice(0, limit).map(x => x.p);
}

/* ---------- searchable name picker ---------- */
function makeCombo(el, opt) {
  // opt: { people, multi, placeholder, exclude:()=>[ids], onChange }
  let sel = opt.multi ? [] : null, open = false, hits = [], hi = 0;
  el.classList.add('combo');
  el.innerHTML = `<div class="field"></div><ul hidden></ul>`;
  const field = $('.field', el), ul = $('ul', el);
  const nameOf = id => (opt.people.find(p => p.id === id) || {}).name || '?';
  function draw() {
    const ids = opt.multi ? sel : (sel ? [sel] : []);
    field.innerHTML = ids.map(id => `<span class="chip">${esc(nameOf(id))}<button type="button" data-rm="${id}" aria-label="Remove">×</button></span>`).join('') +
      ((opt.multi || !sel) ? `<input type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${esc(ids.length ? (opt.multi ? 'Add another…' : '') : opt.placeholder || 'Type a name or nickname…')}">` : '');
    bind();
  }
  function list(q) {
    const ex = new Set([...(opt.exclude ? opt.exclude() : []), ...(opt.multi ? sel : [])]);
    const pool = opt.people.filter(p => !ex.has(p.id));
    hits = q.trim() ? search(q, pool) : pool.slice(0, 6);
    hi = 0;
    ul.innerHTML = hits.length ? hits.map((p, i) => `<li data-i="${i}" class="${i === 0 ? 'on' : ''}">${esc(p.name)}${p.aliases && p.aliases.length ? `<small>${esc(p.aliases.join(', '))}</small>` : ''}</li>`).join('') : `<li class="none">No match — try another spelling</li>`;
    ul.hidden = false; open = true;
  }
  function pick(p) {
    if (opt.multi) sel = [...sel, p.id]; else sel = p.id;
    ul.hidden = true; open = false; draw(); opt.onChange && opt.onChange(api.get());
    if (opt.multi) { const i = $('input', el); i && i.focus(); }
  }
  function bind() {
    const inp = $('input', el);
    $$('[data-rm]', field).forEach(b => b.onclick = () => { const id = Number(b.dataset.rm); if (opt.multi) sel = sel.filter(x => x !== id); else sel = null; draw(); opt.onChange && opt.onChange(api.get()); });
    if (!inp) return;
    inp.oninput = () => list(inp.value);
    inp.onfocus = () => list(inp.value);
    inp.onkeydown = e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); hi = Math.min(hits.length - 1, hi + 1); mark(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); hi = Math.max(0, hi - 1); mark(); }
      else if (e.key === 'Enter') { e.preventDefault(); if (hits[hi]) pick(hits[hi]); }
      else if (e.key === 'Escape') { ul.hidden = true; }
      else if (e.key === 'Backspace' && !inp.value && opt.multi && sel.length) { sel = sel.slice(0, -1); draw(); const i = $('input', el); i && i.focus(); opt.onChange && opt.onChange(api.get()); }
    };
    inp.onblur = () => setTimeout(() => { ul.hidden = true; open = false; }, 150);
  }
  function mark() { [...ul.children].forEach((li, i) => li.classList.toggle('on', i === hi)); const c = ul.children[hi]; c && c.scrollIntoView && c.scrollIntoView({ block: 'nearest' }); }
  ul.onmousedown = e => { e.preventDefault(); const li = e.target.closest('li[data-i]'); if (li) pick(hits[Number(li.dataset.i)]); };
  ul.ontouchstart = e => { const li = e.target.closest('li[data-i]'); if (li) { e.preventDefault(); pick(hits[Number(li.dataset.i)]); } };
  const api = {
    get: () => opt.multi ? [...sel] : sel,
    set: v => { sel = opt.multi ? (v || []) : (v ?? null); draw(); },
    clear: () => api.set(opt.multi ? [] : null),
  };
  draw();
  return api;
}
function $$(s, r = document) { return [...r.querySelectorAll(s)]; }

/* ---------- misc ---------- */
function chrome(inner, wide, right = '') {
  return `<div class="wrap ${wide ? 'wide' : ''}"><div class="bar"><div class="logo"><i></i>Awards 2.0</div><div>${right}</div></div>${inner}</div>`;
}
