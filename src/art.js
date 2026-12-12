// Echo Crossing — two world units per art pixel.
// The expensive landscape and masonry passes are deterministic and cached.
// No assets, network or font loading are needed.
const W = 480,
  H = 270;
const scenes = new Map();
const ledges = new Map();
const halos = new Map();

function surface(w, h) {
  const canvas =
    typeof OffscreenCanvas === 'function'
      ? new OffscreenCanvas(w, h)
      : document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas.getContext('2d');
}

function cache(collection, key, build, max) {
  if (!collection.has(key)) {
    if (collection.size >= max) collection.delete(collection.keys().next().value);
    collection.set(key, build());
  }
  return collection.get(key);
}

// All terrain uses a private PRNG so drawing can't disturb the simulation.
function random(seed) {
  let n = seed >>> 0;
  return (a, b) => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return a + Math.floor((b + 1 - a) * (n / 4294967296));
  };
}

function box(g, color, x, y, w = 1, h = 1) {
  g.fillStyle = color;
  g.fillRect(Math.round(x), Math.round(y), w, h);
}

function oval(g, color, x, y, rx, ry) {
  for (let dy = -ry; dy <= ry; dy++) {
    const d = Math.round(rx * Math.sqrt(1 - (dy / ry) ** 2));
    box(g, color, x - d, y + dy, 2 * d + 1);
  }
}

function glow(g, color, x, y, radius, strength) {
  const tile = cache(
    halos,
    color + radius,
    () => {
      const m = surface(radius * 2, radius * 2);
      const r = m.createRadialGradient(radius, radius, 0, radius, radius, radius);
      r.addColorStop(0, color);
      r.addColorStop(0.4, color + '64');
      r.addColorStop(1, color + '00');
      box(m, r, 0, 0, 2 * radius, 2 * radius);
      return m.canvas;
    },
    32
  );
  const a = g.globalAlpha;
  g.globalAlpha = a * strength;
  g.drawImage(tile, Math.round(x) - radius, Math.round(y) - radius);
  g.globalAlpha = a;
}

function grad(g, y, y2, colors) {
  const gradient = g.createLinearGradient(0, y, 0, y2);
  colors.forEach((v, i) => gradient.addColorStop(i / (colors.length - 1), v));
  return gradient;
}

function star(g, color, x, y, r = 1) {
  box(g, color, x, y - r, 1, 2 * r + 1);
  box(g, color, x - r, y, 2 * r + 1);
}

const palettes = [
  // Top of sky, zenith, horizon, moonlight, clouds, ridge, moss.
  ['#10113c', '#443078', '#f077a0', '#fff1be', '#905390', '#42386d', '#69f9ba'],
  ['#0c173e', '#214c77', '#65c9c4', '#d2fffa', '#478eb0', '#334b77', '#73eafa'],
  ['#251443', '#68336a', '#ffb272', '#ffe8ad', '#bf536c', '#673968', '#ffc87a'],
  ['#100f37', '#382579', '#9187ed', '#c4fafa', '#6852a7', '#423576', '#bbadff'],
];
const palette = (i) => palettes[(i >>> 0) % palettes.length];

