import { $, t, read, store, toast, listenKeys, ready, sound, download } from './ui.js';
import { stages, step, spawn, padsAt, finished, on, maxTicks, verify } from './world.ts';
import { background, platform, actor, plate, gate } from './art.js';
import { example, film } from './film.js';
import './style.css';

const audio = sound();
const icons = {
  bell: 'M7 16h10m-9 3h8M5 10c0-9 14-9 14 0v3l2 3H3l2-3zM11 3h2',
  play: 'm6 4 13 8L6 20z',
  pause: 'M8 5v14m8-14v14',
  on: 'M3 9h4l5-4v14l-5-4H3Zm13 0q3 3 0 6m3-9q6 6 0 12',
  off: 'M3 9h4l5-4v14l-5-4H3Zm13 0 6 6m-6 0 6-6',
  undo: 'M9 5 3 11l6 6M4 11h10c5 0 6 4 6 8',
  back: 'M4 5v6h6m-6 0a8 8 0 1 1 2 7',
  zoom: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  look: 'M9 3v6H3m12-6v6h6M3 15h6v6m6 0v-6h6',
  left: 'M20 12H4m7-7-7 7 7 7',
  right: 'M4 12h16m-7-7 7 7-7 7',
  jump: 'M12 20V4m-7 7 7-7 7 7',
  down: 'm6 9 6 6 6-6',
  hour: 'M5 3h14M5 21h14M7 4v4l10 8v4M17 4v4L7 16v4',
  diamond: 'm12 2 7 10-7 10-7-10zm0 7 2 3-2 3-2-3z',
  help: 'M4 5h6l2 2 2-2h6v14h-6l-2 2-2-2H4zM12 7v14',
  stop: 'M5 5l14 14m0-14L5 19',
};
function icon(key) {
  return (
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
    icons[key] +
    '"/></svg>'
  );
}
const btn = (id, key, name) =>
  '<button id="' +
  id +
  '" class="icon" title="' +
  name +
  '" aria-label="' +
  name +
  '">' +
  icon(key) +
  '</button>';
