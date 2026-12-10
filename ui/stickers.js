/* Sticker album. Now and then a rare gold doodle (star, guitar, cat) grows in
   the margins instead of an ordinary one (see ui/doodles.js). Tap it and it
   flies into the album. Collect all three and the album opens the secret page
   with wallpapers. Progress lives in localStorage, so it carries across pages. */
(() => {
  'use strict';
  if (window.NeurodoraStickers) return;
  const KEY = 'nd-sticker-album';
  const IDS = ['star', 'guitar', 'cat'];
  const ART = {
    star: '<path class="nd-bold" d="M32 5l7.6 16.2 17.7 2.1-13 12.2 3.4 17.5L32 44.4 16.3 53.2l3.4-17.5L6.7 23.5l17.7-2.1Z"/><path class="nd-faint" d="M26 19l-3.5 7.5M54 4l1.5 5M58.5 7.5l-5 1.5M8 52l-2 4"/>',
    guitar: '<g transform="translate(32 33) rotate(36) scale(.93) translate(-32 -31)"><path class="nd-bold" d="M32 21C24 21 21 27 23 32 24 35 20 36 19 40 16 50 23 59 32 59 41 59 48 50 45 40 44 36 40 35 41 32 43 27 40 21 32 21Z"/><path d="M36 38a4 4 0 1 1-8 0 4 4 0 1 1 8 0M27.5 49h9M29 22.5V6M35 22.5V6M29 6 27.5.5H36.5L35 6"/><path class="nd-faint" d="M31 7V49M33 7V49M26.5 2h-2.5M37.5 2h2.5"/></g>',
    cat: '<path class="nd-bold" d="M18 27 16.5 9 27 17.5C30 16.6 34 16.6 37 17.5L47.5 9 46 27C47 35 40 40 32 40 24 40 17 35 18 27Z"/><path d="M22 37C16 44 16 55 21 60H43C48 55 48 44 42 37M43.5 58C53 59 59 51 55 45 53 42 56 38.5 59 40.5M23.5 27.5c1.2-2.2 3.3-2.2 4.5 0M36 27.5c1.2-2.2 3.3-2.2 4.5 0M30.5 31.5 32 33 33.5 31.5M32 33c0 2-3 2.4-3.6 1M32 33c0 2 3 2.4 3.6 1"/><path class="nd-faint" d="M24 31.5 14.5 30M24 34 15 36.5M40 31.5 49.5 30M40 34 49 36.5M28 60v-5M36 60v-5"/>'
  };
  const en = /^en/i.test(document.documentElement.lang || '');
  const T = en
    ? { album: 'Sticker album', open: n => `Sticker album, ${n} of ${IDS.length}`, close: 'Close', secret: 'Open the secret', empty: 'Not found yet', names: { star: 'Gold star', guitar: 'Guitar', cat: 'Cat' } }
    : { album: 'Альбом наклеек', open: n => `Альбом наклеек, ${n} из ${IDS.length}`, close: 'Закрыть', secret: 'Открыть секрет', empty: 'Ещё не найдена', names: { star: 'Золотая звезда', guitar: 'Гитара', cat: 'Кот' } };
  const SECRET = en ? '/en/album/' : '/album/';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  const read = () => {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || '[]');
      return new Set(Array.isArray(v) ? v.filter(id => IDS.includes(id)) : []);
    } catch { return new Set(); }
  };
  let got = read();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(IDS.filter(id => got.has(id)))); } catch { /* private mode */ } };
  const complete = () => IDS.every(id => got.has(id));

  // Gold gel pen: one gradient shared by every rare drawing on the page.
  const defs = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  defs.setAttribute('aria-hidden', 'true'); defs.setAttribute('focusable', 'false');
  defs.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  defs.innerHTML = '<defs><linearGradient id="nd-gold" gradientUnits="userSpaceOnUse" x1="4" y1="4" x2="60" y2="60">'
    + '<stop offset="0" stop-color="#8f5e00"/><stop offset=".28" stop-color="#d29a12"/><stop offset=".45" stop-color="#f6cf55"/>'
    + '<stop offset=".58" stop-color="#c58a0a"/><stop offset=".82" stop-color="#e3ad24"/><stop offset="1" stop-color="#8a5a00"/></linearGradient></defs>';
  document.body.appendChild(defs);

  const art = id => `<svg viewBox="0 0 64 64" focusable="false" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">${ART[id]}</svg>`;

  /* ---------- the album button: shows up after the first sticker ---------- */
  const albumPage = document.querySelector('[data-album-page]');
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'nd-album-btn';
  btn.innerHTML = '<svg viewBox="0 0 64 64" focusable="false" aria-hidden="true"><path class="nd-bold" d="M15 8H49C52 8 54 10 54 13V53C54 56 52 58 49 58H15Z"/><path d="M15 8V58M21 8V58M10 15h9M10 25h9M10 35h9M10 45h9"/><path class="nd-gold-mark" d="m37.5 22 3.1 6.6 7.2.9-5.3 5 1.4 7.1-6.4-3.6-6.4 3.5 1.4-7.1-5.3-5 7.2-.9Z"/></svg><span class="nd-album-n" aria-hidden="true"></span>';
  btn.hidden = true;
  btn.addEventListener('click', () => openAlbum());
  document.body.appendChild(btn);

  /* ---------- the album itself ---------- */
  const dlg = document.createElement('dialog');
  dlg.className = 'nd-album';
  dlg.setAttribute('aria-labelledby', 'nd-album-title');
  dlg.innerHTML = `<div class="nd-album-sheet"><button type="button" class="nd-album-close" aria-label="${T.close}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6 18 18M18 6 6 18"/></svg></button>`
    + `<h2 id="nd-album-title" tabindex="-1">${T.album}</h2><p class="nd-album-count"></p><ul class="nd-album-slots"></ul>`
    + `<a class="nd-album-secret" href="${SECRET}" hidden>${T.secret}</a></div>`;
  dlg.querySelector('.nd-album-close').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  document.body.appendChild(dlg);

  function slots(list) {
    list.replaceChildren(...IDS.map(id => {
      const li = document.createElement('li');
      const has = got.has(id);
      li.className = `nd-slot${has ? ' is-got' : ''}`;
      li.dataset.sticker = id;
      li.setAttribute('aria-label', has ? T.names[id] : T.empty);
      li.innerHTML = has ? `<span class="nd-sticker">${art(id)}</span>` : '<span class="nd-slot-empty" aria-hidden="true">?</span>';
      return li;
    }));
  }
  function update() {
    const n = IDS.filter(id => got.has(id)).length;
    btn.hidden = !n || !!albumPage; // the album page shows the album itself
    btn.setAttribute('aria-label', T.open(n));
    btn.querySelector('.nd-album-n').textContent = `${n}/${IDS.length}`;
    btn.classList.toggle('is-complete', complete());
    dlg.querySelector('.nd-album-count').textContent = `${n} / ${IDS.length}`;
    dlg.querySelector('.nd-album-secret').hidden = !complete() || !!albumPage;
    dlg.classList.toggle('is-complete', complete());
    if (dlg.open) slots(dlg.querySelector('.nd-album-slots'));
    if (albumPage) {
      document.body.classList.toggle('album-complete', complete());
      albumPage.querySelectorAll('[data-album-slots]').forEach(slots);
      albumPage.querySelectorAll('[data-album-count]').forEach(el => { el.textContent = `${n} / ${IDS.length}`; });
      albumPage.querySelectorAll('[data-album-secret]').forEach(el => { el.hidden = !complete(); });
      albumPage.querySelectorAll('[data-album-locked]').forEach(el => { el.hidden = complete(); });
    }
  }
  function openAlbum() {
    slots(dlg.querySelector('.nd-album-slots'));
    if (!dlg.open) { if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', ''); }
    dlg.querySelector('h2').focus({ preventScroll: true }); // start on the title, not on the close button
  }

  /* ---------- a tapped gold doodle flies into the album ---------- */
  function collect(id, el) {
    if (!IDS.includes(id)) return;
    const fresh = !got.has(id);
    got.add(id); save();
    const wasHidden = btn.hidden;
    if (!albumPage) btn.hidden = false;
    const done = () => {
      update();
      btn.classList.remove('is-bump'); void btn.offsetWidth; btn.classList.add('is-bump');
      if (fresh && complete() && !albumPage) setTimeout(openAlbum, reduce.matches ? 0 : 380);
    };
    if (!el || reduce.matches || typeof el.animate !== 'function') { done(); return; }
    const a = el.getBoundingClientRect();
    if (wasHidden) btn.classList.add('is-arriving');
    const b = (albumPage?.querySelector(`[data-album-slots] [data-sticker="${id}"]`) || btn).getBoundingClientRect();
    const ghost = document.createElement('span');
    ghost.className = 'nd-sticker-fly';
    ghost.style.cssText = `left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px`;
    ghost.appendChild(el.querySelector('svg').cloneNode(true));
    document.body.appendChild(ghost);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    ghost.animate([
      { transform: 'translate(0,0) rotate(0deg) scale(1)' },
      { transform: `translate(${dx * .35}px,${dy * .35 - 70}px) rotate(-14deg) scale(1.25)`, offset: .38 },
      { transform: `translate(${dx}px,${dy}px) rotate(10deg) scale(.22)`, opacity: .7 }
    ], { duration: 900, easing: 'cubic-bezier(.45,0,.25,1)' }).finished.then(() => {
      ghost.remove(); btn.classList.remove('is-arriving'); done();
    }, () => { ghost.remove(); done(); });
  }
  const pick = () => {
    const missing = IDS.filter(id => !got.has(id));
    const pool = missing.length && Math.random() < .8 ? missing : IDS;
    return pool[Math.floor(Math.random() * pool.length)];
  };

  addEventListener('storage', e => { if (e.key === KEY) { got = read(); update(); } });
  window.NeurodoraStickers = {
    ids: IDS, art: id => ART[id], chance: .13, pick, collect, open: openAlbum,
    has: id => got.has(id), count: () => got.size, complete
  };
  update();
})();
