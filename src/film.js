import { stages, spawn, step, padsAt, finished, verify, maxTicks } from './world.ts';

// An example route is expressed as short walks and jumps toward grid
// coordinates. It plays through the same simulation as keyboard input.
const solutions = [
  ['8', '11 j15 19 j24 28'],
  ['11 j9 8 j4', '20 j23 24 j28 29'],
  ['8 j9 8 j4', '8 j10 11 j15 18', '8 j10 11 j15 19 j23 25 j28'],
  ['23 j21 23 j27', '23 j21 20 j16 j16', '23 j21 20 j16 14 j10 8 j4 3'],
  ['11 j8 7 j3', '21 j24 25 j29', '11 j8 7 j4 5 j9 10', '11 j8 7 j4 5 j9 11 j15 16'],
  ['5 j9 10', '5 j9 11 j15 18 j22 25', '5 j9 11 j15 16 j16 15 j11 9 j5 3'],
  ['11 j7 4', '11 j7 j9 10 j13 12', '19 j21 j20', '19 j21 j20 22 j25 26 j30'],
  [
    '24 j20 18',
    '24 j20 17 j13 11 j7 4',
    '24 j20 17 j13 11 j7 j8 9 j12 11',
    '24 j20 17 j13 11 j7 j8 9 j12 14 j19 20 j24 25 j29',
  ],
];

export function example(index) {
  const s = stages[index];
  if (!Number.isInteger(index) || !s) throw RangeError('stage');
  const tapes = [],
    ghosts = [];
  for (const leg of solutions[index]) {
    const path = [spawn(s)];
    let p = path[0],
      tape = '',
      done = false;
    const move = (bits) => {
      p = step(p, bits, s, padsAt(s, ghosts, tape.length));
      path.push(p);
      tape += bits;
      if (p.y > 600 || tape.length > maxTicks) throw Error('guide');
      done = finished(p, s, padsAt(s, ghosts, tape.length));
    };
    for (let i = 1; i < (ghosts.at(-1)?.length || 0); i++) move(0);
    for (const cue of leg.split(' ')) {
      const jump = cue.startsWith('j'),
        aim = Number(cue.replace('j', '')) * 30;
      for (let n = 0; n < 130 && !done; n++) {
        const dx = aim - p.x;
        const horizontal = Math.abs(dx) <= 2.2 ? 0 : dx > 0 ? 2 : 1;
        move(horizontal | (jump && n === 0 ? 4 : 0));
        if (p.ground && Math.abs(p.x - aim) <= 2.2) break;
      }
      if (done) break;
    }
    tapes.push(tape);
    ghosts.push(path);
  }
  return tapes;
}

// Render only validated histories. Prefix sums keep seeking independent of
// the number of frames. A chapter ends at the recorded switch or the gate.
export function film(stage, tapes) {
  const result = verify(stage, tapes);
  const room = stages[stage],
    paths = [],
    starts = [];
  let elapsed = 0;
  for (const tape of tapes) {
    const path = [spawn(room)];
    starts.push(elapsed);
    for (let t = 0; t < tape.length; t++) {
      path.push(step(path[t], Number(tape[t]), room, padsAt(room, paths, t)));
    }
    paths.push(path);
    elapsed += tape.length;
  }
  return {
    stage,
    ticks: result.ticks,
    starts,
    at(value) {
      if (!Number.isFinite(value)) throw Error('time');
      const t = Math.max(0, Math.min(result.ticks, Math.floor(value)));
      let leg = 0;
      while (leg + 1 < starts.length && t >= starts[leg + 1]) leg++;
      const moment = t - starts[leg];
      return {
        leg,
        tick: moment,
        player: paths[leg][moment],
        ghosts: paths.slice(0, leg),
        input: Number(tapes[leg][moment] || 0),
        total: tapes[leg].length,
        trail: paths[leg],
      };
    },
  };
}