const serial = (i) => String(i + 1).padStart(2, '0');
const nameOf = (i) => t(...stages[i].name);
const audioTitle = t('Zvuk', 'Sound');
const seal = `<svg class="seal" viewBox="0 0 32 32" shape-rendering="crispEdges" aria-hidden="true"><path fill="#fabc75" d="M12 1h8v3h5v5h3v7h-3v-5h-3V7h-4V5h-6V3h-2V1z"/><path fill="#a5efde" d="M9 8h7v2h4v4h2v10h3v3h-6v-3h-3v4h-5v-2H8v3H3v-6h2V13h2v-3h2z"/><path fill="#214557" d="M9 14h3v5H9zm6 0h3v5h-3z"/><path fill="#fff5c3" d="M26 17h2v3h3v2h-3v3h-2v-3h-2v-2h2z"/></svg>`;
$('#app').innerHTML = `
<header class="tower">
  <h1>${seal}<span>Echo Crossing</span></h1>
  <div class="select"><select id="level" aria-label="${t('Miestnosť', 'Room')}">${stages.map((s, i) => '<option value="' + i + '">' + serial(i) + '  /  ' + nameOf(i) + '</option>').join('')}</select>${icon('down')}</div>
  <div class="meter">
    <strong id="marks" aria-hidden="true"></strong><span id="count"></span>
    <div class="time">${icon('hour')}<span id="clock">35.0 s</span></div>
  </div>
  <div class="toggles">${btn('zoom', 'zoom', t('Celá miestnosť', 'Full room'))}${btn('sfx', 'off', audioTitle)}${btn('pause', 'pause', t('Pauza', 'Pause'))}</div>
</header>
<section class="view">
  <div class="frame"><canvas tabindex="0" aria-label="Echo Crossing" aria-describedby="task" width="960" height="540"></canvas></div>
  <div id="previewTag" hidden>${icon('play')}<span></span></div>
  <section id="summary" hidden>
    <div><p id="chapter"></p><h2 id="message"></h2><p id="results"></p>
    <div class="outcome"><button class="primary" id="resume"></button><button id="restart"></button>
    <button id="save" hidden>↓ JSON</button></div></div>
  </section>
</section>
<div class="field" id="field">
  <div class="taskline" aria-live="polite">
    <span id="star">${icon('diamond')}</span><b id="task"></b>
    <button id="skip">${t('Preskočiť čakanie', 'Skip wait')} ›</button>
    <span id="best"></span>
  </div>
  <div class="actions">
    <button data-key="left" aria-label="${t('Vľavo', 'Move left')}">${icon('left')}</button>
    <button data-key="right" aria-label="${t('Vpravo', 'Move right')}">${icon('right')}</button>
    <button id="jump">${icon('jump')}${t('Skok', 'Jump')} <kbd>${t('Medzera', 'Space')}</kbd></button>
    <button id="echo" class="primary">${icon('diamond')}${t('Ozvena', 'Echo')} <kbd>E</kbd></button>
    <button id="undo">${icon('undo')}${t('Vrátiť ozvenu', 'Undo echo')} <kbd>Z</kbd></button>
    <button id="retry">${icon('back')}${t('Nový pokus', 'Retry')} <kbd>R</kbd></button>
    <button id="demo">${icon('play')}${t('Ukážka', 'Demo')}</button>
  </div>
</div>
<section id="transport" hidden>
  <div id="chapters"></div>
  <div class="scrub">
    ${btn('toggleFilm', 'pause', t('Pauza', 'Pause'))}
    <input id="seek" type="range" min="0" step="1" value="0" aria-label="${t('Pozícia v zázname', 'Replay position')}">
    <output id="time" for="seek"></output>
    <button id="closeFilm">${icon('stop')}${t('Späť do hry', 'Back to game')}</button>
  </div>
  <p id="showKeys"></p>
</section>
<details id="manual">
  <summary>${icon('help')}${t('Ako hrať', 'How to play')}<span>${t('Ovládanie a záznamy', 'Controls and replays')}</span>${icon('down')}</summary>
  <div class="book">
    <article><h3>${t('Spínače a ozveny', 'Switches and echoes')}</h3>
      <p>${t('Na spínači vytvor ozvenu. Zopakuje tvoj pohyb od začiatku pokusu, zostane na spínači a otvorí cestu. Keď sú obsadené všetky spínače, vstúp do brány.', 'Record an echo on a switch. It retraces your steps from the start of this attempt and holds the switch to open the way. When all switches are held, enter the gate.')}</p>
      <p>${t('Rekord je súčet časov všetkých uložených ozvien a posledného prechodu. Ukážku môžeš kedykoľvek zastaviť bez straty pokusu.', 'Your time is the sum of all recorded echoes and the final crossing. The demo leaves your own attempt intact.')}</p>
    </article>
    <article><h3>${t('Ovládanie', 'Controls')}</h3>
      <p>${t('Šípky alebo A a D slúžia na pohyb. Skoč medzerníkom, šípkou hore alebo W. Klávesom E vytvoríš ozvenu a Z ju vráti. R zopakuje posledný pokus. P pozastaví hru.', 'Move with arrows or A and D. Press Space, W or Up to jump. E records an echo, Z removes the last one. R resets this attempt. P pauses.')}</p>
      <label><input id="catch" type="checkbox"/>${t('Zastaviť na voľnom spínači', 'Stop on a free switch')}</label>
      <label><input id="still" type="checkbox"/>${t('Obmedziť animácie pozadia', 'Reduce background motion')}</label>
    </article>
    <article><h3>${t('Záznamy', 'Recordings')}</h3>
      <p>${t('Po prejdení miestnosti si môžeš uložiť záznam. Prehrávač zobrazí jednotlivé pokusy, trasy aj stlačené klávesy. Cudzie záznamy nemenia tvoj rekord.', 'Save a recording when you finish a room. The player shows each run, its path and the keys used. Imports never affect your best time.')}</p>
      <div class="import"><button id="load">↑ ${t('Prehrať súbor', 'Play file')}</button><button id="local">${t('Môj rekord', 'Best run')}</button></div>
      <input type="file" id="file" hidden accept=".json,application/json">
    </article>
  </div>
</details>`;

const c = $('canvas'),
  ctx = c.getContext('2d', { alpha: false });
ctx.imageSmoothingEnabled = false;
const keys = listenKeys({ KeyA: 'left', KeyD: 'right', ArrowLeft: 'left', ArrowRight: 'right' });
const compact = matchMedia('(max-width:620px)');
let index = 0,
  level,
  player,
  tick,
  tape,
  track,
  echoes,
  tapes,
  busy,
  paused,
  won,
  wantsJump = false,
  revision = 0;