function sky(g, rng, stage, sparkles) {
  const [night, blue, dawn, moon, cloud, rock] = palette(stage);
  box(g, grad(g, 0, 137, [night, blue, dawn]), 0, 0, W, H);
  const mx = [298, 173, 260, 203][stage % 4],
    my = 51 + rng(-8, 5);
  for (let i = 0; i < 204; i++) {
    const x = rng(4, W - 4),
      y = rng(0, 112);
    if (Math.hypot(x - mx, y - my) < 27) continue;
    const light = rng(0, 5);
    box(
      g,
      ['#ae97df70', '#a99cfd99', '#f7baff66', '#e6dbffb5', '#accaf7b1', '#fff9da'][light],
      x,
      y
    );
    if (light === 5 && rng(0, 1)) sparkles.push({ x, y });
  }
  glow(g, moon, mx, my, 102, 0.26);
  glow(g, moon, mx, my, 36, 0.34);
  const phase = stage % 4;
  const lunar = surface(48, 48);
  oval(lunar, moon, 24, 24, 20, 20);
  for (let j = 0; j < 17; j++) {
    const x = rng(9, 39),
      y = rng(8, 39);
    if (Math.hypot(x - 24, y - 24) < 16) oval(lunar, '#71487717', x, y, rng(1, 4), rng(1, 3));
  }
  if (phase === 1 || phase === 3) {
    lunar.globalCompositeOperation = 'destination-out';
    oval(lunar, '#fff', phase === 1 ? 32 : 16, 16, 19, 19);
  }
  g.drawImage(lunar.canvas, mx - 24, my - 24);
  for (let i = 0; i < 32; i++) {
    const x = rng(0, W),
      y = rng(30, 116),
      size = rng(5, 28);
    if (y < 62 && Math.abs(x - mx) < 42) continue;
    g.globalAlpha = y > 68 ? 0.49 : 0.32;
    for (let j = 0; j < 6; j++) {
      const px = x + rng(-size, size),
        d = rng(0, 6),
        len = rng(4, 24);
      box(g, cloud, px, y + d, len, rng(1, 3));
      if (j === 5) box(g, moon, px + 2, y + d + 2, len - 2);
    }
  }
  g.globalAlpha = 1;

  for (let layer = 0; layer < 2; layer++) {
    let line = 96 + 18 * layer;
    g.globalAlpha = 0.44 + 0.34 * layer;
    for (let x = -2; x < W;) {
      const dx = rng(2, 5);
      const target = 102 + 27 * layer + 8 * Math.cos(x * 0.057 + stage) - Math.abs(x - mx) * 0.085;
      line += (target - line) * 0.09 + rng(-4, 4);
      const y = Math.floor(line);
      box(g, rock, x, y, dx, H - y);
      if (rng(1, 4) === 1) {
        const height = rng(10, 36);
        box(g, rock, x, y - height, dx + 2, height + 5);
        box(g, rock, x + 1, y - height - 4, dx - 1, 5);
        if (rng(1, 4) === 1) box(g, moon, x + 2, y - height + 2, 1, 2);
      }
      x += dx;
    }
  }
  g.globalAlpha = 1;
}

function aqueduct(g, rng, x, y, count, span, shade, cap, windowLight) {
  const r = span / 2 - 5;
  for (let i = 0; i < count; i++) {
    const left = x + i * span;
    box(g, shade, left, y, span, 6);
    box(g, shade, left, y - 4, span, 1);
    for (let k = 1; k < span; k += 6) box(g, shade, left + k, y - 4, 1, 4);
    box(g, cap, left, y - 1, span, 1);
    for (let j = 0; j < span; j++) {
      const a = j - span / 2;
      const length = Math.abs(a) < r ? 6 + Math.round(r - Math.sqrt(r * r - a * a)) : 220 - y;
      box(g, shade, left + j, y, 1, length);
    }
    const ledge = Math.round(y + r + 3);
    box(g, shade, left - 7, ledge, 15, 5);
    box(g, cap, left - 6, ledge, 13);
    for (let j = 0; j < 5; j++) {
      box(g, shade, left + rng(1, span - 5), y + 3, 1, rng(2, 12));
    }
    if (i % 3 === 1) {
      box(g, shade, left - 5, y - 14, 11, 16);
      box(g, shade, left - 7, y - 16, 15, 3);
      box(g, shade, left - 2, y - 22, 5, 6);
      box(g, cap, left - 5, y - 13, 2, 10);
      box(g, windowLight, left, y - 10, 2, 5);
      glow(g, windowLight, left + 1, y - 8, 8, 0.35);
    }
  }
}

function temple(g, rng, x, y, scale, color, edge, light) {
  const draw = (col, a, b, w, h) => box(g, col, x + a * scale, y + b * scale, w * scale, h * scale);
  draw(color, -13, -2, 26, 6);
  draw(edge, -13, -2, 26, 1);
  draw(color, -10, -6, 20, 5);
  draw(edge, -10, -6, 20, 1);
  for (const i of [-8, -3, 2, 7]) {
    draw(color, i, -18, 2, 12);
    draw(edge, i, -17, 1, 7);
  }
  for (let i = 0; i <= 4; i++) draw(color, -11 + 2 * i, -20 - i, 22 - 4 * i, 2);
  draw(edge, -11, -20, 22, 1);
  draw(color, -3, -27, 6, 4);
  draw(color, -1, -31, 2, 5);
  draw(light, 0, -34, 1, 2);
  for (let i = 0; i < 8; i++) draw(color, rng(-10, 10), -20, 1, rng(1, 5));
}

