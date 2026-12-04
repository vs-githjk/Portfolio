/* The sky behind the welcome (WelcomeBackdrop.jsx), painted once on a 2D canvas
   after the first paint: never WebGL, never before the greeting, and nothing in
   it moves. One night, with the light kept where it earns its place:

     the limb   he stands at the edge of a world: the curve of its night side
                under the plate, first light along it, brightest behind his
                feet, a hair of blue air over the gold
     the band   the galaxy, a quiet arc across the top of the sky only: the sky
                his robe is cut from. It never runs behind a card's name
     the rays   the aurora (gold, ember, violet, blue), a few rays standing on
                the curve at the far left and right
     the rest   near black: the zenith and the column he stands in

   Colours come from the tokens (--room-*, --holo-deep). The canvas is 140svh
   tall and its horizon (the plate) sits at HZ of its height; the stylesheet
   moves it there. `labels` are the boxes of the cards' names, in the canvas's
   own pixels: stars and haze keep out of them. */

export const HZ = 86 / 140;

const rgb = (style, name, fallback) => {
  const v = style.getPropertyValue(name).trim();
  return (v || fallback).split(',').map((n) => Number(n));
};
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, Math.min(1, a)).toFixed(4)})`;
const mix = (a, b, t) => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t));
const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* A soft ellipse of light. */
function dab(ctx, x, y, rx, ry, rot, c, a) {
  if (a <= 0.002) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(rx, ry);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, rgba(c, a));
  g.addColorStop(0.45, rgba(c, a * 0.42));
  g.addColorStop(1, rgba(c, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/* Soft light summed in floats at half the size and drawn once. Hundreds of faint
   canvas gradients laid over each other add up their dither as well, and that
   showed as a fine grid across the haze. `dark` is the dust: it takes light away
   from the haze, and from the stars behind it (darkAt). */
function layer(W, H, rnd) {
  const q = 2;
  const w = Math.ceil(W / q);
  const h = Math.ceil(H / q);
  const lit = new Float32Array(w * h * 3);
  const dark = new Float32Array(w * h);
  const each = (x, y, rx, ry, rot, fn) => {
    const cx = x / q;
    const cy = y / q;
    const a = Math.max(0.75, rx / q);
    const b = Math.max(0.75, ry / q);
    const reach = Math.max(a, b);
    const cos = Math.cos(rot);
    const sin = Math.sin(rot);
    const x0 = Math.max(0, Math.floor(cx - reach));
    const x1 = Math.min(w - 1, Math.ceil(cx + reach));
    const y0 = Math.max(0, Math.floor(cy - reach));
    const y1 = Math.min(h - 1, Math.ceil(cy + reach));
    for (let j = y0; j <= y1; j++) {
      for (let i = x0; i <= x1; i++) {
        const dx = i + 0.5 - cx;
        const dy = j + 0.5 - cy;
        const u = (dx * cos + dy * sin) / a;
        const v = (dy * cos - dx * sin) / b;
        const d = u * u + v * v;
        if (d >= 1) continue;
        fn(j * w + i, (1 - d) * (1 - d) * (1 - d));
      }
    }
  };
  return {
    add(x, y, rx, ry, rot, c, a) {
      if (a <= 0.001) return;
      each(x, y, rx, ry, rot, (k, f) => {
        lit[k * 3] += c[0] * a * f;
        lit[k * 3 + 1] += c[1] * a * f;
        lit[k * 3 + 2] += c[2] * a * f;
      });
    },
    shade(x, y, rx, ry, rot, a) {
      each(x, y, rx, ry, rot, (k, f) => {
        dark[k] = 1 - (1 - dark[k]) * (1 - a * f);
      });
    },
    darkAt(x, y) {
      const i = Math.floor(x / q);
      const j = Math.floor(y / q);
      return i < 0 || j < 0 || i >= w || j >= h ? 0 : dark[j * w + i];
    },
    draw(ctx, gate) {
      const sheet = document.createElement('canvas');
      sheet.width = w;
      sheet.height = h;
      const s = sheet.getContext('2d');
      const img = s.createImageData(w, h);
      for (let k = 0; k < w * h; k++) {
        if (lit[k * 3] + lit[k * 3 + 1] + lit[k * 3 + 2] < 0.2) continue;
        const keep = (1 - dark[k]) * gate(((k % w) + 0.5) * q, (Math.floor(k / w) + 0.5) * q);
        const r = lit[k * 3] * keep;
        const g = lit[k * 3 + 1] * keep;
        const b = lit[k * 3 + 2] * keep;
        const top = Math.min(255, Math.max(r, g, b));
        if (top < 0.25) continue;
        const m = 255 / Math.max(top, r, g, b);
        img.data[k * 4] = r * m;
        img.data[k * 4 + 1] = g * m;
        img.data[k * 4 + 2] = b * m;
        img.data[k * 4 + 3] = Math.max(0, top + (rnd() - 0.5) * 1.6);
      }
      s.putImageData(img, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(sheet, 0, 0, w * q, h * q);
    },
  };
}

export function paintSky(canvas, width, height, dpr, labels = []) {
  const style = getComputedStyle(canvas);
  const P = {
    gold: rgb(style, '--room-gold', '255,198,112'),
    ember: rgb(style, '--room-ember', '236,98,58'),
    violet: rgb(style, '--room-violet', '132,84,214'),
    blue: rgb(style, '--holo-deep', '64,112,255'),
    ink: rgb(style, '--room-night', '2,3,10'),
    star: rgb(style, '--room-star', '226,234,255'),
  };
  /* the whites of the stars, cool to warm */
  const TEMPS = [mix(P.star, P.blue, 0.34), mix(P.star, P.blue, 0.16), P.star, P.star, mix(P.star, P.gold, 0.3), mix(P.star, P.gold, 0.58), mix(P.star, P.ember, 0.38)];

  const W = width;
  const H = height;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);

  const vh = H / 1.4;
  const hz = H * HZ;
  const cx = W / 2;
  const wide = W > vh;
  const area = (W * vh) / (1440 * 900);
  const rnd = seeded(20261204);
  const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;

  /* The dark column he stands in: 0 behind him, 1 clear of his sleeves. */
  const beside = (x) => smooth(Math.min(0.15 * vh, 0.24 * W), Math.min(0.36 * vh, 0.46 * W), Math.abs(x - cx));
  const clear = (x, y) => Math.max(beside(x), smooth(hz - 0.5 * vh, hz - 0.62 * vh, y));
  /* The cards' names: 0 on one, 1 a little way off. */
  const off = (x, y) => {
    let k = 1;
    for (const r of labels) {
      const dx = Math.max(r.x - x, 0, x - r.x - r.w);
      const dy = Math.max(r.y - y, 0, y - r.y - r.h);
      k = Math.min(k, smooth(5, 24, Math.hypot(dx, dy)));
    }
    return k;
  };
  /* The band ends above the names under the top cards. */
  const tops = labels.filter((r) => r.y < hz - 0.25 * vh).map((r) => r.y);
  const line = tops.length ? Math.min(...tops) - 0.012 * vh : hz - (wide ? 0.38 : 0.46) * vh;
  const cut = (y) => smooth(line, line - 0.07 * vh, y);

  /* The world under him. */
  const R = Math.max(1.45 * W, 0.95 * vh);
  const top = hz - 0.045 * vh;
  const cy = top + R;
  const edge = (x) => cy - Math.sqrt(Math.max(0, R * R - (x - cx) * (x - cx)));

  /* Three sizes of star: dust, the ordinary ones, and a few bright ones with a
     very small bloom. */
  const star = (x, y, tier, gain, c = TEMPS[Math.floor(rnd() * TEMPS.length)]) => {
    if (gain <= 0.02) return;
    if (tier === 0) {
      const s = 0.55 + rnd() * 0.5;
      ctx.fillStyle = rgba(c, (0.14 + 0.3 * rnd()) * gain);
      ctx.fillRect(x, y, s, s);
      return;
    }
    const r = tier === 1 ? 0.5 + rnd() * 0.42 : 1 + rnd() * 0.5;
    const a = (tier === 1 ? 0.38 + 0.42 * rnd() : 0.95) * gain;
    if (tier === 2) {
      dab(ctx, x, y, r * 6, r * 6, 0, c, a * 0.2);
      dab(ctx, x, y, r * 2.4, r * 2.4, 0, c, a * 0.4);
    }
    ctx.fillStyle = rgba(c, a);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };

  /* ---- night ---- */
  const night = ctx.createLinearGradient(0, 0, 0, H);
  night.addColorStop(0, rgba(P.ink, 0.95));
  night.addColorStop(HZ * 0.72, rgba(P.ink, 0.95));
  night.addColorStop(HZ, rgba(P.ink, 0.8));
  night.addColorStop(1, rgba(P.ink, 0.9));
  ctx.fillStyle = night;
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'lighter';

  /* ---- the field: thin, thinner still in his column and toward the dawn ---- */
  for (let i = 0, n = Math.round(2300 * area); i < n; i++) {
    const x = rnd() * W;
    const y = rnd() * H;
    const pick = rnd();
    const keep = rnd();
    if (y > edge(x) - 2) continue;
    const w = (0.3 + 0.7 * smooth(hz - 0.06 * vh, hz - 0.6 * vh, y)) * (0.3 + 0.7 * beside(x)) * off(x, y);
    if (keep > w) continue;
    star(x, y, pick < 0.76 ? 0 : pick < 0.988 ? 1 : 2, 0.45 + 0.55 * clear(x, y));
  }
  /* a few bright ones for the upper right, which the band's core leaves emptier */
  if (wide) {
    for (const [fx, up, t] of [[0.64, 0.52, 1], [0.9, 0.6, 4], [0.955, 0.465, 0], [0.885, 0.34, 5], [0.668, 0.4, 2]]) {
      const x = fx * W;
      const y = hz - up * vh;
      star(x, y, 2, 0.85 * off(x, y), TEMPS[t]);
    }
  }

  band();
  rays();
  limb();

  /* The galaxy: a shallow arc across the top. It wanders off its curve, swells at
     its core (upper left on a wide window, overhead on a phone, where it is a gentle
     band across the very top, behind the two top cards), and is split by dust. */
  function band() {
    const rx = (wide ? 0.75 : 1.3) * W;
    const ry = (wide ? 0.64 : 0.572) * vh;
    const oy = hz + 0.04 * vh;
    const thick = (wide ? 0.042 : 0.024) * vh;
    const at = wide ? 0.34 : 0.5;
    const gain = 0.62;
    const p1 = rnd() * 6.28;
    const p2 = rnd() * 6.28;
    const wander = (t) => thick * (0.55 * Math.sin(3.1 * Math.PI * t + p1) + 0.3 * Math.sin(7.3 * Math.PI * t + p2)) * (wide ? 1 : 0.4);
    const core = (t) => Math.exp(-(((t - at) / 0.13) ** 2));
    /* a second, smaller swell on the right, so the two halves of the sky balance */
    const swell = (t) => core(t) + (wide ? 0.42 * Math.exp(-(((t - 0.665) / 0.07) ** 2)) : 0);
    const girth = (t) => 0.75 + 1.25 * swell(t) + 0.22 * Math.sin(5.3 * Math.PI * t + p2);
    const pt = (t, o) => {
      const a = Math.PI * t;
      const x = cx - Math.cos(a) * rx;
      const y = oy - Math.sin(a) * ry;
      /* the outward normal of the ellipse */
      let nx = -Math.cos(a) / rx;
      let ny = -Math.sin(a) / ry;
      const l = Math.hypot(nx, ny);
      nx /= l;
      ny /= l;
      const d = o + wander(t);
      return [x + nx * d, y + ny * d, Math.atan2(ny, nx) + Math.PI / 2];
    };
    const gate = (x, y) => cut(y) * off(x, y) * (0.5 + 0.5 * clear(x, y));
    const L = layer(W, H, rnd);
    /* the haze: wide, pale and uneven */
    for (let i = 0, n = 170; i < n; i++) {
      const t = 0.02 + 0.96 * ((i + rnd()) / n);
      const w = girth(t);
      const [x, y, rot] = pt(t, gauss() * thick * 0.7 * w);
      const c = mix(mix(P.blue, P.star, 0.46 + 0.3 * rnd()), P.violet, 0.04 + 0.08 * rnd());
      const size = thick * w * (1.3 + 1.5 * rnd());
      L.add(x, y, size * 2.2, size, rot, c, (0.01 + 0.02 * rnd()) * (0.6 + 0.9 * swell(t)) * gain);
    }
    /* the spine: a narrow, cream light down the middle, warmest at the core */
    for (let i = 0, n = 150; i < n; i++) {
      const t = 0.03 + 0.94 * ((i + rnd()) / n);
      const w = girth(t);
      const [x, y, rot] = pt(t, gauss() * thick * 0.1 * w);
      const c = mix(mix(P.star, P.blue, 0.12), P.gold, Math.min(0.75, 0.22 + 0.5 * swell(t)));
      L.add(x, y, thick * (1.2 + 1.2 * rnd()), thick * w * (0.2 + 0.16 * rnd()), rot, c, (0.014 + 0.022 * rnd()) * (0.35 + 0.95 * swell(t)) * gain);
    }
    /* and its knots */
    for (let i = 0; i < 70; i++) {
      const t = rnd() < 0.45 ? at + gauss() * 0.12 : 0.03 + 0.94 * rnd();
      if (t < 0.02 || t > 0.98) continue;
      const w = girth(t);
      const [x, y, rot] = pt(t, gauss() * thick * 0.3 * w);
      const c = mix(mix(P.star, P.blue, 0.2), P.gold, Math.min(1, 0.7 * swell(t)));
      const size = thick * w * (0.3 + 0.55 * rnd());
      L.add(x, y, size * 2.3, size * 0.8, rot, c, (0.02 + 0.035 * rnd()) * (0.5 + 0.6 * swell(t)) * gain);
    }
    /* the great rift: one lane of dust that runs most of its length, a little
       off the spine */
    for (let i = 0, n = 150; i < n; i++) {
      const t = 0.06 + 0.88 * ((i + rnd()) / n);
      const w = girth(t);
      const [x, y, rot] = pt(t, thick * w * (0.07 + 0.15 * Math.sin(9 * Math.PI * t + p1)));
      L.shade(x, y, thick * (0.9 + 0.5 * rnd()), thick * w * (0.07 + 0.07 * rnd()), rot, (0.2 + 0.22 * rnd()) * (0.55 + 0.45 * Math.sin(13 * Math.PI * t + p2) ** 2));
    }
    /* and fine filaments off it */
    for (let i = 0; i < 130; i++) {
      const t = rnd() < 0.5 ? at + gauss() * 0.17 : 0.05 + 0.9 * rnd();
      if (t < 0.03 || t > 0.97) continue;
      const w = girth(t);
      const [x, y, rot] = pt(t, gauss() * 0.5 * thick * w);
      L.shade(x, y, thick * (0.45 + 1.2 * rnd()), thick * (0.035 + 0.06 * rnd()), rot + gauss() * 0.4, 0.14 + 0.26 * rnd());
    }
    L.draw(ctx, gate);
    /* its stars: a grain of dust stars down the middle, then the ordinary ones
       in a longer scatter, then a few bright ones */
    const lot = Math.sqrt(area) * (wide ? 1 : 0.55);
    const strew = (n, tier, spread, tail) => {
      for (let i = 0; i < n; i++) {
        const t = rnd() < 0.34 ? at + gauss() * 0.15 : rnd();
        const far = rnd() < tail ? 2.3 : 1;
        const o = gauss() * thick * girth(Math.max(0, Math.min(1, t))) * spread * far;
        const warm = rnd();
        const pickC = rnd();
        if (t < 0 || t > 1) continue;
        const [x, y] = pt(t, o);
        if (y > edge(x) - 2) continue;
        const g = cut(y) * off(x, y) * (0.45 + 0.55 * clear(x, y)) * (1 - 0.85 * L.darkAt(x, y));
        const c = warm < 0.16 + 0.34 * swell(t) ? TEMPS[4 + Math.floor(pickC * 3)] : TEMPS[Math.floor(pickC * 4)];
        star(x, y, tier, g * (far > 1 ? 0.7 : 1), c);
      }
    };
    strew(Math.round(9000 * lot), 0, 0.85, 0.12);
    strew(Math.round(1700 * lot), 1, 1.15, 0.3);
    strew(Math.round(16 * lot), 2, 1.5, 0.3);
  }

  /* The aurora at the two far sides, standing on the curve: low all the way in to
     the cards, tall only at the very edges, so nothing of it reaches a name. */
  function rays() {
    const ph = [rnd() * 6.28, rnd() * 6.28, rnd() * 6.28];
    const wave = (u) => Math.sin(u * 7.3 + ph[0]) * 0.5 + Math.sin(u * 15.1 + ph[1]) * 0.3 + Math.sin(u * 29.3 + ph[2]) * 0.2;
    const span = Math.min(vh, 0.9 * W);
    const pass = (c, gain, wMin, wMax) => {
      let x = -30;
      while (x < W + 30) {
        const w = wMin + rnd() * (wMax - wMin);
        const jit = rnd();
        const jit2 = rnd();
        const d = Math.abs(x - cx) / (0.5 * W);
        const low = smooth(0.5, 0.82, d);
        const lift = smooth(0.87, 1, d);
        if (low > 0) {
          const fold = Math.pow(0.5 + 0.5 * wave(x / Math.max(W, vh)), 1.6);
          const tall = span * (0.075 * low + 0.66 * lift) * (0.4 + 0.6 * fold) * (0.85 + 0.3 * jit);
          const hem = edge(x) + 0.004 * vh;
          const a = gain * (0.42 * low + 0.85 * lift) * (0.25 + 0.75 * fold) * (0.6 + 0.4 * jit2);
          const g = c.createLinearGradient(0, hem, 0, hem - tall);
          g.addColorStop(0, rgba(mix(P.gold, P.star, 0.35), 0.8 * a));
          g.addColorStop(0.06, rgba(P.gold, 0.62 * a));
          g.addColorStop(0.2, rgba(mix(P.gold, P.ember, 0.75), 0.42 * a));
          g.addColorStop(0.44, rgba(mix(P.ember, P.violet, 0.8), 0.3 * a));
          g.addColorStop(0.74, rgba(mix(P.violet, P.blue, 0.55), 0.14 * a));
          g.addColorStop(1, rgba(P.blue, 0));
          c.fillStyle = g;
          c.fillRect(x, hem - tall, w + 1, tall);
        }
        x += w;
      }
    };
    const q = 14;
    const soft = document.createElement('canvas');
    soft.width = Math.ceil(W / q);
    soft.height = Math.ceil(H / 3);
    const sc = soft.getContext('2d');
    sc.scale(soft.width / W, soft.height / H);
    sc.globalCompositeOperation = 'lighter';
    pass(sc, 1, 24, 60);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(soft, 0, 0, W, H);
    pass(ctx, 0.32, 2, 7);
  }

  /* The air along the curve, the night side under it, and the lit edge. */
  function limb() {
    const sheet = document.createElement('canvas');
    sheet.width = canvas.width;
    sheet.height = canvas.height;
    const s = sheet.getContext('2d');
    s.setTransform(dpr, 0, 0, dpr, 0, 0);
    const r0 = R - 0.02 * vh;
    const r1 = R + 0.3 * vh;
    const at = (px) => (R + px * vh - r0) / (r1 - r0);
    const g = s.createRadialGradient(cx, cy, r0, cx, cy, r1);
    g.addColorStop(0, rgba(P.gold, 0));
    g.addColorStop(at(-0.004), rgba(P.gold, 0.4));
    g.addColorStop(at(0), rgba(mix(P.gold, P.star, 0.6), 1));
    g.addColorStop(at(0.005), rgba(P.gold, 0.9));
    g.addColorStop(at(0.022), rgba(mix(P.gold, P.ember, 0.6), 0.6));
    g.addColorStop(at(0.055), rgba(P.ember, 0.36));
    g.addColorStop(at(0.11), rgba(P.violet, 0.24));
    g.addColorStop(at(0.19), rgba(P.blue, 0.1));
    g.addColorStop(1, rgba(P.blue, 0));
    s.fillStyle = g;
    s.fillRect(0, 0, W, H);
    /* first light: the sun is just under the curve, behind him */
    s.globalCompositeOperation = 'lighter';
    dab(s, cx, top, Math.max(0.3 * W, 0.34 * vh), 0.085 * vh, 0, P.gold, 0.5);
    dab(s, cx, top, Math.max(0.12 * W, 0.2 * vh), 0.04 * vh, 0, mix(P.gold, P.star, 0.7), 0.7);
    s.globalCompositeOperation = 'destination-in';
    const span = Math.max(0.6 * W, 0.62 * vh);
    const m = s.createLinearGradient(cx - span, 0, cx + span, 0);
    m.addColorStop(0, 'rgba(0,0,0,0.1)');
    m.addColorStop(0.25, 'rgba(0,0,0,0.42)');
    m.addColorStop(0.5, 'rgba(0,0,0,1)');
    m.addColorStop(0.75, 'rgba(0,0,0,0.42)');
    m.addColorStop(1, 'rgba(0,0,0,0.1)');
    s.fillStyle = m;
    s.fillRect(0, 0, W, H);

    /* a hair of blue air over the gold, all the way round: the world is lit from
       behind. It is the same strength at the sides, where the warm light thins. */
    const air = mix(P.blue, P.star, 0.34);
    const b = s.createRadialGradient(cx, cy, R, cx, cy, R + 0.1 * vh);
    b.addColorStop(0, rgba(air, 0));
    b.addColorStop(0.16, rgba(air, 0.1));
    b.addColorStop(0.34, rgba(air, 0.2));
    b.addColorStop(0.6, rgba(P.blue, 0.1));
    b.addColorStop(1, rgba(P.blue, 0));
    s.globalCompositeOperation = 'lighter';
    s.fillStyle = b;
    s.fillRect(0, top - 0.12 * vh, W, 0.5 * vh);
    /* and none of this light behind a card's name, where a name stands in the
       sky: one blurred hole each, drawn as the shadow of a box held off the
       canvas, so it has no edge. A name on the night side needs none. */
    s.globalCompositeOperation = 'destination-out';
    s.shadowColor = '#000';
    s.shadowBlur = 22 * dpr;
    s.shadowOffsetX = 4 * W * dpr;
    s.fillStyle = '#000';
    for (const r of labels) {
      if (r.y > Math.min(edge(r.x), edge(r.x + r.w)) - 4) continue;
      s.fillRect(r.x - 6 - 4 * W, r.y - 5, r.w + 12, r.h + 10);
    }
    s.shadowColor = 'transparent';
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sheet, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    /* the night side of the world, under the curve */
    ctx.globalCompositeOperation = 'source-over';
    const body = ctx.createRadialGradient(cx, cy, R - 0.5 * vh, cx, cy, R);
    body.addColorStop(0, rgba(P.ink, 0.97));
    body.addColorStop(0.9, rgba(P.ink, 0.96));
    body.addColorStop(1, rgba(mix(P.ink, P.blue, 0.1), 0.95));
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();
    /* and the lit edge itself, one fine line: gold behind him, cooling to the
       blue of the air toward the sides */
    const rim = ctx.createLinearGradient(cx - span, 0, cx + span, 0);
    const lit = mix(P.gold, P.star, 0.65);
    rim.addColorStop(0, rgba(air, 0.3));
    rim.addColorStop(0.2, rgba(mix(air, P.gold, 0.5), 0.4));
    rim.addColorStop(0.34, rgba(P.gold, 0.6));
    rim.addColorStop(0.5, rgba(lit, 1));
    rim.addColorStop(0.66, rgba(P.gold, 0.6));
    rim.addColorStop(0.8, rgba(mix(air, P.gold, 0.5), 0.4));
    rim.addColorStop(1, rgba(air, 0.3));
    ctx.strokeStyle = rim;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.stroke();
  }
}
