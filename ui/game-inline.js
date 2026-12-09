// "Играть" opens the game right inside the poster instead of a new page.
(() => {
  'use strict';
  const section = document.getElementById('future');
  const arena = section?.querySelector('.baseline-game-arena');
  const play = section?.querySelector('.baseline-game-play');
  if (!arena || !play) return;
  const en = document.documentElement.lang === 'en';
  const t = en ? { close: 'Back to poster', full: 'Full screen', title: 'Cute-rock vs everyone' }
               : { close: 'Закрыть игру', full: 'На весь экран', title: 'Кьют-рок против всех' };
  let saved = null;
  function close() {
    if (!saved) return;
    if (document.fullscreenElement) document.exitFullscreen?.();
    arena.replaceChildren(...saved); saved = null;
    section.classList.remove('is-playing');
    play.focus({ preventScroll: true });
  }
  play.addEventListener('click', e => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    saved = [...arena.childNodes];
    const frame = document.createElement('iframe');
    frame.src = play.getAttribute('href');
    frame.title = t.title;
    frame.allow = 'autoplay; fullscreen';
    frame.allowFullscreen = true;
    const bar = document.createElement('div');
    bar.className = 'game-inline-bar';
    const mk = (label, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.addEventListener('click', fn); return b; };
    const wrap = document.createElement('div');
    wrap.className = 'game-inline';
    wrap.append(frame);
    bar.append(
      mk(t.full, () => (wrap.requestFullscreen || wrap.webkitRequestFullscreen)?.call(wrap)),
      mk(t.close, close)
    );
    arena.replaceChildren(wrap, bar);
    section.classList.add('is-playing');
    frame.addEventListener('load', () => {
      frame.focus();
      // Links inside the game must not open the whole site inside the frame.
      try {
        frame.contentDocument.querySelectorAll('a[href]').forEach(link => {
          const url = new URL(link.href, frame.contentWindow.location.href);
          if (url.origin === location.origin && !url.pathname.includes('/game')) link.addEventListener('click', ev => { ev.preventDefault(); close(); });
          else if (!link.target) link.target = '_top';
        });
      } catch { /* cross-origin: leave as is */ }
    }, { once: true });
    const top = section.getBoundingClientRect().top;
    if (top < -40 || top > innerHeight * .4) wrap.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && saved && !document.fullscreenElement) close(); });
})();
