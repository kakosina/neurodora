// Plays the @cute-rock videos right on the page. Nothing from YouTube loads
// until the visitor presses play; without JS every link opens YouTube.
(() => {
  'use strict';
  const stage = document.querySelector('[data-yt-stage]');
  const player = stage?.querySelector('[data-yt-player]');
  if (!player) return;
  const cards = [...document.querySelectorAll('.release-card[data-video]')];
  const titleOf = id => cards.find(c => c.dataset.video === id)?.querySelector('h3')?.textContent.trim() || '';
  // maxresdefault is missing for some uploads; fall back to the always-present hq image.
  document.querySelectorAll('img[src*="i.ytimg.com/vi/"]').forEach(img => {
    img.addEventListener('error', () => { if (img.src.includes('maxresdefault')) img.src = img.src.replace('maxresdefault', 'hqdefault'); }, { once: true });
  });
  function mark(id) {
    cards.forEach(c => c.classList.toggle('is-playing', c.dataset.video === id));
  }
  function play(id, scroll) {
    const frame = document.createElement('iframe');
    frame.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1&modestbranding=1`;
    frame.title = titleOf(id);
    frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    frame.allowFullscreen = true;
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    player.replaceChildren(frame);
    player.dataset.video = id;
    mark(id);
    if (scroll) {
      const top = stage.getBoundingClientRect().top;
      if (top < 0 || top > innerHeight * .5) stage.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
    }
  }
  document.addEventListener('click', e => {
    const link = e.target.closest('a[data-video]');
    if (!link || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (!stage.contains(link) && !link.closest('.release-card')) return;
    e.preventDefault();
    play(link.dataset.video, !stage.contains(link));
  });
  mark(player.dataset.video);
})();
