// Every doodle on the page is redrawn as real pen ink: a stroke that starts
// thin, presses down, wobbles with the hand and lifts off at the end. When a
// doodle scrolls into view the pen draws it stroke by stroke; after that the
// ink stays put, like on paper. Tap a doodle and it disappears.
(() => {
  'use strict';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const NS = 'http://www.w3.org/2000/svg';
  const DECOR = [
    '.nd-doodle svg', '.hero .doodle svg', '.copy-doodle svg', '.dossier i svg', '.telegram-flight', '.function-mark',
    '.follow-star svg', '.follow-section h2 svg', '.baseline-game-spark', '.reading-doodle svg', '.baseline-song-header .ui-icon-music',
    '.nd-album-btn svg', '.nd-sticker svg', '.fu-ink svg', '.ab-ink svg'
  ].join(',');
  // Doodles that sit on their own on the page can be tapped away.
  const LOOSE = '.nd-doodle, .hero .doodle, .copy-doodle, .follow-star, .reading-doodle';

  /* ---------- ink geometry ---------- */
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909), (s >>>= 0) / 4294967296)); }
  // Samples a stroked shape into separate pen strokes (a new "M" lifts the pen).
  function sample(shape, step) {
    let len = 0;
    try { len = shape.getTotalLength(); } catch { return []; }
    if (!len) return [];
    const strokes = []; let cur = [], prev = null;
    const n = Math.max(2, Math.ceil(len / step));
    for (let i = 0; i <= n; i++) {
      const p = shape.getPointAtLength(len * i / n), q = [p.x, p.y];
      if (prev && Math.hypot(q[0] - prev[0], q[1] - prev[1]) > step * 2.5) { if (cur.length > 1) strokes.push(cur); cur = []; }
      cur.push(q); prev = q;
    }
    if (cur.length > 1) strokes.push(cur);
    return strokes;
  }
  // Turns a centre line into an ink stroke: hand wobble, pressure, overshoot.
  function inkStroke(pts, width, unit, rand, light) {
    const n = pts.length;
    const closed = Math.hypot(pts[0][0] - pts[n - 1][0], pts[0][1] - pts[n - 1][1]) < unit * 1.5;
    // A quick hand runs a little past where a closed shape began.
    if (closed && n > 6) {
      const k = Math.min(n - 1, Math.max(3, Math.round(n * .05)));
      for (let i = 1; i <= k; i++) pts.push([pts[i][0] + (rand() - .5) * unit * .25, pts[i][1] + unit * .35 * i / k]);
    }
    const m = pts.length, s = [0];
    for (let i = 1; i < m; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const L = s[m - 1] || 1;
    const f1 = 2 * Math.PI / (unit * (14 + rand() * 10)), f2 = 2 * Math.PI / (unit * (4 + rand() * 3)), f3 = 2 * Math.PI / (unit * (9 + rand() * 8));
    const p1 = rand() * 6.3, p2 = rand() * 6.3, p3 = rand() * 6.3, amp = unit * .32;
    const out = [], w = [];
    for (let i = 0; i < m; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(m - 1, i + 1)];
      let tx = b[0] - a[0], ty = b[1] - a[1]; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
      const wob = amp * (.65 * Math.sin(s[i] * f1 + p1) + .35 * Math.sin(s[i] * f2 + p2));
      out.push([pts[i][0] - ty * wob, pts[i][1] + tx * wob, -ty, tx]);
      // The pen slows (and leaves more ink) in corners.
      let turn = 0;
      if (i > 1 && i < m - 2) {
        const c = pts[i - 2], d = pts[i + 2];
        const a1 = Math.atan2(pts[i][1] - c[1], pts[i][0] - c[0]), a2 = Math.atan2(d[1] - pts[i][1], d[0] - pts[i][0]);
        turn = Math.abs(Math.atan2(Math.sin(a2 - a1), Math.cos(a2 - a1)));
      }
      const press = (.42 + .58 * smooth(0, width * 2.6, s[i])) * (.22 + .78 * smooth(0, width * 4.5, L - s[i]));
      const grain = .84 + .2 * Math.sin(s[i] * f3 + p3) + .05 * (rand() - .5);
      w.push(Math.max(width * .12, width * (light ? .8 : 1) * press * grain * (1 + Math.min(.28, turn * .35))));
    }
    // Recompute normals on the wobbled line so the ribbon stays even.
    for (let i = 0; i < m; i++) {
      const a = out[Math.max(0, i - 1)], b = out[Math.min(m - 1, i + 1)];
      let tx = b[0] - a[0], ty = b[1] - a[1]; const tl = Math.hypot(tx, ty) || 1;
      out[i][2] = -ty / tl; out[i][3] = tx / tl;
    }
    return { p: out, w, s, L };
  }
  const f = v => v.toFixed(2);
  // Outline of the stroke drawn up to `upto` (0..1 of its length), round ends.
  function outline(st, upto = 1) {
    const { p, w, s, L } = st, end = L * upto;
    let k = 1; while (k < p.length && s[k] <= end) k++;
    if (k < 2) return '';
    const left = [], right = [];
    for (let i = 0; i < k; i++) {
      const [x, y, nx, ny] = p[i], h = w[i] / 2;
      left.push(`${f(x + nx * h)} ${f(y + ny * h)}`); right.push(`${f(x - nx * h)} ${f(y - ny * h)}`);
    }
    const h0 = w[0] / 2, h1 = w[k - 1] / 2;
    return `M${left.join('L')}A${f(h1)} ${f(h1)} 0 0 1 ${right[k - 1]}L${right.reverse().join('L')}A${f(h0)} ${f(h0)} 0 0 1 ${left[0]}Z`;
  }

  /* ---------- turning a doodle into ink ---------- */
  const inks = new WeakMap();
  let count = 0;
  function prep(svg) {
    if (svg.dataset.sketch) return;
    svg.dataset.sketch = '1';
    svg.classList.add('sk');
    const rand = rng(0x9e3779b9 ^ (count++ * 7919));
    const vb = svg.viewBox?.baseVal;
    const size = vb && vb.width ? Math.max(vb.width, vb.height) : 24;
    const unit = size / 64, step = size / 150;
    const loose = !!svg.closest(LOOSE);
    // A real pen line is about 2 px wide whatever size the doodle is drawn at.
    const px = (svg.getBoundingClientRect().width || 0) / (vb && vb.width ? vb.width : 24);
    // Rare gold doodles use a thicker gel pen; album stickers thicker still.
    const gel = svg.closest('.nd-sticker') ? 1.7 : svg.closest('.is-rare') ? 1.3 : 1;
    const maxW = px ? 2.5 * gel / px : Infinity, minW = px ? 1.15 * gel / px : 0;
    const strokes = [];
    for (const shape of svg.querySelectorAll('path,circle,ellipse,polygon,polyline,line,rect')) {
      const cs = getComputedStyle(shape);
      if (cs.stroke === 'none' || cs.display === 'none' || cs.strokeDasharray !== 'none') continue;
      if (cs.fill !== 'none' && !/^rgba\(.*, 0\)$|transparent/.test(cs.fill)) continue; // filled marks stay as they are
      const light = shape.classList.contains('nd-faint');
      const width = Math.max(minW, Math.min(maxW * (light ? .8 : 1), (parseFloat(cs.strokeWidth) || 2) * 1.04));
      const pieces = sample(shape, step);
      if (!pieces.length) continue;
      if (loose) {
        // A fat invisible line under the ink makes the doodle easy to tap.
        const hit = shape.cloneNode(false);
        hit.removeAttribute('id'); hit.removeAttribute('class');
        hit.setAttribute('class', 'sk-hit'); hit.style.strokeWidth = `${Math.max(width * 4, size / 7)}px`;
        shape.before(hit);
      }
      for (const pts of pieces) {
        const st = inkStroke(pts, width, unit, rand, light);
        const el = document.createElementNS(NS, 'path');
        el.setAttribute('class', `ink${light ? ' ink-faint' : ''}`);
        shape.after(el);
        strokes.push({ st, el, bold: shape.classList.contains('nd-bold') || (!light && pieces.length === 1 && st.L > size * 1.2) });
      }
      shape.classList.add('sk-src');
    }
    // Bold shapes get a quick second pass of the pen, slightly off the first.
    for (const k of strokes.filter(x => x.bold).slice(0, 2)) {
      const again = k.st.p.map(([x, y]) => [x + unit * (.5 + rand() * .5), y + unit * (rand() - .3) * .8]);
      const st = inkStroke(again.slice(0, Math.round(again.length * (.55 + rand() * .4))), parseFloat(k.st.w[0]) ? k.st.w.reduce((a, b) => Math.max(a, b)) * .55 : 1, unit, rand, true);
      const el = document.createElementNS(NS, 'path');
      el.setAttribute('class', 'ink ink-again');
      k.el.after(el);
      strokes.push({ st, el, again: true });
    }
    inks.set(svg, strokes);
    if (reduce.matches || !('IntersectionObserver' in window)) finish(svg);
    else { strokes.forEach(k => k.el.setAttribute('d', '')); io.observe(svg); }
  }
  function finish(svg) {
    for (const k of inks.get(svg) || []) k.el.setAttribute('d', outline(k.st));
    svg.classList.add('sk-drawn');
  }
  // The pen moves faster on long straight runs and slows at the ends.
  const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  function draw(svg) {
    const strokes = inks.get(svg) || [];
    if (!strokes.length) return finish(svg);
    const px = svg.getBoundingClientRect().width / (svg.viewBox?.baseVal?.width || 24);
    const grown = !!svg.closest('.is-grown');
    let t0 = 0, plan = [];
    for (const k of strokes) {
      const dur = Math.min(1100, 120 + k.st.L * px * (grown ? 5.5 : 3.6));
      plan.push({ k, start: t0, dur }); t0 += dur + (k.again ? 40 : 90 + Math.random() * 90);
    }
    const begin = performance.now();
    function frame(now) {
      if (!svg.isConnected) return;
      const t = now - begin;
      for (const { k, start, dur } of plan) {
        if (k.done || t < start) continue;
        const u = Math.min(1, (t - start) / dur);
        k.el.setAttribute('d', outline(k.st, ease(u)));
        if (u === 1) k.done = true;
      }
      if (t < t0) requestAnimationFrame(frame); else finish(svg);
    }
    requestAnimationFrame(frame);
  }
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) { io.unobserve(e.target); draw(e.target); }
  }), { rootMargin: '0px 0px -6% 0px' }) : null;
  const scan = root => root.querySelectorAll?.(DECOR).forEach(prep);

  /* ---------- tap a doodle and it is gone ---------- */
  document.addEventListener('click', e => {
    const hit = e.target.closest?.('.sk-hit');
    const host = hit?.closest(LOOSE);
    if (!host || host.closest('a,button')) return;
    e.preventDefault();
    if (host.matches('.nd-doodle')) return; // doodles.js removes its own drawings
    host.classList.add('sk-gone');
    setTimeout(() => { host.hidden = true; }, 260);
  });

  /* ---------- the page draws itself as you scroll ---------- */
  const BLOCKS = [
    '.hero-title-wordmark', '.hero-lead', '.hero .social-button', '.hero-scene-photo', '.dossier',
    '.telegram-functions-heading h2', '.telegram-function', '.section-heading h2', '.yt-player', '.release-card',
    '.reading-copy h2', '.reading-cta', '.reading-card', '.baseline-game-poster', '.follow-section h2', '.follow-section .social-button',
    '.library-hero h1', '.article-card', '.baseline-song-header', '.baseline-lyrics',
    // Articles: titles, photos, notes, drawn boxes, torn quotes and page turns.
    '.cr-hero h1', '.crx-hero h1', '.cr-figure', '.crx-figure', '.cr-side', '.cr-note', '.crx-call', '.cr-card',
    '.cr-example', '.cr-big', '.crx-big', '.cr-article h2', '.crx-article h2', '.article-pager-link',
    // The /future page: headings, cards, notes and the request demo.
    '.fu-page h1', '.fu-page h2', '.fu-card', '.fu-step', '.fu-note', '.fu-proof', '.fu-demo', '.fu-win-col',
    // "How Neurodora works" and the legal pages.
    '.ab-page h1', '.ab-page h2', '.ab-team-wrap', '.ab-cycle-wrap', '.ab-note', '.ab-mem-out',
    '.legal-main h1', '.legal-summary', '.legal-content h2'
  ].join(',');
  const framed = el => !el.matches('h1,h2,.hero-lead,.hero-title-wordmark,.cr-big,.crx-big');
  if (!reduce.matches && io) {
    const layer = document.createElement('div');
    layer.className = 'sk-frames'; layer.setAttribute('aria-hidden', 'true');
    document.body.appendChild(layer);
    const jitter = k => (Math.sin(k * 12.9898) * 43758.5453 % 1) * 2.4 - 1.2;
    function roughRect(w, h, k) {
      // Two loose passes around the box, overshooting corners like a quick pen.
      const o = 5, pts = [[-o, jitter(k)], [w + o * .6, jitter(k + 1)], [w + jitter(k + 2), h + o * .5], [jitter(k + 3) - o * .4, h + jitter(k + 4)], [jitter(k + 5), -o * .7]];
      return 'M' + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L');
    }
    function frame(el, k) {
      const b = el.getBoundingClientRect(), maxW = document.documentElement.clientWidth - 10;
      // Keep the pen frame inside the page so it never adds a sideways scroll.
      const left = Math.max(10, b.left), right = Math.min(maxW - 8, b.right);
      const r = { left, top: b.top, width: right - left, height: b.height };
      if (r.width < 20 || r.height < 20) return;
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('class', el.closest('.reading-section') ? 'sk-frame on-dark' : 'sk-frame');
      svg.setAttribute('viewBox', `-8 -8 ${r.width + 16} ${r.height + 16}`);
      svg.style.cssText = `left:${r.left + scrollX - 8}px;top:${r.top + scrollY - 8}px;width:${r.width + 16}px;height:${r.height + 16}px`;
      const path = document.createElementNS(NS, 'path');
      path.setAttribute('d', roughRect(r.width, r.height, k));
      svg.appendChild(path);
      layer.appendChild(svg);
      const len = path.getTotalLength();
      path.style.strokeDasharray = path.style.strokeDashoffset = len;
      requestAnimationFrame(() => requestAnimationFrame(() => svg.classList.add('is-drawing')));
      setTimeout(() => svg.classList.add('is-done'), 1150);
      setTimeout(() => svg.remove(), 1800);
    }
    // IntersectionObserver treats a clip-path-hidden block as invisible, so check rects on scroll instead.
    const sheets = [...document.querySelectorAll('.reading-section')];
    sheets.forEach(el => el.classList.add('sk-sheet'));
    let order = 0, pending = [...document.querySelectorAll(BLOCKS)], ticking = false;
    pending.forEach(el => el.classList.add('sk-hide'));
    function show(el, delay) {
      setTimeout(() => {
        const f = framed(el);
        if (f) frame(el, order++);
        setTimeout(() => el.classList.add('sk-in'), f ? 260 : 0);
        setTimeout(() => el.classList.remove('sk-hide', 'sk-in'), (f ? 260 : 0) + 950);
      }, delay);
    }
    function check() {
      ticking = false;
      const vh = innerHeight, now = [];
      for (const sh of sheets) if (!sh.classList.contains('sk-sheet-in')) {
        const r = sh.getBoundingClientRect();
        if (r.top < vh * .85 && r.bottom > 0) sh.classList.add('sk-sheet-in');
      }
      pending = pending.filter(el => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) return true;
        if (r.top < vh * .92 && r.bottom > vh * .04) { now.push([r, el]); return false; }
        return true;
      });
      now.sort((a, b) => a[0].top - b[0].top || a[0].left - b[0].left).forEach(([, el], i) => show(el, i * 90));
      if (!pending.length && sheets.every(sh => sh.classList.contains('sk-sheet-in'))) { removeEventListener('scroll', queue); removeEventListener('resize', queue); }
    }
    function queue() { if (!ticking) { ticking = true; requestAnimationFrame(check); } }
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue);
    addEventListener('load', queue);
    queue();
  }
  scan(document);
  // Margin doodles are created by doodles.js and re-created when the width changes.
  new MutationObserver(records => {
    for (const r of records) for (const node of r.addedNodes) if (node.nodeType === 1) {
      if (node.matches?.(DECOR)) prep(node); else scan(node);
    }
  }).observe(document.body, { childList: true, subtree: true });
})();