let movie = null,
  playhead = 0,
  rolling = false,
  latched = false,
  zoomed = true,
  lastStage = 0;
let reduce = read('echo.still', matchMedia('(prefers-reduced-motion: reduce)').matches) === true;
$('#still').checked = reduce;
$('#catch').checked =
  read('echo.catch', compact.matches || matchMedia('(pointer:coarse)').matches) === true;
$('#still').onchange = (e) => {
  reduce = e.target.checked;
  store('echo.still', reduce);
};
$('#catch').onchange = (e) => {
  latched = false;
  store('echo.catch', e.target.checked);
};
const timeLabel = (n) => (n / 60).toFixed(2) + ' s';
const padOf = (p) => level.pads.findIndex((d) => on(p, d));
function activePad() {
  const id = padOf(player);
  return id >= 0 && echoes.every((path) => padOf(path.at(-1)) !== id) ? id : -1;
}
function iconLabel(button, key, name) {
  if (button.getAttribute('aria-label') === name) return;
  button.innerHTML = icon(key);
  button.title = name;
  button.setAttribute('aria-label', name);
}
function meter(s, paths, n) {
  const markKey =
    paths.length +
    '-' +
    s.pads.length +
    '-' +
    padsAt(s, paths, n)
      .map((x) => +x)
      .join('');
  if ($('#marks').dataset.marks !== markKey) {
    $('#marks').dataset.marks = markKey;
    $('#marks').innerHTML = s.pads
      .map((d) => {
        const path = paths.find((g) => on(g.at(-1), d));
        const style = path
          ? on(path[Math.min(n, path.length - 1)], d)
            ? 'held'
            : 'travelling'
          : '';
        return '<i class="' + style + '">' + icon('diamond') + '</i>';
      })
      .join('');
    $('#count').textContent = t('Ozveny ', 'Echoes ') + paths.length + ' / ' + s.pads.length;
  }
  $('#clock').textContent = ((maxTicks - n) / 60).toFixed(1) + ' s';
  $('#clock').classList.toggle('low', maxTicks - n <= 300);
}
let best = 0,
  personal = null;