function island(g, rng, x, y, width, shade, tint) {
  const half = width / 2;
  for (let i = -half; i < half;) {
    const dx = rng(3, 7);
    const h = Math.floor((1 - Math.abs(i / half)) * 33 + rng(8, 17));
    const offset = rng(0, 3);
    box(g, shade, x + i, y + offset, dx, h);
    box(g, tint, x + i, y + offset, dx, rng(1, 5));
    if (rng(0, 2) === 0) box(g, tint, x + i, y + offset, 1, h - 10);
    i += dx;
  }
  box(g, shade, x - half, y - 1, width + 1, 5);
  box(g, tint, x - half, y - 2, width + 1, 2);
}

function cascade(g, rng, x, y, w, fy, falls) {
  falls.push({ x, y, w, fy });
  box(g, grad(g, y, fy, ['#b2f6ffaf', '#54bde986', '#6c93d529']), x, y, w, fy - y);
  for (let i = 0; i < w; i++) {
    box(g, rng(0, 1) ? '#0956b753' : '#9eefff66', x + i, y, 1, rng(4, fy - y));
  }
  box(g, '#8ddeedcd', x - 1, y - 1, w + 2, 2);
  for (let i = 0; i < 6; i++) {
    const dx = rng(-10, w + 10);
    oval(g, '#699fe945', x + dx, fy - 1, rng(5, 13), rng(2, 6));
  }
  glow(g, '#67eeff', x + w / 2, fy, 35, 0.29);
}

function lake(g, rng, stage, falls) {
  const [, , , moon] = palette(stage);
  box(g, grad(g, 159, 260, ['#21234b00', '#2c4b73', '#221f47']), 0, 159, W, 111);
  box(g, grad(g, 201, 269, ['#397497', '#172751', '#121433']), 0, 201, W, 69);
  const mirror = [298, 173, 260, 203][stage % 4];
  for (let i = 0; i < 270; i++) {
    const x = rng(0, W),
      y = rng(201, 262),
      w = rng(3, 27);
    const col =
      Math.abs(x - mirror) < rng(12, 41) && y < 250
        ? moon + '45'
        : rng(0, 1)
          ? '#73e0f520'
          : '#15184142';
    box(g, col, x, y, w);
  }
  for (let i = 0; i < 4; i++) {
    const x = [92, 161, 331, 405][i] + rng(-14, 12);
    const y = rng(118, 148);
    const w = i % 2 ? 32 : 48;
    island(g, rng, x, y, w, '#202146', '#32396b');
    if (i === 0 || i === 3) temple(g, rng, x, y, 1, '#22234d', '#433968', moon);
    else {
      box(g, '#22234d', x - 4, y - 19, 9, 18);
      box(g, '#313b64', x - 4, y - 19, 2, 17);
      box(g, '#22234d', x - 6, y - 23, 13, 4);
      box(g, '#565782', x - 6, y - 23, 13);
      star(g, moon, x, y - 29, 2);
      glow(g, moon, x, y - 29, 11, 0.36);
    }
    const dx = x + (i < 2 ? 5 : -13);
    cascade(g, rng, dx, y + 1, rng(6, 11), 201, falls);
    if (i === 0 || i === 3) cascade(g, rng, dx - 5, y + 1, 3, 202, falls);
    const vineRng = random(3799 + stage * 960 + x);
    for (let k = 0; k < 8; k++) {
      const px = x + vineRng(-w / 2 + 2, w / 2 - 2);
      if (px < dx - 1 || px > dx + 10)
        vine(g, vineRng, px, y + 1, vineRng(4, 17), '#292e5c', '#32537c', null);
    }
    for (let u = 0; u < 8; u++) {
      const cx = x + vineRng(-w / 2, w / 2);
      const cy = y - vineRng(2, 7);
      box(g, '#304f73', cx, cy, vineRng(1, 2), y - cy - 1);
      box(g, '#438295', cx - 1, cy, 2, 1);
    }
    box(g, '#66c4e073', dx - 4, 202, w / 2 + 12);
    box(g, '#91e5f695', dx, 203, w / 2 + 8);
  }
}

function vine(g, rng, x, y, length, color, leaf, tip) {
  let a = x;
  for (let d = 0; d < length; d++) {
    if (rng(0, 6) === 0) a += rng(-1, 1);
    box(g, color, a, y + d);
    if (d % 5 === 0 && rng(0, 1)) {
      const dir = rng(0, 1) ? 1 : -1;
      box(g, leaf, a + dir, y + d);
      box(g, leaf, a + 2 * dir, y + d + 1);
      box(g, leaf, a + 2 * dir, y + d + 2);
    }
  }
  if (tip) {
    glow(g, tip, a, y + length, 8, 0.35);
    box(g, tip, a - 1, y + length, 3, 3);
    box(g, '#fffada', a, y + length + 1, 1, 3);
  }
}

