/* neurodora.com/future: counters, the 97-of-100 chart, the "10? 20? 100 years?"
   question and the request demo. Pen charts are drawn by ui/sketch.js. */
(() => {
  'use strict';
  const root = document.documentElement;
  root.classList.add('fu-js');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fmt = n => Math.round(n).toLocaleString('ru-RU').replace(/ /g, ' ');
  const onView = (els, fn, margin = '0px 0px -12% 0px') => {
    if (!('IntersectionObserver' in window)) { els.forEach(fn); return; }
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      if (e.isIntersecting) { io.unobserve(e.target); fn(e.target); }
    }), { rootMargin: margin });
    els.forEach(el => io.observe(el));
  };

  /* Numbers count up when they scroll into view. */
  const counters = [...document.querySelectorAll('[data-fu-count]')];
  const label = (el, n) => `${el.dataset.fuPrefix || ''}${fmt(n)}${el.dataset.fuSuffix || ''}`;
  if (!reduce) {
    counters.forEach(el => { el.setAttribute('aria-label', el.textContent); el.textContent = label(el, 0); });
    onView(counters, el => {
      const to = +el.dataset.fuCount, t0 = performance.now(), dur = 1300;
      const step = now => {
        const t = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - t, 3);
        el.textContent = label(el, to * e);
        if (t < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  /* 97 of 100 people pop in one by one. */
  document.querySelectorAll('[data-fu-people] .fu-p').forEach((p, i) => p.style.setProperty('--i', i));
  onView([...document.querySelectorAll('[data-fu-people]')], el => el.classList.add('is-on'));

  /* "What happens in 10 years? 20? 100?" — once, then it stays on 100. */
  const cycle = document.querySelector('[data-fu-cycle]');
  if (cycle && !reduce) {
    const words = cycle.dataset.fuCycle.split('|');
    let i = 0;
    const next = () => {
      i++;
      if (i >= words.length) return;
      cycle.textContent = words[i];
      cycle.classList.remove('is-flip'); void cycle.offsetWidth; cycle.classList.add('is-flip');
      setTimeout(next, 1500);
    };
    setTimeout(next, 1800);
  }

  /* Ask Neurodora for a song: one request she refuses, one she takes. */
  const demo = document.querySelector('[data-fu-demo]');
  if (demo) {
    const buttons = [...demo.querySelectorAll('[data-fu-pick]')];
    const answers = [...demo.querySelectorAll('[data-fu-answer]')];
    buttons.forEach(btn => btn.addEventListener('click', () => {
      const pick = btn.dataset.fuPick;
      buttons.forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
      answers.forEach(a => {
        const on = a.dataset.fuAnswer === pick;
        a.hidden = !on;
        a.classList.toggle('is-in', false);
        if (on) { void a.offsetWidth; a.classList.add('is-in'); }
      });
    }));
  }
})();
