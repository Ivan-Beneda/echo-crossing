import test from 'node:test';
import assert from 'node:assert/strict';
import { stages, step, spawn, padsAt, verify, finished, on } from '../src/world.ts';
import { handle } from '../src/api.ts';
// A control script uses the same discrete input bits as a human. It cannot teleport.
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
function run(index) {
  const s = stages[index],
    ghosts = [],
    tapes = [];
  for (const text of solutions[index]) {
    const path = [spawn(s)];
    let p = path[0],
      tape = '',
      done = false;
    for (let i = 1; i < (ghosts.at(-1)?.length ?? 0); i++) {
      p = step(p, 0, s, padsAt(s, ghosts, tape.length));
      path.push(p);
      tape += '0';
    }
    for (const cmd of text.split(' ')) {
      const jump = cmd.startsWith('j'),
        goal = Number(cmd.replace('j', '')) * 30;
      for (let i = 0; i < 130; i++) {
        const input = (i === 0 && jump ? 4 : 0) | (p.x < goal - 2.2 ? 2 : p.x > goal + 2.2 ? 1 : 0);
        p = step(p, input, s, padsAt(s, ghosts, tape.length));
        path.push(p);
        tape += input;
        assert.ok(p.y < 600, 'fall on ' + cmd + ' in ' + text);
        if (finished(p, s, padsAt(s, ghosts, tape.length))) {
          done = true;
          break;
        }
        if (Math.abs(p.x - goal) <= 2.2 && p.ground) break;
      }
      if (done) break;
    }
    if (ghosts.length < s.pads.length)
      assert.ok(
        s.pads.some((d) => on(p, d)),
        'missed plate ' + text + ' ' + JSON.stringify(p)
      );
    else assert.ok(done, 'exit ' + text + ' ' + JSON.stringify(p));
    ghosts.push(path);
    tapes.push(tape);
  }
  return tapes;
}
for (let i = 0; i < stages.length; i++)
  test('campaign level ' + (i + 1) + ' has an input-only solution', () => {
    const tapes = run(i);
    assert.deepEqual(handle({ stage: i, tapes }), {
      ticks: tapes.join('').length,
      echoes: stages[i].pads.length,
    });
    assert.throws(() => verify(i, [...tapes.slice(0, -1), tapes.at(-1) + '0']));
  });
test('invalid submissions and unearned exits are rejected', () => {
  for (const tapes of [[], ['0', '0'], ['x', '1'], ['1'.repeat(3000), '0'], ['2'.repeat(300), '1']])
    assert.throws(() => verify(0, tapes));
  assert.throws(() => handle({ stage: 0, tapes: ['0', '0'], ticks: 0 }));
});
test('recorded actors stay on the final plate', () => {
  const s = stages[0];
  const g = [spawn(s), { ...spawn(s), x: 240 }];
  assert.deepEqual(padsAt(s, [g], 0), [false]);
  assert.deepEqual(padsAt(s, [g], 300), [true]);
});