function frond(g, rng, x, y, depth, highlight, shade) {
  for (let j = 0; j < 5; j++) {
    const ex = x + rng(-8, 8),
      ey = y + rng(-4, 3),
      r = rng(3, 8);
    oval(g, depth, ex, ey, r, rng(3, 7));
    box(g, shade, ex - r, ey, rng(2, 7), 2);
    for (let i = 0; i < 5; i++) {
      const px = ex + rng(-r, r),
        py = ey + rng(-3, 4);
      box(g, i % 4 === 0 ? highlight : shade, px, py, rng(1, 3));
      box(g, depth, px + 1, py + 1);
    }
  }
}

function trees(g, rng, stage, flipped) {
  const jade = palette(stage)[6];
  g.save();
  if (flipped) {
    g.translate(W, 0);
    g.scale(-1, 1);
  }
  // Strong negative space beneath a curved vault of leaves.
  const extent = rng(89, 143);
  const trunk = '#0c1027',
    tree = '#14173a',
    lit = '#283062';
  for (const [width, offset] of [
    [13, 37],
    [16, 8],
    [23, 19],
  ]) {
    let v = 0;
    for (let y = 0; y < 267; y++) {
      if (y % 5 === 0) v = Math.max(-3, Math.min(3, v + rng(-1, 1)));
      const x = offset + v + Math.round(7 * Math.sin(y * 0.036 + offset));
      const w = width + (y < 51 ? 12 : 0);
      box(g, offset === 37 ? '#1b2147' : trunk, x - w, y, w + 2);
      box(g, offset === 37 ? lit : tree, x, y, 3);
      if (y % 5 === 0) {
        box(g, lit, x + 1, y, 1, rng(1, 3));
        box(g, tree, x + rng(-w, -3), y, 2, rng(1, 6));
      }
    }
  }
  function branch(x, y, w, bend, size) {
    for (let i = 0; i < w; i++) {
      const top = y - Math.round(bend * (1 - (1 - i / w) ** 2));
      const thick = Math.ceil(size * (1 - i / w));
      box(g, trunk, x + i, top, 1, thick);
      box(g, lit, x + i, top);
      if (i % 5 === 0 && rng(0, 1))
        box(g, tree, x + i, top + 1, 1, Math.max(1, Math.round(thick * 0.55)));
    }
  }
  branch(20, 88, extent - 10, 63, 20);
  branch(43, 64, 61, 19, 6);
  branch(56, 60, 27, 42, 6);
  branch(14, 86, 32, -31, 6);
  branch(11, 132, 54, 24, 17);
  branch(15, 215, 67, 48, 20);
  for (let i = 0; i < 10; i++) {
    const x = rng(31, extent);
    vine(g, rng, x, 12, rng(21, 85), tree, lit, rng(0, 3) === 1 ? jade : null);
  }
  for (let i = 0; i <= extent + 18; i += 6) {
    const edge = Math.floor(39 * (1 - i / (extent + 16))) + rng(-3, 6);
    box(g, tree, i, -8, 8, Math.max(0, edge + 8));
    frond(g, rng, i, edge, tree, '#336284', lit);
    if (i < extent - 15 && i % 18 === 0)
      vine(g, rng, i, edge, rng(8, 38), trunk, '#284464', rng(0, 2) ? null : jade);
  }
  for (let i = 0; i < extent - 10; i += 8) {
    const y = Math.floor(20 * (1 - i / extent));
    frond(g, rng, i, y - 5, trunk, lit, tree);
  }
  const crown = random(192821 + stage + (flipped ? 124 : 702));
  for (let i = 0; i < 33; i++) {
    const x = crown(31, extent);
    const y = Math.floor(88 - 63 * (1 - (1 - (x - 20) / (extent - 10)) ** 2));
    frond(g, crown, x, y - 6, '#101532', '#215779', '#1c3058');
  }
  for (const [x, y] of [
    [7, 113],
    [28, 111],
    [47, 108],
    [12, 169],
    [63, 164],
  ]) {
    frond(g, crown, x - 6, y + 5, '#101532', '#215779', '#1c3058');
    frond(g, crown, x + 10, y - 2, '#101532', '#215779', '#1c3058');
    frond(g, rng, x, y, '#101532', '#215779', '#1c3058');
    vine(g, rng, x + 4, y, rng(7, 24), tree, lit, jade);
  }
  for (let x = 0; x < 130; x += 2) {
    const y = 181 + Math.round(x * 0.63) + rng(-2, 3);
    box(g, trunk, x, y, 2, 100);
    box(g, tree, x, y, 2, 11);
    if (x % 12 === 0) frond(g, rng, x, y - 1, '#111936', '#275577', '#172947');
    if (x % 20 === 0) glow(g, jade, x, y, 13, 0.1);
  }
  for (let i = 0; i < 5; i++) {
    const x = rng(19, 78),
      y = 176 + Math.round(x * 0.63);
    const h = rng(8, 20);
    const tint = i % 2 ? jade : '#9887ff';
    glow(g, tint, x, y - h / 2, 24, 0.25);
    for (let d = 0; d < h; d++) {
      const cx = x + Math.round(d * 0.22);
      const w = Math.ceil((1 - Math.abs((2 * d) / h - 1)) * h * 0.23);
      box(g, '#374885', cx - w, y - d, w * 2 + 1);
      box(g, i % 2 ? '#359294' : '#735ecd', cx - w + 1, y - d, Math.max(1, w));
      if (d > h / 2) box(g, tint, cx + w, y - d);
    }
  }
  g.restore();
}

