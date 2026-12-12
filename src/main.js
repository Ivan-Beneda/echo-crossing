import { $, t, read, store, toast, listenKeys, ready, sound } from './ui.js';
import { stages, step, spawn, padsAt, finished, on, maxTicks, verify } from './world.ts';
import { background, platform, actor, plate, gate } from './art.js';
import './style.css';
const audio = sound();
$('#app').innerHTML = `
<div class="bar row"><select id="level" aria-label="${t('Úroveň', 'Level')}">${stages.map(({ name }, i) => '<option value="' + i + '">' + (i + 1) + ' · ' + t(...name) + '</option>').join('')}</select>
<span id="count"></span><span id="clock" class="mono push">35.0 s</span><button id="sfx">${t('Zvuk', 'Sound')}</button><button id="pause"></button></div>
<div class="view"><canvas tabindex="0" aria-label="Echo Crossing" width="960" height="540"></canvas>
<section id="summary" hidden><h1></h1><p id="results"></p><button class="primary" id="resume"></button></section></div>
<div class="control row">
<button data-key="left" aria-label="${t('Vľavo', 'Left')}">←</button><button data-key="right" aria-label="${t('Vpravo', 'Right')}">→</button><button id="jump">${t('Skok', 'Jump')} ↑</button><button id="echo" class="primary">${t('Ozvena', 'Echo')} · E</button>
<button id="skip">${t('Preskočiť čakanie', 'Skip wait')}</button>
<button id="retry" class="push">${t('Pokus', 'Retry')} · R</button><button id="undo">${t('Späť', 'Undo')}</button>
<button id="restart">${t('Odznova', 'Reset')}</button></div>
<div class="guide"><b id="task" role="status"></b><span id="best"></span>
<p>${t('Použi šípky alebo A, D a medzerník. Skoč na spínač a stlač E. Ozvena zopakuje tvoj pohyb a zostane na spínači. Priveď ďalšie ozveny na ostatné spínače a vojdite do otvorenej brány. R zopakuje iba posledný pokus.', 'Move with arrows or A and D. Space jumps. Stand on a switch and press E. Your echo repeats your movements and stays on the switch. Cover every switch with an echo, then enter the open gate. R retries only the current run.')}</p></div>`;
const c = $('canvas'),
  ctx = c.getContext('2d', { alpha: false });
