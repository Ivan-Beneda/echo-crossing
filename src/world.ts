/** Coordinates in the level descriptions are 30-pixel grid units. */
export type Point = [number, number];
export type Block = [number, number, number, number, number?];
type Stage = { spawn: Point; gate: Point; pads: Point[]; blocks: Block[]; name: [string, string] };
export const stages: Stage[] = [
  {
    name: ['Prvá ozvena', 'First echo'],
    spawn: [3, 16],
    gate: [28, 13],
    pads: [[8, 16]],
    blocks: [
      [0, 16, 12, 2],
      [13, 13, 7, 1, 0],
      [22, 13, 10, 5],
    ],
  },
  {
    name: ['Medzi konármi', 'Branching out'],
    spawn: [15, 16],
    gate: [29, 10],
    pads: [[4, 10]],
    blocks: [
      [10, 16, 11, 2],
      [7, 13, 5, 1],
      [1, 10, 5, 1],
      [20, 13, 5, 1, 0],
      [26, 10, 6, 1],
    ],
  },
  {
    name: ['Dva hlasy', 'Two voices'],
    spawn: [3, 16],
    gate: [28, 7],
    pads: [
      [4, 10],
      [18, 13],
    ],
    blocks: [
      [0, 16, 10, 2],
      [7, 13, 5, 1],
      [1, 10, 5, 1],
      [14, 13, 6, 1],
      [21, 10, 5, 1, 0],
      [26, 7, 6, 1, 1],
    ],
  },
  {
    name: ['Vodopád', 'Waterfall'],
    spawn: [28, 16],
    gate: [3, 7],
    pads: [
      [27, 10],
      [16, 7],
    ],
    blocks: [
      [22, 16, 10, 2],
      [19, 13, 5, 1],
      [24, 10, 6, 1],
      [14, 10, 5, 1, 0],
      [13, 7, 5, 1],
      [7, 10, 5, 1, 1],
      [0, 7, 6, 1],
    ],
  },
  {
    name: ['Tri plamene', 'Three flames'],
    spawn: [16, 16],
    gate: [16, 4],
    pads: [
      [3, 10],
      [29, 10],
      [10, 7],
    ],
    blocks: [
      [10, 16, 12, 2],
      [6, 13, 6, 1],
      [1, 10, 5, 1],
      [20, 13, 6, 1],
      [26, 10, 6, 1],
      [7, 7, 5, 1, 0],
      [20, 7, 5, 1, 1],
      [13, 4, 6, 1, 2],
    ],
  },
  {
    name: ['Schodisko', 'Staircase'],
    spawn: [2, 16],
    gate: [3, 4],
    pads: [
      [10, 13],
      [25, 10],
    ],
    blocks: [
      [0, 16, 6, 2],
      [7, 13, 5, 1],
      [13, 10, 6, 1, 0],
      [20, 10, 7, 1],
      [14, 7, 6, 1, 1],
      [8, 7, 5, 1],
      [1, 4, 6, 1],
    ],
  },
  {
    name: ['Posledný most', 'The last bridge'],
    spawn: [15, 16],
    gate: [30, 4],
    pads: [
      [4, 13],
      [12, 7],
      [20, 10],
    ],
    blocks: [
      [10, 16, 11, 2],
      [1, 13, 8, 1],
      [6, 10, 5, 1, 0],
      [11, 7, 5, 1],
      [19, 13, 5, 1],
      [18, 10, 5, 1, 1],
      [23, 7, 4, 1, 2],
      [28, 4, 4, 1],
    ],
  },
  {
    name: ['Návrat k prameňu', 'Return to the spring'],
    spawn: [28, 16],
    gate: [29, 4],
    pads: [
      [18, 13],
      [4, 10],
      [11, 4],
    ],
    blocks: [
      [23, 16, 9, 2],
      [16, 13, 6, 1],
      [10, 13, 5, 1, 0],
      [1, 10, 8, 1],
      [5, 7, 5, 1, 1],
      [10, 4, 5, 1],
      [16, 7, 5, 1, 2],
      [22, 7, 4, 1],
      [27, 4, 5, 1],
    ],
  },
];
export type Body = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ground: boolean;
  face: number;
  coyote: number;
  buffer: number;
};
export function spawn(s: Stage): Body {
  return {
    x: s.spawn[0] * 30,
    y: s.spawn[1] * 30,
    vx: 0,
    vy: 0,
    ground: true,
    face: 1,
    coyote: 5,
    buffer: 0,
  };
}
export const on = (p: Body, d: Point) =>
  Math.abs(p.x - d[0] * 30) < 24 && Math.abs(p.y - d[1] * 30) < 1 && p.ground;
export function padsAt(level: Stage, echoes: Body[][], tick: number) {
  return level.pads.map((d) => echoes.some((path) => on(path[Math.min(tick, path.length - 1)], d)));
}
/** One-way ledges, six ticks of jump buffering and five ticks of coyote time. */
export function step(p: Body, input: number, s: Stage, active: boolean[]): Body {
  const dx = (input & 2 ? 1 : 0) - (input & 1 ? 1 : 0);
  let vx = dx * 4.4,
    vy = p.vy,
    buffer = input & 4 ? 6 : Math.max(0, p.buffer - 1),
    coyote = p.ground ? 5 : Math.max(0, p.coyote - 1);
  if (coyote && buffer) {
    vy = -11.6;
    buffer = 0;
    coyote = 0;
  }
  const x = Math.min(949, Math.max(11, p.x + vx));
  vy = Math.min(18, vy + 0.52);
  let y = p.y + vy,
    ground = false;
  if (vy >= 0)
    for (const [bx, by, bw, , lock] of s.blocks) {
      if (lock !== undefined && !active[lock]) continue;
      const floor = by * 30;
      if (p.y <= floor && y >= floor && x + 8 > bx * 30 && x - 8 < (bx + bw) * 30) {
        ground = true;
        y = floor;
        vy = 0;
      }
    }
  return { x, y, vx, vy, ground, face: dx || p.face, buffer, coyote };
}
export function finished(body: Body, s: Stage, pads: boolean[]) {
  return pads.every(Boolean) && on(body, s.gate);
}
export const maxTicks = 60 * 35;
/** Replay format is ASCII 0..7, one three-bit direction/jump sample per tick. */
export function verify(stage: number, tapes: string[]) {
  const level = stages[stage];
  if (
    !Number.isInteger(stage) ||
    !level ||
    !Array.isArray(tapes) ||
    tapes.length !== level.pads.length + 1
  )
    throw Error('stage');
  const ghosts: Body[][] = [];
  let time = 0;
  for (const [i, tape] of tapes.entries()) {
    if (typeof tape !== 'string' || !tape.length || tape.length > maxTicks || /[^0-7]/.test(tape))
      throw Error('input');
    const path = [spawn(level)];
    time += tape.length;
    for (let j = 0; j < tape.length; j++) {
      const active = padsAt(level, ghosts, j);
      const next = step(path[j], Number(tape[j]), level, active);
      if (next.y > 600) throw Error('fall');
      const win = finished(next, level, padsAt(level, ghosts, j + 1));
      if (win !== (i === tapes.length - 1 && j === tape.length - 1)) throw Error('finish');
      path.push(next);
    }
    if (i !== tapes.length - 1) {
      const end = path[path.length - 1];
      const pad = level.pads.findIndex((d) => on(end, d));
      if (pad < 0 || ghosts.some((g) => on(g[g.length - 1], level.pads[pad]))) throw Error('plate');
      ghosts.push(path);
    }
  }
  return { ticks: time, echoes: ghosts.length };
}