function personalBest() {
  best = read('echo.' + index, 0);
  personal = read('echo.tape.' + index, null);
  try {
    if (!personal || film(index, personal).ticks !== best) personal = null;
  } catch {
    personal = null;
  }
  $('#best').textContent = best ? t('Rekord ', 'Best ') + timeLabel(best) : '';
  $('#local').disabled = !personal;
}
function status() {
  const active = padsAt(level, echoes, tick);
  const focus = activePad();
  const state = movie
    ? 'movie'
    : won
      ? 'won'
      : paused
        ? 'pause'
        : !busy
          ? 'ready'
          : focus >= 0
            ? 'stamp'
            : active.every(Boolean)
              ? 'open'
              : 'running';
  const root = $('#app');
  root.dataset.state = state;
  root.dataset.echoes = String(echoes.length);
  $('#field').hidden = !!movie;
  $('#summary').hidden = !!movie || (!won && !paused);
  $('#transport').hidden = !movie;
  $('#previewTag').hidden = !movie;
  $('#pause').disabled = won || !!movie;
  $('#level').disabled = !!movie;
  $('#load').disabled = !!movie || won;
  $('#local').disabled = !personal || !!movie || won;
  if (movie) return;
  meter(level, echoes, tick);
  $('#echo').disabled = focus < 0 || paused || won;
  $('#undo').disabled = !echoes.length || paused || won;
  $('#retry').disabled = paused || won || (!busy && !echoes.length);
  $('#skip').hidden = won || paused || !echoes.some((path) => path.length > tick + 1);
  $('#jump').disabled = won || paused;
  $('#demo').disabled = won || paused;
  for (const b of document.querySelectorAll('[data-key]')) b.disabled = paused || won;
  iconLabel(
    $('#pause'),
    paused ? 'play' : 'pause',
    paused ? t('Pokračovať', 'Resume') : t('Pauza', 'Pause')
  );
  $('#save').hidden = !won;
  $('#chapter').textContent = serial(index) + '   /   ' + nameOf(index);
  $('#restart').textContent = won ? t('Znova', 'Again') : t('Od začiatku', 'Start over');
  $('#task').textContent = won
    ? t('Prechod otvorený.', 'Passage cleared.')
    : paused
      ? t('Hra je pozastavená.', 'Game paused.')
      : focus >= 0
        ? t('Vytvor ozvenu na spínači.', 'Record an echo here.')
        : active.every(Boolean)
          ? t('Brána je otvorená. Vstúp do nej.', 'Gate open. Walk through it.')
          : echoes.length === level.pads.length
            ? t('Počkaj na ozveny.', 'Wait for the echoes.')
            : t('Dostaň sa na voľný spínač.', 'Reach an unused switch.');
  $('#star').classList.toggle('lit', focus >= 0 || active.every(Boolean));
}
function reset() {
  ++revision;
  tick = 0;
  latched = false;
  player = spawn(level);
  track = [player];
  tape = '';
  paused = won = wantsJump = false;
  busy = !!echoes.length;
  status();
}
function load(i) {
  if (!stages[i] || movie) return;
  index = i;
  level = stages[i];
  $('#level').value = i;
  echoes = [];
  tapes = [];
  personalBest();
  reset();
}
function imprint() {
  if (movie || won || paused || activePad() < 0 || !tape.length) return;
  tapes.push(tape);
  echoes.push(track);
  audio.play(500, 0.35, 'sine', 920);
  reset();
}
function undo() {
  if (movie || won || paused || !echoes.length) return;
  tapes.pop();
  echoes.pop();
  reset();
}
function pause() {
  if (movie || won) return;
  paused = !paused;
  wantsJump = false;
  if (paused) {
    $('#message').textContent = t('Pauza', 'Paused');
    $('#results').textContent = t('Ozveny aj čas stoja.', 'Your echoes and the clock are frozen.');
    $('#resume').textContent = t('Pokračovať', 'Resume');
  }
  status();
  if (paused) $('#resume').focus({ preventScroll: true });
  else c.focus({ preventScroll: true });
}
async function end() {
  won = true;
  const id = ++revision;
  const inputs = [...tapes, tape];
  const record = verify(index, inputs).ticks;
  const best = read('echo.' + index, 0);
  if (!best || best > record || (!personal && record === best)) {
    store('echo.' + index, record);
    store('echo.tape.' + index, inputs);
    personalBest();
  }
  status();
  audio.play(570, 0.6, 'sine', 1240);
  $('#summary').hidden = false;
  $('#message').textContent = t('Brána prejdená', 'Gate crossed');
  $('#resume').textContent =
    index === stages.length - 1 ? t('Od začiatku', 'Start over') : t('Ďalšia úroveň', 'Next level');
  $('#resume').focus({ preventScroll: true });
  const text = t('Súčet pokusov ', 'Combined time ') + (record / 60).toFixed(2) + ' s';
  $('#results').textContent = text;
  try {
    const path = location.pathname.startsWith('/play/') ? '/api/echo' : '/api/lab';
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stage: index, tapes: inputs }),
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok || (await res.json()).ticks !== record) throw Error();
    if (id === revision)
      $('#results').textContent = text + t(' · Overené serverom', ' · Server verified');
  } catch {
    if (id === revision)
      $('#results').textContent = text + t(' · Miestny výsledok', ' · Local result');
  }
}
function tickOnce(bits) {
  if (paused || won) return;
  if (!bits && !busy) return;
  if (latched) {
    if (!(bits & 3) || bits & 4 || activePad() < 0) latched = false;
    else bits &= 4;
  }
  busy = true;
  const state = padsAt(level, echoes, tick);
  if (bits & 4 && (player.ground || player.coyote)) audio.play(250, 0.14, 'triangle', 540);
  player = step(player, bits, level, state);
  tick++;
  track.push(player);
  if (
    $('#catch').checked &&
    bits & 3 &&
    activePad() >= 0 &&
    Math.abs(player.x - level.pads[activePad()][0] * 30) < 4.4
  )
    latched = true;
  tape += bits;
  const after = padsAt(level, echoes, tick);
  if (finished(player, level, after)) {
    end();
    return;
  }
  if (player.y > 600 || tick >= maxTicks) {
    toast(
      player.y > 600 ? t('Späť na chodník', 'Back on the trail') : t('Čas vypršal', 'Out of time')
    );
    reset();
    return;
  }
  if (tick % 4 === 0 || activePad() >= 0 || state.join() !== after.join()) status();
}

let camX = 0,
  lastX = 0,
  cameraCut = true;
