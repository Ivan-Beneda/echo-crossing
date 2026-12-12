import test from 'node:test';
import assert from 'node:assert/strict';
import { stages, verify, on, padsAt, finished } from '../src/world.ts';
import { example, film } from '../src/film.js';

for (const [i, level] of stages.entries()) {
  test('the room ' + (i + 1) + ' recording can seek to each switch and the exit', () => {
    const keys = example(i),
      movie = film(i, keys);
    assert.equal(verify(i, keys).ticks, movie.ticks);
    assert.equal(movie.starts.length, level.pads.length + 1);
    assert.deepEqual(movie.at(-10), movie.at(0));
    for (const [leg, t] of movie.starts.entries()) {
      const frame = movie.at(t);
      assert.equal(frame.leg, leg);
      assert.equal(frame.tick, 0);
      assert.equal(frame.ghosts.length, leg);
      for (const ghost of frame.ghosts) assert.ok(level.pads.some((d) => on(ghost.at(-1), d)));
      const end = movie.at(t + frame.total - 1);
      assert.equal(end.tick, frame.total - 1);
      assert.equal(end.leg, leg);
    }
    const last = movie.at(1e8);
    assert.ok(finished(last.player, level, padsAt(level, last.ghosts, last.tick)));
    assert.deepEqual(movie.at(movie.ticks), last);
    assert.throws(() => movie.at(NaN));
    assert.throws(() => film(i, keys.slice(1)));
    assert.throws(() =>
      film(
        i,
        keys.map((t) => t + '8')
      )
    );
    assert.throws(() => film(i, [...keys.slice(0, -1), keys.at(-1) + '0']));
  });
}
test('unknown or non numeric rooms are refused', () => {
  for (const bad of [8, -1, '3', null, 2.4, NaN]) assert.throws(() => example(bad), RangeError);
});