function buildSky(stage) {
  const g = surface(W, H),
    rng = random(42376 + stage * 723311);
  const sparkles = [],
    falls = [],
    motes = [],
    glints = [];
  sky(g, rng, stage, sparkles);
  const [, , dawn, moon, , , moss] = palette(stage);
  const horizon = [135, 111, 135, 119][stage % 4] + rng(-5, 5);
  const offset = [50, 127, 7, 160][stage % 4] + rng(-9, 9);
  const center = offset + 160;
  aqueduct(g, rng, -48 + (offset % 40), horizon, 12, 48, '#32305d', '#594979', dawn);
  temple(g, rng, center - 16, horizon - 4, 2, '#30315b', '#574775', moon);
  box(g, '#363263', center - 52, horizon - 6, 73, 4);
  box(g, '#574775', center - 55, horizon - 8, 80, 2);
  glow(g, moon, center - 15, horizon - 70, 16, 0.22);
  box(g, grad(g, 94, 189, ['#36327300', '#243b6988', '#395c85']), 0, 94, W, 99);
  lake(g, rng, stage, falls);
  box(g, grad(g, 0, H, ['#0f0a2e00', '#0d0b3122', '#10163212']), 0, 0, W, H);
  trees(g, rng, stage, false);
  trees(g, rng, stage, true);
  for (let i = 0; i < 41; i++) {
    motes.push({
      x: rng(9, W - 9),
      y: rng(18, 245),
      phase: rng(0, 1024) * 0.005,
      rate: rng(4, 13) * 0.11,
      color: i % 3 ? moss : '#ffe499',
    });
  }
  for (let i = 0; i < 45; i++) glints.push({ x: rng(53, 423), y: rng(202, 249), l: rng(2, 12) });
  return { image: g.canvas, sparkles, falls, motes, glints };
}

function start(g, x = 0, y = 0) {
  g.save();
  g.imageSmoothingEnabled = false;
  g.translate(Math.round(x), Math.round(y));
  g.scale(2, 2);
}

export function background(ctx, tSeconds, stageIndex = 0) {
  const t = tSeconds || 0,
    stage = stageIndex >>> 0;
  const scene = cache(scenes, stage, () => buildSky(stage), 4);
  start(ctx);
  ctx.drawImage(scene.image, 0, 0);
  for (const s of scene.sparkles) {
    const twinkle = Math.sin(t * 1.6 + s.x + s.y);
    if (twinkle < 0.45) continue;
    ctx.globalAlpha = (twinkle - 0.45) * 1.58;
    star(ctx, '#efddff', s.x, s.y);
  }
  ctx.globalAlpha = 0.46;
  for (const { x, y, w, fy } of scene.falls) {
    const total = fy - y - 7;
    for (let i = 0; i < 12; i++) {
      const dx = (5 * i + Math.floor(i / 2)) % w;
      box(
        ctx,
        '#b1e6ffbd',
        x + dx,
        y + ((t * (16 + (i % 3) * 6) + 67 * i) % total),
        1,
        3 + (i % 4)
      );
    }
  }
  for (const { x, y, l } of scene.glints) {
    ctx.globalAlpha = 0.15 + 0.12 * Math.cos(t * 2.7 + x);
    box(ctx, '#9bfffc', x + 3 * Math.sin(t * 0.7 + y), y, l);
  }
  for (const m of scene.motes) {
    const phase = t * m.rate + m.phase,
      x = m.x + 5 * Math.sin(phase),
      y = m.y + 6 * Math.cos(phase * 0.75);
    ctx.globalAlpha = 0.45 + 0.45 * Math.sin(phase * 1.86);
    glow(ctx, m.color, x, y, 6, 0.47);
    box(ctx, m.color, x, y, 1, 1);
  }
  ctx.restore();
}