function resizeView() {
  const narrow = compact.matches && !(innerWidth >= 510 && innerHeight < 480);
  $('#zoom').hidden = !narrow;
  const width =
    narrow && zoomed ? Math.round(Math.min(856, Math.max(520, innerWidth * 1.52))) : 960;
  if (width !== c.width) {
    c.width = width;
    c.height = 540;
    ctx.imageSmoothingEnabled = false;
    cameraCut = true;
  }
  iconLabel(
    $('#zoom'),
    zoomed ? 'zoom' : 'look',
    zoomed ? t('Celá miestnosť', 'Full room') : t('Priblížiť', 'Zoom in')
  );
  $('#zoom').setAttribute('aria-pressed', String(!zoomed));
}
function light(x, y, color, filled = false) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.beginPath();
  ctx.moveTo(-8, 0);
  ctx.lineTo(0, -11);
  ctx.lineTo(8, 0);
  ctx.lineTo(0, 11);
  ctx.closePath();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#120f2e';
  ctx.stroke();
  ctx.fillStyle = filled ? color : '#151638';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.fillStyle = filled ? '#141127' : color;
  ctx.fillRect(-2, -3, 4, 6);
  ctx.restore();
}
function edge(x, y, kind, lit) {
  if (x - camX > 9 && x - camX < c.width - 9) return;
  const left = x < camX + 10,
    px = left ? camX + 22 : camX + c.width - 22;
  const color = kind === 'gate' ? '#ffcd85' : '#9bffe5';
  const pos = Math.max(42, Math.min(484, y));
  ctx.save();
  ctx.translate(px, pos);
  ctx.fillStyle = '#100d27d9';
  ctx.fillRect(-22, -18, 44, 36);
  ctx.fillStyle = color;
  for (let i = 0; i < 5; i++)
    ctx.fillRect((left ? -1 : 1) * (11 + i * 2), i * 2 - 8, 3, 18 - i * 4);
  if (kind === 'gate') {
    ctx.fillRect(-9, -12, 16, 24);
    ctx.fillStyle = lit ? '#aaf4c9' : '#211938';
    ctx.fillRect(-6, -9, 10, 21);
  } else light(0, 0, color, lit);
  ctx.restore();
}
function draw(time, index, level, player, tick, echoes, trail) {
  if (reduce) time = 0;
  const small = c.width !== 960;
  if (!small) camX = 0;
  else if (cameraCut || Math.abs(lastX - player.x) > 98)
    camX = Math.round(Math.max(0, Math.min(960 - c.width, player.x - c.width * 0.5)));
  else {
    const left = player.x - c.width * 0.6,
      right = player.x - c.width * 0.4;
    camX = Math.round(Math.max(0, Math.min(960 - c.width, Math.max(left, Math.min(camX, right)))));
  }
  cameraCut = false;
  lastX = player.x;
  ctx.save();
  ctx.translate(-camX, 0);
  background(ctx, time, index);
  const active = padsAt(level, echoes, tick);
  for (const [x, y, w, h, lock] of level.blocks) {
    if (lock !== undefined && !active[lock]) {
      ctx.save();
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = '#c2fbf6af';
      ctx.lineWidth = 2;
      ctx.strokeRect(x * 30 + 2, y * 30, w * 30 - 4, 24);
      ctx.font = 'bold 14px monospace';
      ctx.fillStyle = '#efffff';
      ctx.fillText('◆ ' + (1 + lock), x * 30 + 9, y * 30 + 17);
      ctx.restore();
    } else platform(ctx, x * 30, y * 30, w * 30, h * 30, index);
  }
  for (let i = 0; i < level.pads.length; i++) {
    const d = level.pads[i];
    plate(ctx, d[0] * 30, d[1] * 30, active[i] || on(player, d), i);
  }
  gate(ctx, level.gate[0] * 30, level.gate[1] * 30, active.every(Boolean), time);
  if (trail) {
    ctx.save();
    for (let j = 0; j < trail.length; j += 5) {
      const point = trail[j];
      ctx.fillStyle = j <= tick ? '#fbc673aa' : '#fff4c764';
      ctx.fillRect(point.x - 2, point.y - 12, 4, 4);
    }
    ctx.restore();
  }
  for (const [i, d] of level.pads.entries()) {
    if (!active[i])
      light(d[0] * 30, d[1] * 30 - 37 + Math.sin(time * 2.7) * 3, '#9bffe5', on(player, d));
  }
  for (const path of echoes) {
    const g = path[Math.min(tick, path.length - 1)];
    actor(ctx, g.x, g.y, tick >= path.length ? 0 : g.vx, g.vy, time, g.face, true);
  }
  actor(ctx, player.x, player.y, player.vx, player.vy, time, player.face);
  if (small) {
    for (const [i, d] of level.pads.entries()) {
      if (!echoes.some((path) => on(path.at(-1), d)))
        edge(d[0] * 30, d[1] * 30 - 32, 'pad', active[i]);
    }
    if (echoes.length === level.pads.length)
      edge(level.gate[0] * 30, level.gate[1] * 30 - 35, 'gate', active.every(Boolean));
  }
  ctx.restore();
}
function render(time) {
  if (!movie) {
    draw(time, index, level, player, tick, echoes, null);
    return;
  }
  const frame = movie.at(playhead);
  const s = stages[movie.stage];
  draw(playhead / 60, movie.stage, s, frame.player, frame.tick, frame.ghosts, frame.trail);
  if (Math.floor(playhead) === lastStage) return;
  lastStage = Math.floor(playhead);
  $('#seek').value = lastStage;
  $('#time').textContent = timeLabel(lastStage);
  meter(s, frame.ghosts, frame.tick);
  const controls = [];
  if (frame.input & 1) controls.push('←');
  if (frame.input & 2) controls.push('→');
  if (frame.input & 4) controls.push(t('Skok', 'Jump'));
  if (frame.tick === frame.total) controls.push(t('Cieľ', 'Exit'));
  else if (!controls.length) controls.push(t('Čakanie', 'Wait'));
  $('#showKeys').textContent =
    t('Pokus ', 'Run ') +
    (frame.leg + 1) +
    ' / ' +
    movie.starts.length +
    '   ·   ' +
    controls.join('  ');
  $('#chapters')
    .querySelectorAll('button')
    .forEach((el, i) => el.setAttribute('aria-pressed', String(i === frame.leg)));
}

