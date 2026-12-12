import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';

const remote = process.env.QA_BASE?.replace(/\/$/, '');
async function withPage(run, { fast = false, width = 1100, height = 800, touch = false } = {}) {
  const server = remote ? null : await (await import('../scripts/serve.mjs')).listen();
  const base = remote
    ? remote + '/play/echo-crossing/'
    : 'http://127.0.0.1:' + server.address().port + '/';
  const browser = await chromium.launch({
    channel: process.env.CHANNEL || undefined,
    args: ['--enable-unsafe-swiftshader'],
  });
  try {
    const page = await browser.newPage({
        viewport: { width, height },
        reducedMotion: 'reduce',
        hasTouch: touch,
      }),
      errors = [];
    page.setDefaultTimeout(45000);
    page.on('pageerror', (e) => errors.push(e.message));
    if (fast)
      await page.addInitScript(() => {
        // Advance the RAF clock and thin expensive WebGL draws only in this test.
        // Browser input and game physics/replay logic are unchanged.
        let frame = 0,
          t = performance.now();
        const raf = window.requestAnimationFrame.bind(window);
        window.requestAnimationFrame = (cb) =>
          cb.name.includes('Injected')
            ? raf(cb)
            : setTimeout(() => {
                frame++;
                t += 200;
                cb(t);
              }, 4);
        for (const name of [
          'drawArrays',
          'drawElements',
          'drawArraysInstanced',
          'drawElementsInstanced',
        ]) {
          const fn = WebGL2RenderingContext.prototype[name];
          WebGL2RenderingContext.prototype[name] = function (...args) {
            if (frame < 4 || frame % 24 === 0) return fn.apply(this, args);
          };
        }
      });
    const el = (s) => page.locator(s),
      click = (s) => el(s).click(),
      text = (s) => el(s).innerText();
    const go = async (lang = 'en') => {
      await page.goto(base + '?lang=' + lang, { waitUntil: 'domcontentloaded' });
      await el('body[data-ready=true]').waitFor();
      await page.evaluate(() => document.fonts.ready);
    };
    const file = async (selector) => {
      const [download] = await Promise.all([page.waitForEvent('download'), click(selector)]);
      return { name: download.suggestedFilename(), buffer: await readFile(await download.path()) };
    };
    const check = async () => {
      const result = await page.evaluate(() => {
        const ids = [...document.querySelectorAll('[id]')].map((e) => e.id);
        return [
          document.documentElement.scrollWidth <= innerWidth + 1,
          ids.filter((s, i) => ids.indexOf(s) !== i),
        ];
      });
      assert.deepEqual(result, [true, []]);
    };
    await run({ p: page, el, go, click, text, file, check });
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    server?.closeAllConnections();
    server?.close();
  }
}

import { example } from '../src/film.js';
import { stages, verify } from '../src/world.ts';

test('Watch eight guides and scrub every chapter without writing progress', () =>
  withPage(async ({ p, el, go, click, text, check }) => {
    await go('sk');
    for (let i = 0; i < 8; i++) {
      await el('#level').selectOption(String(i));
      await click('#demo');
      assert.equal(await el('#app').getAttribute('data-state'), 'movie');
      const demo = example(i),
        proof = verify(i, demo);
      assert.equal(Number(await el('#seek').getAttribute('max')), proof.ticks);
      assert.equal(await el('#chapters button').count(), stages[i].pads.length + 1);
      await el('#chapters button').last().click();
      await el('#seek').evaluate((x) => {
        x.value = x.max;
        x.dispatchEvent(new Event('input', { bubbles: true }));
      });
      assert.equal(await el('#transport').getAttribute('data-rolling'), 'false');
      assert.match(await text('#showKeys'), /Cieľ/);
      assert.equal(await el('#marks .held').count(), stages[i].pads.length);
      await click('#toggleFilm');
      assert.equal(await el('#transport').getAttribute('data-rolling'), 'true');
      await p.keyboard.press('Escape');
      assert.equal(await el('#app').getAttribute('data-state'), 'ready');
      assert.equal(await p.evaluate((i) => localStorage.getItem('ib.echo.' + i), i), null);
      await check();
    }
  }));