// Stone courses stay inside the physics box, including their hanging ivy.
function masonry(width, height, seed, stage) {
  const g = surface(width, height);
  const rng = random(seed);
  const moss = palette(stage)[6];
  const dark = '#080e27';
  const stone = ['#283055', '#29284b', '#293357', '#323056', '#282d51'];
  const glint = ['#476181', '#50517c', '#405579', '#574c7c', '#435472'];
  const leaf = ['#2e8c87', '#317aa1', '#a76b5e', '#6a5ca9'][stage % 4];
  const bright = ['#4ace9f', '#56c2e0', '#ffa969', '#a391ec'][stage % 4];
  box(g, dark, 0, 0, width, height);
  for (let row = 0; row * 11 < height; row++) {
    const y = row * 11 + 3,
      start = row % 2 ? -7 : 1;
    for (let x = start; x < width - 1; x += 15) {
      const i = rng(0, 4);
      box(g, stone[i], x, y, 14, 10);
      box(g, glint[i], x + 1, y, 12);
      box(g, glint[i], x, y + 1, 1, 7);
      box(g, '#1b1d3d', x + 2, y + 8, 12, 2);
      box(g, '#161c39', x + 13, y + 1, 1, 8);
      for (let j = 0; j < 5; j++)
        box(g, rng(0, 1) ? '#1c244590' : '#888dc44d', x + rng(1, 11), y + rng(2, 7), rng(1, 2));
      if (rng(0, 3) === 0) {
        const d = rng(4, 9);
        for (let j = 0; j < 7; j++) box(g, '#151834', x + d + [0, 1, 1, 2, 1, 1, 0][j], y + j);
      }
      if (row === 0 && (x - 1) % 60 === 0 && x + 14 < width) {
        box(g, '#131835', x + 2, y + 1, 10, 9);
        box(g, '#3b3f68', x + 3, y + 1, 8, 7);
        for (let d = -3; d <= 3; d++) {
          const r = 3 - Math.abs(d);
          box(g, '#c0a376', x + 6 - r, y + 5 + d, 2 * r + 2);
          if (r > 0) box(g, '#15203e', x + 7 - r, y + 5 + d, 2 * r);
        }
        box(g, moss, x + 6, y + 5, 2);
      }
    }
  }
  box(g, grad(g, 0, height, ['#08102a00', '#0a112368', '#040516c4']), 0, 3, width, height);
  box(g, dark, 0, 0, 1, height);
  box(g, dark, width - 1, 0, 1, height);
  box(g, dark, 0, height - 1, width);
  for (let x = 0; x < width; x++) {
    const base = 2 + Math.floor(Math.sin(x * 0.31) * 1.5) + rng(1, 2);
    box(g, '#123354', x, 1, 1, base + 1);
    box(g, leaf, x, 1, 1, base);
    if (rng(0, 1)) box(g, bright, x, 1, 1, rng(1, 3));
    if (rng(0, 5) === 0) box(g, '#11405a', x, base + 2, 1, rng(1, 3));
  }
  for (let x = 2; x < width - 2; x += rng(13, 37)) {
    if ((x - 1) % 60 < 10) continue;
    const l = rng(4, Math.min(18, height - 4));
    vine(g, rng, x, 2, l, '#1b574f', leaf, rng(0, 4) ? null : moss);
    vine(g, rng, x + 4, 2, Math.floor(l * 0.68), leaf, bright, null);
  }
  box(g, moss, 0, 0, width);
  for (let x = 2; x < width - 1; x += rng(4, 18)) box(g, '#e1ffe8', x, 0, rng(2, 4));
  return g.canvas;
}

