# Echo Crossing

A time-loop platformer in eight rooms. Work with recordings of your past runs to bridge the gaps and reach the gate.

[Open the demo](https://ivan-beneda.vezen.chatgpt.site/?p=echo-crossing&lang=en) · [Slovenská verzia](https://ivan-beneda.vezen.chatgpt.site/?p=echo-crossing) · [Portfolio source](https://github.com/Ivan-Beneda/portfolio)

![A time-loop platformer with recorded companions](docs/preview.webp)

## Try it

1. Move with A/D or the horizontal arrows. Jump with **Space**, **W** or **↑**.
2. Stand on a free switch and press **E** to record an echo. The recording now retraces your route and holds the switch.
3. Cross the new platform. Combine multiple recordings in the later rooms. Use **R** to retry the current attempt and **P** to pause. Touch controls are included.

Try **Demo** in the last room. Pause it and switch between the three echoes to see which platform each one holds. Download a win to JSON and reopen it from **How to play**. The [controls and replay guide](docs/replays.md) covers small screens, assisted stops, undo and the file format.

## How it works

- `src/world.ts` separates fixed-step movement, collision handling, switch activation and replay validation from the renderer.
- `src/art.js` draws the layered city, water, masonry and character animation in Canvas 2D.
- `src/main.js` manages recordings, progress, keyboard and touch input.
- `src/film.js` validates histories, builds the chapter timeline and generates all eight examples from movement cues.
- The tests replay solutions through every room and reject invalid exits. See [browser checks](docs/replays.md#reproducible-checks) to test a complete win in Edge or Chromium.

## Run locally

Use Node.js 24 or newer. From the repository root run

```sh
npm ci
npm run check
npm test
npm start
```

Open [English](http://127.0.0.1:4173/) or [Slovak](http://127.0.0.1:4173/?lang=sk). Set `PORT` to choose another local port. Run `npm run build` for the static client in `dist/`.

## Verification service

The local server accepts JSON at `POST /api/lab`. The portfolio mounts the same handler at `POST /api/echo`. The handler receives a room index and the recordings (`stage`, `tapes`) and recomputes the result from the level rules. Requests over 32 KiB are rejected. The handler keeps no account, database or replay archive. Static-only hosting leaves the client functional without server confirmation.

## Scope

The eight layouts are handcrafted. A run can be validated for consistency, but a replay cannot establish the identity of the player. Progress is local to the current browser.

The title uses [Bitter](https://github.com/solmatas/BitterPro) by the Bitter Project Authors, bundled locally with its SIL Open Font License 1.1.

Part of Ivan Beneda’s December 2026 portfolio, developed with AI assistance.