test('Two touch contacts, automatic switch stop, undo, pause and restart', () =>
  withPage(
    async ({ p, el, go, click, text, check }) => {
      await go('sk');
      const mode = () => el('#app').getAttribute('data-state');
      const cdp = await p.context().newCDPSession(p);
      const points = await Promise.all(
        ['[data-key=right]', '#jump'].map(async (q, id) => {
          const b = await el(q).boundingBox();
          return { id, x: b.x + b.width * 0.5, y: b.y + b.height * 0.5 };
        })
      );
      const down = async (points) =>
        cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points });
      const up = async () =>
        cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await down(points);
      await el('#app[data-state="running"]').waitFor();
      await p.waitForTimeout(145);
      await up();
      await el('#retry').tap();
      await down(points.slice(0, 1));
      await el('#app[data-state="stamp"]').waitFor();
      await p.waitForTimeout(250);
      await up();
      assert.equal(await mode(), 'stamp');
      await el('#echo').tap();
      assert.equal(await el('#app').getAttribute('data-echoes'), '1');
      await el('#app[data-state=open]').waitFor();
      await el('#demo').tap();
      await el('#closeFilm').tap();
      assert.equal(await mode(), 'pause');
      assert.equal(await el('#app').getAttribute('data-echoes'), '1');
      await el('#resume').tap();
      await el('#undo').tap();
      assert.equal(await mode(), 'ready');
      assert.equal(await el('#app').getAttribute('data-echoes'), '0');
      await el('#zoom').tap();
      assert.equal(await el('canvas').getAttribute('width'), '960');
      for (const w of [320, 360, 470, 621, 900, 930, 1150]) {
        await p.setViewportSize({ width: w, height: 820 });
        await check();
      }
      await p.setViewportSize({ width: 840, height: 390 });
      await check();
      await p.waitForFunction(
        () => document.querySelector('#jump').getBoundingClientRect().bottom <= innerHeight + 1
      );
    },
    { touch: true, width: 390 }
  ));

test('Play a full first room using keyboard events, verify, save, import and reject damage', () =>
  withPage(async ({ p, el, go, click, text, file, check }) => {
    // Control the browser clock, never the player state. Advance once per fixed tick.
    await p.addInitScript(() => {
      let handlers = [],
        now = null;
      window.requestAnimationFrame = (cb) => {
        if (now === null) now = performance.now() + 0.25;
        return handlers.push(cb);
      };
      window.testAdvance = () => {
        if (now === null) now = performance.now();
        const waiting = handlers;
        handlers = [];
        now += 1000 / 60;
        for (const run of waiting) run(now);
      };
    });
    await go();
    await p.locator('canvas').focus();
    const play = async (steps) =>
      p.evaluate((steps) => {
        const send = (kind, code) =>
          document
            .querySelector('canvas')
            .dispatchEvent(new KeyboardEvent(kind, { bubbles: true, code }));
        let prev = 0;
        for (const bits of steps) {
          for (const [mask, code] of [
            [1, 'ArrowLeft'],
            [2, 'ArrowRight'],
            [4, 'Space'],
          ]) {
            if ((prev & mask) != (bits & mask)) send(bits & mask ? 'keydown' : 'keyup', code);
          }
          window.testAdvance();
          prev = bits;
        }
        for (const code of ['ArrowLeft', 'ArrowRight', 'Space']) send('keyup', code);
      }, steps);
    const solution = example(0);
    await play(solution[0]);
    assert.equal(await el('#app').getAttribute('data-state'), 'stamp');
    await p.keyboard.press('e');
    await play(solution[1]);
    assert.equal(await el('#app').getAttribute('data-state'), 'won');
    await p.waitForFunction(
      () => /Server verified/.test(document.querySelector('#results').textContent),
      undefined,
      { polling: 100 }
    );
    // Resume ordinary browser animation for Playwright's click and download steps.
    await p.evaluate(() => {
      window.requestAnimationFrame = (fn) => setTimeout(() => fn(performance.now()), 20);
    });
    const saved = await file('#save');
    const record = JSON.parse(saved.buffer);
    assert.equal(record.version, 1);
    assert.equal(record.stage, 0);
    assert.equal(verify(record.stage, record.tapes).echoes, 1);
    await click('#resume');
    await click('summary');
    await el('#file').setInputFiles({
      name: 'run.json',
      mimeType: 'application/json',
      buffer: saved.buffer,
    });
    await el('#app[data-state=movie]').waitFor();
    assert.match(await text('#previewTag'), /First echo/);
    await click('#closeFilm');
    assert.equal(await el('#level').inputValue(), '1');
    await el('#file').setInputFiles({
      name: 'bad.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{"version":1,"stage":0,"tapes":["7"]}'),
    });
    assert.match(await text('.notice-toast'), /Cannot play/);
    await check();
  }));