function setPlayback(on) {
  rolling = on;
  const title = on
    ? t('Pozastaviť ukážku', 'Pause playback')
    : t('Pokračovať v ukážke', 'Play recording');
  iconLabel($('#toggleFilm'), on ? 'pause' : 'play', title);
  $('#transport').dataset.rolling = String(on);
}
function show(index, tapes, tag) {
  const m = film(index, tapes);
  if (won || movie) return;
  movie = m;
  playhead = 0;
  lastStage = -1;
  wantsJump = false;
  cameraCut = true;
  $('#manual').open = false;
  $('#seek').max = m.ticks;
  $('#previewTag span').textContent = tag + '  ·  ' + nameOf(index);
  $('#chapters').innerHTML = m.starts
    .map(
      (n, i) =>
        '<button data-cue="' +
        n +
        '">' +
        (i === m.starts.length - 1 ? t('Brána', 'Gate') : t('Ozvena ', 'Echo ') + (i + 1)) +
        '</button>'
    )
    .join('');
  $('#level').value = index;
  setPlayback(true);
  status();
  render(0);
  c.focus({ preventScroll: true });
  if (c.getBoundingClientRect().top < 0) c.scrollIntoView({ block: 'nearest' });
}
function closeFilm() {
  if (!movie) return;
  movie = null;
  wantsJump = false;
  rolling = false;
  cameraCut = true;
  $('#level').value = index;
  status();
  if (busy && !paused) pause();
  else if (!paused) c.focus({ preventScroll: true });
}
function watch() {
  if (playhead >= movie.ticks) {
    playhead = 0;
    cameraCut = true;
  }
  setPlayback(!rolling);
}
$('#closeFilm').onclick = closeFilm;
$('#toggleFilm').onclick = watch;
$('#seek').oninput = (e) => {
  if (!movie) return;
  setPlayback(false);
  playhead = +e.target.value;
  cameraCut = true;
  render(0);
};
$('#chapters').onclick = (e) => {
  const b = e.target.closest('button');
  if (!b || !movie) return;
  playhead = +b.dataset.cue;
  cameraCut = true;
  setPlayback(true);
};
$('#demo').onclick = () => show(index, example(index), t('Ukážka', 'Demo'));
$('#local').onclick = () => {
  if (personal) show(index, personal, t('Rekord', 'Best run'));
};
$('#load').onclick = () => {
  if (!paused && !won && busy && !movie) pause();
  $('#file').click();
};
$('#file').onchange = async (e) => {
  const input = e.target.files[0];
  e.target.value = '';
  if (!input) return;
  try {
    if (input.size > 16000) throw Error('size');
    const data = JSON.parse(await input.text());
    if (!data || data.version !== 1) throw Error('version');
    show(data.stage, data.tapes, t('Záznam', 'Replay'));
  } catch {
    toast(t('Tento záznam sa nedá prehrať.', 'Cannot play this recording.'));
  }
};
$('#save').onclick = () => {
  if (won)
    download(
      'echo-' + serial(index) + '.json',
      JSON.stringify({ version: 1, stage: index, tapes: [...tapes, tape] }),
      'application/json'
    );
};
$('#level').onchange = (e) => {
  if (!movie) {
    load(+e.target.value);
    cameraCut = true;
    c.focus({ preventScroll: true });
  }
};
$('#sfx').onclick = () => {
  const enabled = audio.toggle();
  $('#sfx').setAttribute('aria-pressed', String(enabled));
  $('#sfx').innerHTML = icon(enabled ? 'on' : 'off');
  if (enabled) audio.play(500, 0.35, 'sine', 860);
};
$('#sfx').setAttribute('aria-pressed', 'false');
$('#resume').onclick = () => {
  if (won) {
    load((index + 1) % stages.length);
    cameraCut = true;
    c.focus({ preventScroll: true });
  } else pause();
};
$('#pause').onclick = pause;
$('#echo').onclick = imprint;
$('#restart').onclick = () => {
  load(index);
  c.focus({ preventScroll: true });
};
$('#retry').onclick = () => {
  if (!won && !paused && !movie) reset();
};
$('#undo').onclick = undo;
$('#skip').onclick = () => {
  const goal = Math.max(0, ...echoes.map((x) => x.length - 1));
  while (tick < goal && !won && !paused && !movie) {
    const before = tick;
    tickOnce(0);
    if (tick <= before) break;
  }
  status();
};
$('#zoom').onclick = () => {
  zoomed = !zoomed;
  resizeView();
};
$('#jump').onpointerdown = (e) => {
  if (e.button === 0 && !movie && !paused && !won) {
    e.preventDefault();
    wantsJump = true;
  }
};
$('#jump').onclick = (e) => {
  if (e.detail === 0 && !movie && !paused && !won) wantsJump = true;
};
addEventListener('keydown', (e) => {
  if (
    e.ctrlKey ||
    e.altKey ||
    e.metaKey ||
    e.target.matches('select,input[type="checkbox"],summary')
  )
    return;
  if (movie) {
    if (e.code === 'Escape') {
      e.preventDefault();
      closeFilm();
    } else if (e.code === 'KeyP' && !e.repeat) {
      e.preventDefault();
      watch();
    }
    return;
  }
  if (e.target.matches('input')) return;
  if (!['Space', 'ArrowUp', 'KeyW', 'KeyE', 'KeyR', 'KeyP', 'Escape', 'KeyZ'].includes(e.code))
    return;
  if (e.code === 'Space' && e.target.matches('button:focus-visible')) return;
  e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'KeyP' || e.code === 'Escape') pause();
  else if (!paused && !won) {
    if (e.code === 'KeyE') imprint();
    else if (e.code === 'KeyR') reset();
    else if (e.code === 'KeyZ') undo();
    else wantsJump = true;
  }
});
function suspend() {
  if (movie) setPlayback(false);
  else if (busy && !won && !paused) pause();
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) suspend();
});
addEventListener('blur', suspend);
addEventListener('resize', resizeView);
$('#manual').addEventListener('toggle', () => {
  if ($('#manual').open) suspend();
});
load(0);
resizeView();
let last = performance.now(),
  lag = 0,
  elapsed = 0;
function update(time) {
  const diff = Math.max(0, Math.min(0.09, (time - last) / 1000));
  last = time;
  if (movie) {
    if (rolling) {
      playhead = Math.min(movie.ticks, playhead + diff * 60);
      if (playhead >= movie.ticks) setPlayback(false);
    }
  } else if (!won && !paused) {
    elapsed += diff;
    lag += diff;
    while (lag >= 1 / 60) {
      tickOnce((keys('left') ? 1 : 0) | (keys('right') ? 2 : 0) | (wantsJump ? 4 : 0));
      wantsJump = false;
      lag -= 1 / 60;
    }
  }
  render(elapsed);
  requestAnimationFrame(update);
}
render(0);
ready();
requestAnimationFrame(update);
