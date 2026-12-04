/* Three trial skies for the welcome (WelcomeBackdrop.jsx, ?sky=1|2|3|4; 4 is the three merged), painted once
   on a 2D canvas after the first paint: never WebGL, never before the greeting.
   Each is a near-black night with the light kept where it earns its place: low on
   the horizon and round the beam he stands in. No hard shapes, nothing moves.

     1  the limb      he stands at the edge of a world: the curve of a night side
                      under him, first light along it, brightest behind his feet
     2  the arch      the band of the galaxy bends over him from horizon to
                      horizon: the sky his robe is cut from
     3  the curtains  the aurora, kept, but as tall rays rising from a bright hem
                      low at the sides and parting round him

   Colours come from the tokens (--room-*, --holo-*). The canvas is 140svh tall and
   its horizon (the plate) sits at HZ of its height; the stylesheet moves it there. */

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

/* Soft light summed in floats at a third of the size and drawn once. Hundreds of
   faint canvas gradients laid over each other add up their dither as well, and
   that showed as a fine grid across the haze. */
function layer(W, H, rnd) {
  const q = 3;
  const w = Math.ceil(W / q);
  const h = Math.ceil(H / q);
  const lit = new Float32Array(w * h * 3);
  const dark = new Float32Array(w * h);
  const each = (x, y, rx, ry, rot, fn) => {
    const cx = x / q;
    const cy = y / q;
    const a = rx / q;
    const b = ry / q;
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
    draw(ctx) {
      const sheet = document.createElement('canvas');
      sheet.width = w;
      sheet.height = h;
      const s = sheet.getContext('2d');
      const img = s.createImageData(w, h);
      for (let k = 0; k < w * h; k++) {
        const keep = 1 - dark[k];
        const r = lit[k * 3] * keep;
        const g = lit[k * 3 + 1] * keep;
        const b = lit[k * 3 + 2] * keep;
        const top = Math.min(255, Math.max(r, g, b));
        if (top < 0.25) continue;
        const n = (rnd() - 0.5) * 1.6;
        const m = 255 / Math.max(top, r, g, b);
        img.data[k * 4] = r * m;
        img.data[k * 4 + 1] = g * m;
        img.data[k * 4 + 2] = b * m;
        img.data[k * 4 + 3] = Math.max(0, top + n);
      }
      s.putImageData(img, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(sheet, 0, 0, w * q, h * q);
    },
  };
}

function star(ctx, x, y, mag, c, gain) {
  const r = 0.35 + mag * 1.05;
  const a = (0.22 + 0.78 * mag) * gain;
  if (a <= 0.01) return;
  if (mag > 0.72) dab(ctx, x, y, r * 5, r * 5, 0, c, a * 0.22);
  ctx.fillStyle = rgba(c, a);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

export function paintSky(canvas, kind, width, height, dpr) {
  const style = getComputedStyle(canvas);
  const P = {
    gold: rgb(style, '--room-gold', '255,198,112'),
    ember: rgb(style, '--room-ember', '236,98,58'),
    violet: rgb(style, '--room-violet', '132,84,214'),
    blue: rgb(style, '--holo-deep', '56,96,230'),
    ink: rgb(style, '--room-night', '2,3,10'),
    star: rgb(style, '--room-star', '226,234,255'),
  };
  P.warm = mix(P.star, P.gold, 0.55);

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
  const rnd = seeded(20261204 + kind);
  const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
  /* The dark column he stands in: 0 behind him, 1 clear of his sleeves. */
  const clear = (x, y) => {
    const side = smooth(Math.min(0.15 * vh, 0.24 * W), Math.min(0.36 * vh, 0.46 * W), Math.abs(x - cx));
    const above = smooth(hz - 0.5 * vh, hz - 0.62 * vh, y);
    return Math.max(side, above);
  };
  const veil = (top, low, foot) => {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, rgba(P.ink, top));
    g.addColorStop(HZ * 0.72, rgba(P.ink, top));
    g.addColorStop(HZ, rgba(P.ink, low));
    g.addColorStop(1, rgba(P.ink, foot));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  };
  const field = (n, weight, gain = 1) => {
    for (let i = 0; i < n; i++) {
      const x = rnd() * W;
      const y = rnd() * H;
      const w = weight(x, y);
      const mag = Math.pow(rnd(), 3.2);
      const tint = rnd();
      if (rnd() > w) continue;
      const c = tint > 0.86 ? P.warm : tint > 0.6 ? P.star : mix(P.star, P.blue, 0.28);
      star(ctx, x, y, mag, c, gain * (0.4 + 0.6 * clear(x, y)));
    }
  };
  const area = (W * vh) / (1440 * 900);

  if (kind === 1) limb();
  else if (kind === 2) arch();
  else if (kind === 3) curtains();
  else merged();

  /* 4: the three as one sky. The limb leads: the night side of a world under
     him and first light behind his feet. The galaxy is a quiet band across the
     top of the sky only, clear of the cards' names; the aurora is a few rays at
     the far left and right, rising from the curve. The zenith and the column
     he stands in stay night. */
  function merged() {
    const tall = W > vh;
    limb((edge) => {
      arch({
        solo: false,
        rx: 0.75 * W,
        ry: (tall ? 0.64 : 0.585) * vh,
        thick: (tall ? 0.042 : 0.026) * vh,
        coreT: 0.34,
        gain: 0.62,
        far: 2.2,
        /* nothing of it below this line: the names under the top cards */
        cut: (y) => (tall ? smooth(hz - 0.36 * vh, hz - 0.44 * vh, y) : smooth(hz - 0.455 * vh, hz - 0.5 * vh, y)),
      });
      rays(edge);
    }, 0.95);
  }

  /* The aurora at the two far sides, standing on the curve. */
  function rays(edge) {
    const ph = [rnd() * 6.28, rnd() * 6.28, rnd() * 6.28];
    const wave = (u) => Math.sin(u * 7.3 + ph[0]) * 0.5 + Math.sin(u * 15.1 + ph[1]) * 0.3 + Math.sin(u * 29.3 + ph[2]) * 0.2;
    const pass = (c, gain, wMin, wMax) => {
      let x = -30;
      while (x < W + 30) {
        const w = wMin + rnd() * (wMax - wMin);
        const d = Math.abs(x - cx) / (0.5 * W);
        const side = smooth(0.5, 0.96, d);
        if (side > 0) {
          const fold = Math.pow(0.5 + 0.5 * wave(x / Math.max(W, vh)), 1.6);
          const tall = vh * 0.58 * (0.25 + 0.75 * side) * (0.4 + 0.6 * fold) * (0.85 + 0.3 * rnd());
          const hem = edge(x) + 0.004 * vh;
          const a = gain * side * (0.25 + 0.75 * fold) * (0.6 + 0.4 * rnd());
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

  function limb(between, night = 0.93) {
    veil(night, 0.8, 0.9);
    const R = Math.max(1.45 * W, 0.95 * vh);
    const top = hz - 0.045 * vh;
    const cy = top + R;
    const edge = (x) => cy - Math.sqrt(Math.max(0, R * R - (x - cx) * (x - cx)));
    ctx.globalCompositeOperation = 'lighter';
    field(Math.round(1500 * area), (x, y) => (y < edge(x) ? 0.35 + 0.65 * smooth(hz, hz - 0.5 * vh, y) : 0));
    if (between) between(edge);

    /* The air along the curve, on its own sheet so it can thin toward the sides. */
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
    /* and the lit edge itself, one fine line */
    const line = ctx.createLinearGradient(cx - span, 0, cx + span, 0);
    const lit = mix(P.gold, P.star, 0.65);
    line.addColorStop(0, rgba(P.gold, 0.06));
    line.addColorStop(0.3, rgba(P.gold, 0.5));
    line.addColorStop(0.5, rgba(lit, 1));
    line.addColorStop(0.7, rgba(P.gold, 0.5));
    line.addColorStop(1, rgba(P.gold, 0.06));
    ctx.strokeStyle = line;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.stroke();
  }

  function arch(o = {}) {
    const solo = o.solo !== false;
    const coreT = o.coreT ?? 0.2;
    const gain = o.gain ?? 1;
    const cut = o.cut ?? (() => 1);
    if (solo) veil(0.94, 0.86, 0.94);
    ctx.globalCompositeOperation = 'lighter';
    const rx = o.rx ?? (W > vh ? 0.53 * W : 0.6 * W); /* a phone: it comes in at the sides, above the ground */
    const ry = o.ry ?? 0.68 * vh;
    const oy = hz + 0.04 * vh;
    const thick = o.thick ?? 0.05 * vh;
    const p1 = rnd() * 6.28;
    const p2 = rnd() * 6.28;
    /* a river, not a hoop: it wanders off the curve, and swells at its core,
       low on the left */
    const wander = (t) => thick * (0.55 * Math.sin(3.1 * Math.PI * t + p1) + 0.3 * Math.sin(7.3 * Math.PI * t + p2));
    const core = (t) => Math.exp(-(((t - coreT) / 0.13) ** 2));
    const girth = (t) => 0.75 + 1.25 * core(t) + 0.25 * Math.sin(5.3 * Math.PI * t + p2);
    const pt = (t, off) => {
      const a = Math.PI * t;
      const x = cx - Math.cos(a) * rx;
      const y = oy - Math.sin(a) * ry;
      /* the outward normal of the ellipse */
      let nx = -Math.cos(a) / rx;
      let ny = -Math.sin(a) / ry;
      const l = Math.hypot(nx, ny);
      nx /= l;
      ny /= l;
      const o = off + wander(t);
      return [x + nx * o, y + ny * o, Math.atan2(ny, nx) + Math.PI / 2];
    };
    const low = (t) => 1 - Math.sin(Math.PI * t);
    if (solo) field(Math.round(1500 * area), (x, y) => (y < hz ? 0.45 : 0), 0.8);
    const L = layer(W, H, rnd);
    /* the haze of the band: wide, pale and uneven */
    const N = 170;
    for (let i = 0; i < N; i++) {
      const t = 0.02 + 0.96 * ((i + rnd()) / N);
      const w = girth(t);
      const [x, y, rot] = pt(t, gauss() * thick * 0.7 * w);
      const c = mix(mix(P.blue, P.star, 0.42 + 0.3 * rnd()), P.violet, 0.06 + 0.12 * rnd());
      const size = thick * w * (1.3 + 1.5 * rnd());
      L.add(x, y, size * 2.2, size, rot, c, (0.01 + 0.02 * rnd()) * (0.6 + 0.9 * core(t)) * (0.5 + 0.5 * clear(x, y)) * gain * cut(y));
    }
    /* its bright spine in knots, warm at the core */
    for (let i = 0; i < 120; i++) {
      const t = rnd() < 0.4 ? coreT + gauss() * 0.12 : 0.03 + 0.94 * rnd();
      if (t < 0.02 || t > 0.98) continue;
      const w = girth(t);
      const [x, y, rot] = pt(t, gauss() * thick * 0.32 * w);
      const c = mix(mix(P.star, P.blue, 0.2), P.gold, Math.min(1, 0.75 * core(t) + 0.5 * low(t) ** 2));
      const size = thick * w * (0.3 + 0.6 * rnd());
      L.add(x, y, size * 2.3, size * 0.8, rot, c, (0.024 + 0.04 * rnd()) * (0.55 + 0.6 * core(t)) * (0.5 + 0.5 * clear(x, y)) * gain * cut(y));
    }
    /* where it comes down: a low, warm glow each side, small */
    for (const side of solo ? [0.012, 0.988] : []) {
      const [x, y] = pt(side, 0);
      L.add(x, y - 0.01 * vh, 0.2 * vh, 0.07 * vh, 0, P.ember, 0.2);
      L.add(x, y - 0.03 * vh, 0.09 * vh, 0.16 * vh, 0, P.gold, 0.16);
    }
    /* the dust lanes that split it */
    for (let i = 0; i < 90; i++) {
      const t = rnd() < 0.5 ? coreT + gauss() * 0.16 : 0.05 + 0.9 * rnd();
      if (t < 0.03 || t > 0.97) continue;
      const w = girth(t);
      const [x, y, rot] = pt(t, (0.12 + gauss() * 0.3) * thick * w);
      const size = thick * w * (0.22 + 0.45 * rnd());
      L.shade(x, y, size * 3.2, size * 0.5, rot + gauss() * 0.3, 0.12 + 0.22 * rnd());
    }
    L.draw(ctx);
    /* its stars: thick in the band, a long thin scatter away from it */
    const n = Math.round(6200 * Math.sqrt(area));
    for (let i = 0; i < n; i++) {
      const t = rnd() < 0.3 ? coreT + gauss() * 0.14 : rnd();
      if (t < 0 || t > 1) continue;
      const far = rnd() < 0.28 ? (o.far ?? 3.4) : 1;
      const [x, y] = pt(t, gauss() * thick * girth(t) * 1.15 * far);
      if (y > hz) continue;
      const mag = Math.pow(rnd(), far > 1 ? 4.2 : 3.4);
      const c = rnd() < 0.2 + 0.4 * core(t) ? P.warm : rnd() < 0.5 ? P.star : mix(P.star, P.blue, 0.3);
      star(ctx, x, y, mag, c, (0.45 + 0.55 * clear(x, y)) * (solo ? 1 : (0.35 + 0.65 * gain) * cut(y)));
    }
  }

  function curtains() {
    veil(0.93, 0.74, 0.9);
    ctx.globalCompositeOperation = 'lighter';
    field(Math.round(1100 * area), (x, y) => (y < hz ? 0.2 + 0.8 * smooth(hz - 0.2 * vh, hz - 0.7 * vh, y) : 0), 0.85);
    const ph = [rnd() * 6.28, rnd() * 6.28, rnd() * 6.28];
    const wave = (u, f) => Math.sin(u * 5.1 * f + ph[0]) * 0.5 + Math.sin(u * 11.7 * f + ph[1]) * 0.3 + Math.sin(u * 23.9 * f + ph[2]) * 0.2;
    /* Two sheets, a far one and a near one. Each is drawn twice: once coarse and
       stretched back to size, which is the soft body of the light, and once as
       thin rays over it, which is its grain. */
    const sheet = (c, depth, reach, gain, wMin, wMax) => {
      let x = -30;
      while (x < W + 30) {
        const w = wMin + rnd() * (wMax - wMin);
        const u = x / Math.max(W, vh);
        const d = Math.abs(x - cx);
        /* tall at the sides, low and faint toward him */
        const side = smooth(Math.min(0.1 * vh, 0.2 * W), Math.max(0.5 * W, 0.24 * vh), d);
        const fold = Math.pow(0.5 + 0.5 * wave(u + depth * 0.37, depth ? 1 : 0.6), 1.7);
        const tall = vh * reach * (0.14 + 0.86 * Math.sqrt(side)) * (0.4 + 0.6 * fold) * (0.85 + 0.3 * rnd());
        const hem = hz - 0.03 * vh - depth * 0.025 * vh + wave(u * 0.8 + depth * 1.3, 0.5) * 0.06 * vh * (0.3 + 0.7 * side);
        const a = gain * (0.12 + 0.88 * side) * (0.2 + 0.8 * fold) * (0.6 + 0.4 * rnd()) * (0.2 + 0.8 * smooth(Math.min(0.1 * vh, 0.2 * W), Math.min(0.34 * vh, 0.45 * W), d));
        const g = c.createLinearGradient(0, hem, 0, hem - tall);
        g.addColorStop(0, rgba(mix(P.gold, P.star, 0.4), 0.85 * a));
        g.addColorStop(0.05, rgba(P.gold, 0.7 * a));
        g.addColorStop(0.18, rgba(mix(P.gold, P.ember, 0.75), 0.5 * a));
        g.addColorStop(0.4, rgba(mix(P.ember, P.violet, 0.8), 0.46 * a));
        g.addColorStop(0.7, rgba(mix(P.violet, P.blue, 0.55), 0.26 * a));
        g.addColorStop(1, rgba(P.blue, 0));
        c.fillStyle = g;
        c.fillRect(x, hem - tall, w + 1, tall);
        /* the hem's light spills a little under it */
        const f = c.createLinearGradient(0, hem, 0, hem + 0.06 * vh);
        f.addColorStop(0, rgba(P.gold, 0.45 * a));
        f.addColorStop(1, rgba(P.ember, 0));
        c.fillStyle = f;
        c.fillRect(x, hem, w + 1, 0.06 * vh);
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
    sheet(sc, 0, 1.08, 0.95, 30, 70);
    sheet(sc, 1, 0.74, 1.15, 20, 50);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(soft, 0, 0, W, H);
    sheet(ctx, 0, 1.08, 0.2, 2, 9);
    sheet(ctx, 1, 0.74, 0.3, 2, 6);
    /* the ground under the hem goes back to night */
    ctx.globalCompositeOperation = 'source-over';
    const g = ctx.createLinearGradient(0, hz + 0.03 * vh, 0, hz + 0.2 * vh);
    g.addColorStop(0, rgba(P.ink, 0));
    g.addColorStop(1, rgba(P.ink, 0.6));
    ctx.fillStyle = g;
    ctx.fillRect(0, hz, W, H - hz);
  }
}