export function platform(ctx, x, y, w, h, stageIndex = 0) {
  if (w <= 0 || h <= 0) return;
  const stage = stageIndex >>> 0;
  const seed = Math.imul(x, 1867) + Math.imul(y, 65521) + stage * 18437;
  const tile = cache(
    ledges,
    [x, y, w, h, stage].join(','),
    () => masonry(Math.ceil(w / 2), Math.ceil(h / 2), seed, stage),
    64
  );
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tile, Math.round(x), Math.round(y), w, h);
  ctx.restore();
}

// A 12 by 17 hooded courier. Feet are animated independently.
const cloak = [
  '....kkk.....',
  '...kWHOkk...',
  '..kWHHHHOk..',
  '..kWHHOOOOk.',
  '.kWHHOkKKKk.',
  '.kHOOkKKKKKk',
  '.kHOkKKWKKWk',
  '.kOOkKKWKKWk',
  '..kOOkKKKKk.',
  '..krRRRRRRk.',
  '..kOHYYOrk..',
  '.kWHkkHOHOk.',
  '.kYkKOOkOYk.',
  '..kOHHOOkk..',
  '..kkkkkkk...',
];
const stride = [
  ['...kYkkYk...', '..kkkkkkkk..'],
  ['.kYk...kYk..', 'kkkk...kkkk.'],
  ['...kkkYk....', '....kkkkk...'],
  ['..kkYk..kYk.', '....kk..kkk.'],
];
const airborne = ['.kkYk.kYkk..', '..kkk...kk..'];
const living = {
  k: '#190e2a',
  K: '#28203b',
  W: '#fff9c1',
  H: '#ffc756',
  O: '#ec792d',
  Y: '#ffe196',
  r: '#ae3452',
  R: '#ff4f53',
};
const spirit = {
  k: '#483b98',
  K: '#271c56',
  W: '#fcfbff',
  H: '#bdabff',
  O: '#8d7ce2',
  Y: '#f5e1ff',
  r: '#7465b4',
  R: '#eebdff',
};
function sprite(g, rows, pal, y) {
  rows.forEach((s, j) => {
    for (let i = 0; i < s.length;) {
      const color = pal[s[i]];
      let n = i + 1;
      while (s[n] === s[i]) n++;
      if (color) box(g, color, i - 6, y + j, n - i);
      i = n;
    }
  });
}

export function actor(ctx, x, y, vx = 0, vy = 0, tSeconds = 0, facing = 1, ghost = false) {
  const run = Math.abs(vx) > 5,
    air = Math.abs(vy) > 12;
  const frame = run ? Math.floor(Math.abs(tSeconds) * 12) % 4 : 0;
  const bob = air ? 0 : run ? frame % 2 : Math.sin(tSeconds * 4) > 0.65 ? 1 : 0;
  const pal = ghost ? spirit : living;
  start(ctx, x, y);
  ctx.scale(facing < 0 ? -1 : 1, 1);
  if (ghost) ctx.globalAlpha *= 0.78;
  glow(ctx, ghost ? '#b291ff' : '#ffb84c', 0, -8, 17, ghost ? 0.47 : 0.22);
  // Two loose ends to the scarf. The silhouette changes with speed.
  for (let d = 0; d < (run || air ? 10 : 6); d++) {
    const sy =
      -8 +
      bob +
      Math.round(Math.sin(d * 0.63 - tSeconds * 9)) +
      (run || air ? 0 : Math.floor(d * 0.52));
    box(ctx, pal.k, -3 - d, sy - 1, 1, 4);
    box(ctx, pal.r, -3 - d, sy, 1, 2);
    box(ctx, pal.R, -3 - d, sy);
  }
  sprite(ctx, air ? airborne : stride[frame], pal, -2);
  sprite(ctx, cloak, pal, -17 + bob);
  if (ghost) {
    for (let i = 0; i < 4; i++) {
      const age = (tSeconds * 12 + i * 5) % 20;
      box(ctx, '#e2cbff', -6 - i * 2 + Math.sin(age * 0.4), -age);
    }
  }
  ctx.restore();
}