ctx.imageSmoothingEnabled = false;
const keys = listenKeys({ KeyA: 'left', KeyD: 'right', ArrowLeft: 'left', ArrowRight: 'right' });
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
function activePad() {
  return level.pads.findIndex((d) => on(player, d) && echoes.every((p) => !on(p[p.length - 1], d)));
}
function status() {
  const active = padsAt(level, echoes, tick);
  $('#count').textContent = t('Ozveny ', 'Echoes ') + echoes.length + ' / ' + level.pads.length;
  $('#clock').textContent = ((maxTicks - tick) / 60).toFixed(1) + ' s';
  $('#clock').classList.toggle('low', maxTicks - tick <= 300);
  $('#echo').disabled = activePad() < 0 || paused || won;
  $('#undo').disabled = !echoes.length || paused || won;
  $('#skip').hidden = won || !echoes.some((path) => path.length > tick + 1);
  $('#skip').disabled = paused;
  $('#pause').disabled = won;
  $('#pause').textContent = paused ? t('Pokračovať', 'Resume') : t('Pauza', 'Pause');
  $('#task').textContent = won
    ? t('Prechod otvorený.', 'Passage cleared.')
    : activePad() >= 0
      ? t('Stlač E a vytvor ozvenu.', 'Press E to record this echo.')
      : active.every(Boolean)
        ? t('Brána je otvorená. Vstúp do nej.', 'Gate open. Walk through it.')
        : echoes.length === level.pads.length
          ? t('Počkaj, kým ozveny dôjdu na spínače.', 'Let the echoes reach their switches.')
          : t('Dostaň sa na voľný spínač.', 'Reach an unused switch.');
  const best = read('echo.' + index, 0);
  $('#best').textContent = best
    ? t('Osobný rekord ', 'Personal best ') + (best / 60).toFixed(2) + ' s'
    : '';
}
function reset() {
  ++revision;
  tick = 0;
  player = spawn(level);
  track = [player];
  tape = '';
  paused = won = wantsJump = false;
  busy = !!echoes.length;
  $('#summary').hidden = true;
  status();
}
function load(i) {
  index = i;
  level = stages[i];
  $('#level').value = i;
  echoes = [];
  tapes = [];
  reset();
}
function imprint() {
  if (won || paused || activePad() < 0 || !tape.length) return;
  tapes.push(tape);
  echoes.push(track);
  audio.play(500, 0.35, 'sine', 920);
  reset();
}
function pause() {
  if (won) return;
  paused = !paused;
  $('#summary').hidden = !paused;
  if (paused) {
    $('h1').textContent = t('Pauza', 'Paused');
    $('#results').textContent = t('Ozveny aj čas stoja.', 'Your echoes and the clock are frozen.');
    $('#resume').textContent = t('Pokračovať', 'Resume');
  }
  status();
}
async function end() {
  won = true;
  const id = ++revision;
  const inputs = [...tapes, tape];
  const record = verify(index, inputs).ticks;
  const best = read('echo.' + index, 0);
  if (!best || best > record) store('echo.' + index, record);
  status();
  audio.play(570, 0.6, 'sine', 1240);
  $('#summary').hidden = false;
  $('h1').textContent = t('Brána prejdená', 'Gate crossed');
  $('#resume').textContent =
    index === stages.length - 1 ? t('Od začiatku', 'Start over') : t('Ďalšia úroveň', 'Next level');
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
  busy = true;
  const state = padsAt(level, echoes, tick);
  if (bits & 4 && (player.ground || player.coyote)) audio.play(250, 0.14, 'triangle', 540);
  player = step(player, bits, level, state);
  tick++;
  track.push(player);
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
function render(time) {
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
  for (const path of echoes) {
    const g = path[Math.min(tick, path.length - 1)];
    actor(ctx, g.x, g.y, tick >= path.length ? 0 : g.vx, g.vy, time, g.face, true);
  }
  actor(ctx, player.x, player.y, player.vx, player.vy, time, player.face);
}
$('#level').onchange = (e) => load(+e.target.value);
$('#sfx').onclick = () => $('#sfx').setAttribute('aria-pressed', String(audio.toggle()));
$('#resume').onclick = () => (won ? load((index + 1) % stages.length) : pause());
$('#pause').onclick = pause;
$('#echo').onclick = imprint;
$('#restart').onclick = () => load(index);
$('#retry').onclick = reset;
$('#undo').onclick = () => {
  tapes.pop();
  echoes.pop();
  reset();
};
$('#skip').onclick = () => {
  const goal = Math.max(0, ...echoes.map((x) => x.length - 1));
  while (tick < goal && !won && !paused) {
    const old = tick;
    tickOnce(0);
    if (tick <= old) break;
  }
  status();
};
$('#jump').onclick = () => {
  if (!paused && !won) wantsJump = true;
};
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey || e.target.tagName === 'SELECT') return;
  if (['Space', 'ArrowUp', 'KeyW', 'KeyE', 'KeyR', 'KeyP'].includes(e.code)) {
    if (e.code === 'Space' && e.target.tagName === 'BUTTON' && e.target.matches(':focus-visible'))
      return;
    e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'KeyE') imprint();
    else if (e.code === 'KeyR') reset();
    else if (e.code === 'KeyP') pause();
    else if (!paused && !won) wantsJump = true;
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && busy && !won && !paused) pause();
});
load(0);
let last = performance.now(),
  lag = 0,
  elapsed = 0;
function update(time) {
  const diff = Math.min(0.09, (time - last) / 1000);
  last = time;
  if (!won && !paused) {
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
ready();
requestAnimationFrame(update);
