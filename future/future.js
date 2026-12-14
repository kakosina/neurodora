(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const audio = byId('audio');
  const progress = byId('progress');
  const play = byId('play');
  const detail = byId('detail');
  const lyric = byId('lyric');
  const tracks = [
    {
      file: 'day', title: 'До конечной', sleeve: ['До','конечной'], duration: 15,
      alt: 'Нейродора в красных наушниках у окна электрички',
      quote: ['«Всю осень мы ездили вместе до конечной. А мне выходить на ', '»'],
      detail: 'третьей', question: 'На какой остановке тебе выходить?',
      personal: word => ['мне выходить на ' + word, 'я еду до конечной', 'ты думаешь, мне по пути', 'ну да. конечно'],
      plain: ['опять с тобой в дороге', 'я еду до конечной', 'ты думаешь, мне по пути', 'ну да. конечно'],
      wave: [79,44,41,52,61,36,66,57,65,97,73,45,39,81,46,85,54,58,74,84,42,34,72,53,78,75,57,63,100,65,34,66,66,55,67,52,66,99,68,41,38,81,41,87,53,63,83,86,53,33,79,53,74,63,47,70,85,57,34,51,64,62,68,54,61,94,76,43,24,6,24,9,6,6,6,6,6,6,6,6]
    },
    {
      file: 'night', title: 'Ты дома?', sleeve: ['Ты','дома?'], duration: 16,
      alt: 'Нейродора в наушниках читает сообщение перед сном',
      quote: ['«Я собиралась удалить наш чат. А потом нашла твоё первое „', '“ и закрепила»'],
      detail: 'ты дома?', question: 'Какое сообщение ты сохранишь?',
      personal: word => ['твоё «' + word + '»', 'висит с сентября', 'я дома. а дома', 'давно нет тебя'],
      plain: ['одно сообщение', 'висит с сентября', 'я дома. а дома', 'давно нет тебя'],
      wave: [89,47,31,37,53,41,16,12,44,79,51,25,34,21,42,33,13,11,42,81,58,53,37,38,27,21,12,46,100,73,45,33,24,16,15,12,10,72,69,32,45,46,42,24,31,31,32,67,30,33,27,34,37,27,14,10,73,59,40,24,16,54,35,18,29,56,82,55,38,30,22,15,14,10,10,6,6,6,6,6]
    }
  ];
  const nativeText = tracks.map(track => track.detail);
  const clock = seconds => '0:' + String(Math.floor(seconds)).padStart(2, '0');
  let active = 0, plain = false, editor = false, revised = false;
  let previousBar = -1;
  let bars = [];
  let generation = 0;
  let pendingSeek = null;
  const current = () => tracks[active];
  const next = () => (active + 1) % tracks.length;

  // The graph uses the actual RMS of each of the 80 intervals in each score.
  function drawWave() {
    bars = current().wave.map((height, i) => {
      const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      rect.setAttribute('x', i*4);
      rect.setAttribute('y', (100-height)/2);
      rect.setAttribute('width', 2.45);
      rect.setAttribute('height', height);
      return rect;
    });
    byId('wave').replaceChildren(...bars);
  }

  function progressAt(seconds) {
    const duration = current().duration;
    seconds = Math.max(0, Math.min(duration, seconds || 0));
    const progressFraction = seconds / duration;
    const bar = Math.floor(bars.length*progressFraction);
    if (previousBar !== bar) {
      bars.forEach((rect, i) => rect.classList.toggle('filled', i < bar));
      previousBar = bar;
    }
    const row = Math.min(3, Math.floor(4*seconds/(duration-1)));
    Array.from(lyric.children).forEach((line, i) => line.classList.toggle('active', i === row && seconds > 0 && seconds < duration));
    progress.value = String(seconds);
    progress.setAttribute('aria-valuetext', clock(seconds) + ' из ' + clock(duration));
    byId('time').textContent = seconds > 0 && seconds < duration ? clock(seconds) : clock(duration);
  }

  function lightPlayButton() {
    const playing = !audio.paused && !audio.ended;
    play.classList.toggle('playing', playing);
    play.setAttribute('aria-label', (playing ? 'Пауза: ' : 'Слушать: ') + current().title);
  }

  async function start() {
    const token = generation;
    byId('audio-error').hidden = true;
    try {
      if (audio.ended || audio.currentTime >= current().duration) audio.currentTime = 0;
      await audio.play();
    } catch (error) {
      if (token === generation && error.name !== 'AbortError') byId('audio-error').hidden = false;
    }
    lightPlayButton();
  }

  function displayVerse() {
    const track = current();
    const word = nativeText[active] || track.detail;
    const highlight = document.createElement('strong');
    highlight.textContent = word;
    byId('quote').replaceChildren(track.quote[0], highlight, track.quote[1]);
    const lines = plain ? track.plain : track.personal(word);
    lines.forEach((text, i) => { lyric.children[i].textContent = text; });
    if (!plain) {
      const first = lyric.children[0];
      const index = active === 0 ? 'мне выходить на '.length : 'твоё «'.length;
      const accent = document.createElement('b');
      accent.className = 'changed';
      accent.textContent = word;
      first.replaceChildren(lines[0].slice(0, index), accent, lines[0].slice(index + word.length));
    }
    lyric.classList.toggle('compact', !plain && (word.length > 8 || /[A-ZА-ЯЁШЩЮМФЖ]{4}/u.test(word)));
    byId('original').setAttribute('aria-pressed', String(plain));
    byId('original').textContent = plain ? 'Вернуть деталь' : 'Сравнить с обычным';
  }

  function toggleEditor(visible) {
    editor = visible;
    byId('editor').hidden = !visible;
    byId('edit').setAttribute('aria-expanded', String(visible));
    byId('edit').querySelector('span').textContent = visible ? 'Готово' : 'Изменить деталь';
    if (visible) {
      plain = false;
      displayVerse();
      detail.focus();
      detail.select();
    }
  }

  function setStory() {
    const track = current();
    plain = false;
    toggleEditor(false);
    const cover = byId('cover');
    cover.src = './' + track.file + '.webp';
    cover.alt = track.alt;
    byId('release').classList.toggle('night', active === 1);
    byId('title').textContent = track.title;
    byId('sleeveName').replaceChildren(track.sleeve[0], document.createElement('br'), track.sleeve[1]);
    byId('side').textContent = 'NF – 0' + (active + 1);
    byId('count').textContent = (active + 1) + ' / ' + tracks.length;
    byId('next').setAttribute('aria-label', 'Следующая история: «' + tracks[next()].title + '»');
    byId('question').textContent = track.question;
    detail.value = nativeText[active];
    byId('direct').href = './' + track.file + '.mp3';
    byId('audio-error').hidden = true;
    progress.max = String(track.duration);
    previousBar = -1;
    displayVerse();
    drawWave();
    progressAt(0);
    lightPlayButton();
  }

  function flip() {
    const continuePlaying = !audio.paused;
    audio.pause();
    generation += 1;
    pendingSeek = null;
    active = next();
    audio.src = './' + current().file + '.mp3';
    setStory();
    if (continuePlaying) start();
  }

  play.addEventListener('click', () => audio.paused ? start() : audio.pause());
  byId('switch').addEventListener('click', flip);
  byId('next').addEventListener('click', flip);
  audio.addEventListener('play', lightPlayButton);
  audio.addEventListener('pause', lightPlayButton);
  audio.addEventListener('timeupdate', () => progressAt(pendingSeek ?? audio.currentTime));
  audio.addEventListener('ended', () => { lightPlayButton(); progressAt(0); });
  audio.addEventListener('error', () => { byId('audio-error').hidden = false; lightPlayButton(); });
  audio.addEventListener('loadedmetadata', () => {
    if (pendingSeek !== null) {
      audio.currentTime = pendingSeek;
      pendingSeek = null;
    }
  });
  progress.addEventListener('input', () => {
    const target = Number(progress.value);
    if (audio.readyState >= 1) audio.currentTime = target;
    else { pendingSeek = target; audio.load(); }
    progressAt(target);
  });
  byId('edit').addEventListener('click', () => toggleEditor(!editor));
  detail.addEventListener('input', () => {
    plain = false;
    nativeText[active] = detail.value.trim();
    displayVerse();
  });
  detail.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === 'Escape') {
      toggleEditor(false);
      byId('edit').focus();
    }
  });
  byId('reset').addEventListener('click', () => {
    nativeText[active] = detail.value = current().detail;
    plain = false;
    displayVerse();
    detail.focus();
    detail.select();
  });
  byId('original').addEventListener('click', () => {
    plain = !plain;
    displayVerse();
  });
  byId('refusal').addEventListener('click', () => {
    revised = !revised;
    byId('prompt').textContent = revised ? '«Спой, как я злюсь, что до сих пор знаю его номер наизусть»' : '«Спой, какой мой бывший ужасный. Только с фамилией»';
    byId('response').textContent = revised ? 'сменила телефон, а номер твой со мной. ну кто мне объяснит, как сбросить память в голове?' : 'про то, как он тебя бесит, спою. фамилию вычеркни.';
    byId('refusal').firstChild.textContent = revised ? 'Показать отказ ' : 'Изменить просьбу ';
  });
  setStory();
  document.querySelectorAll('button:disabled, input:disabled').forEach(el => {el.disabled = false;});
})();