const digits = [
  ['.1.', '11.', '.1.', '.1.', '111'],
  ['111', '..1', '111', '1..', '111'],
  ['111', '..1', '111', '..1', '111'],
];
export function plate(ctx, x, y, down, channel = 0) {
  const i = (channel >>> 0) % 3;
  const hue = ['#70edff', '#ffaf6f', '#ffa3ed'][i];
  const low = ['#37649a', '#985344', '#884575'][i];
  start(ctx, x, y);
  glow(ctx, hue, 0, -3, 15, down ? 0.42 : 0.12);
  box(ctx, '#090d23', -12, -3, 24, 3);
  box(ctx, '#565074', -11, -2, 22, 1);
  const h = down ? 3 : 6;
  box(ctx, '#0e1028', -11, -h, 22, h - 2);
  box(ctx, down ? hue : low, -10, -h + 1, 20, h - 2);
  box(ctx, hue, -10, -h, 20);
  for (const s of [-1, 1]) {
    const a = 8 * s;
    box(ctx, down ? '#e7fffa' : hue, a - 1, -h - 2, 3);
    box(ctx, down ? '#e7fffa' : hue, a, -h - 1);
  }
  const ty = down ? -8 : -10;
  box(ctx, '#10112e', -4, ty, 9, 8);
  box(ctx, down ? hue : low, -3, ty, 7);
  const digit = digits[i];
  for (let r = 0; r < 5; r++)
    for (let c = 0; c < 3; c++) {
      if (digit[r][c] === '1') box(ctx, down ? '#fff' : hue, c - 1, ty + 2 + r);
    }
  ctx.restore();
}

export function gate(ctx, x, y, open, tSeconds = 0) {
  start(ctx, x, y);
  const stone = '#15132d',
    edge = '#635779',
    gold = open ? '#ffe7a4' : '#ac8170';
  const color = open ? '#79ffde' : '#e99e68';
  const t = tSeconds;
  glow(ctx, color, 0, -18, 36, open ? 0.5 : 0.07);
  box(ctx, stone, -12, -29, 24, 29);
  box(ctx, '#393053', -11, -29, 22, 28);
  box(
    ctx,
    grad(ctx, -30, 0, open ? ['#16648d', '#28aca2', '#e1ffed'] : ['#231b42', '#110f2b']),
    -7,
    -29,
    14,
    28
  );
  if (open) {
    for (let i = 0; i < 8; i++) {
      const px = -6 + ((i * 5) % 12),
        p = (t * (9 + i) + i * 13) % 26;
      box(ctx, '#e1fffbb6', px, -3 - p, 1, 1 + (i % 3));
    }
    const mid = -16 + Math.round(Math.sin(t * 3) * 2);
    glow(ctx, '#dcfff4', 0, mid, 10, 0.5);
    for (let i = -3; i <= 3; i++) {
      const r = 3 - Math.abs(i);
      box(ctx, '#fffae8', r, mid + i);
      box(ctx, '#fffae8', -r, mid + i);
    }
    box(ctx, '#fffbd9', 0, mid);
  } else {
    for (let i = -5; i < 7; i += 3) box(ctx, '#33254d', i, -28, 1, 26);
    for (const q of [-1, 1]) {
      box(ctx, '#443152', -7, -15 + q * 6, 14, 2);
      box(ctx, '#261e3a', -3, -19, 7, 9);
      box(ctx, color, q * 2, -19, 1, 3);
    }
    box(ctx, color, -1, -20, 3);
    box(ctx, color, -3, -16, 7, 5);
    box(ctx, '#281a3c', 0, -15, 1, 3);
  }
  for (const s of [-1, 1]) {
    const a = s * 9;
    box(ctx, edge, a - 1, -27, 2, 24);
    box(ctx, color, s * 7, -27, 1, 25);
    for (let d = -25; d < -2; d += 8) {
      box(ctx, stone, a - 2, d, 5, 2);
      box(ctx, gold, a - 1, d, 3);
    }
    box(ctx, stone, a - 3, -29, 6, 3);
    box(ctx, gold, a - 3, -29, 6);
    box(ctx, stone, a - 3, -4, 6, 4);
    box(ctx, edge, a - 2, -4, 4, 3);
  }
  for (let d = 0; d < 6; d++) {
    const w = 12 - d * 2;
    box(ctx, stone, -w, -29 - d, 2 * w);
    box(ctx, gold, -w, -30 - d, 2 * w);
    box(ctx, edge, -w + 1, -29 - d, 2);
  }
  box(ctx, stone, -4, -34, 9, 6);
  box(ctx, gold, -4, -34, 9);
  box(ctx, color, -1, -32, 3, 3);
  box(ctx, '#fff6b8', 0, -31);
  box(ctx, stone, -12, -2, 24, 2);
  box(ctx, open ? '#d1fff1' : edge, -10, -2, 20);
  if (open) {
    const pulse = 0.55 + 0.3 * Math.sin(t * 3);
    glow(ctx, color, 0, -31, 10, pulse);
    star(ctx, '#fffada', 0, -37, 1);
  }
  ctx.restore();
}
