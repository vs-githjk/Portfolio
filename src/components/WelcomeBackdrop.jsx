import { useEffect, useRef } from 'react';
import { useSwitch } from '../shell/switches';

/* The sky behind the first screen: a night, near black, with the light kept low.
   He stands at the edge of a world (the curve of its night side under the plate,
   first light along it, brightest behind his feet); the galaxy is a quiet arc
   across the top; a few rays of the aurora stand at the far left and right. It
   lives in the fixed background stack, under the hologram's canvas, so the figure
   stands in front of it; it is moved with the scroll so it leaves with the
   welcome, and fades as the greeting does.

   One still 2D canvas (lib/skyPaint.js), painted once and again only when the
   window's width or the layout under it changes. The painter is a chunk of its
   own, asked for here, after the first paint: the greeting never waits for it.
   Not under ?plain, and without scripts the stylesheet hides the whole layer.
   (The sky was a band of aurora across most of the frame until Dec 4 2026:
   "grander darker glorious background, this falls flat". A mountain range and a
   sun stood here before that: "that doesn't make sense". The curve is light on
   night, not a landscape; do not bring back hard shapes.) */
export default function WelcomeBackdrop() {
  const ref = useRef(null);
  const plain = useSwitch('plain');

  useEffect(() => {
    const node = ref.current;
    let raf = 0;
    const place = () => {
      raf = 0;
      const y = window.scrollY;
      const h = window.innerHeight;
      if (y > h * 1.5) {
        node.style.visibility = 'hidden';
        return;
      }
      node.style.visibility = '';
      node.style.transform = `translate3d(0, ${-y}px, 0)`;
      node.style.opacity = Math.max(0, 1 - y / (h * 0.55)).toFixed(3);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(place);
    };
    place();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  /* The painter. Plain view (?plain, or the World switch) never asks for it; the
     short wait lets that switch be read before the chunk is requested. */
  useEffect(() => {
    if (plain) return undefined;
    const node = ref.current;
    const root = document.documentElement;
    let timer = 0;
    let dead = false;
    let watch = null;
    let onSize = null;
    const start = setTimeout(() => {
      const canvas = node.querySelector('.room-stars');
      import('../lib/skyPaint.js').then(({ paintSky }) => {
        if (dead) return;
        let seen = '';
        const paint = () => {
          const w = window.innerWidth;
          const box = canvas.getBoundingClientRect();
          if (!box.width) return; /* the layer is hidden (no WebGL): nothing to paint */
          /* the cards' names, in the canvas's own pixels: the sky keeps out of them */
          const labels = [...document.querySelectorAll('.hub-card figcaption')]
            .map((el) => el.getBoundingClientRect())
            .filter((r) => r.width > 0)
            .map((r) => ({ x: Math.round(r.left - box.left), y: Math.round(r.top - box.top), w: Math.round(r.width), h: Math.round(r.height) }));
          /* a phone's bar hiding changes the height only: the sky stays as it is */
          const now = `${w}|${labels.map((r) => `${Math.round(r.x / 8)},${Math.round(r.y / 8)}`).join(';')}`;
          if (now === seen) return;
          seen = now;
          const dpr = Math.min(window.devicePixelRatio || 1, w < 760 ? 1.5 : 2);
          paintSky(canvas, w, Math.round(box.height), dpr, labels);
          node.dataset.sky = 'on';
        };
        const later = () => {
          clearTimeout(timer);
          timer = setTimeout(paint, 180);
        };
        paint();
        onSize = later;
        window.addEventListener('resize', onSize, { passive: true });
        /* the plate's place arrives from the hologram's layout (lib/face.js writes
           it on the root) and moves the canvas under the names */
        watch = new MutationObserver(later);
        watch.observe(root, { attributes: true, attributeFilter: ['style', 'data-holo'] });
      });
    }, 80);
    return () => {
      dead = true;
      clearTimeout(start);
      clearTimeout(timer);
      if (watch) watch.disconnect();
      if (onSize) window.removeEventListener('resize', onSize);
    };
  }, [plain]);

  return (
    <div className="bg-room" ref={ref}>
      <canvas className="room-stars" />
      <span className="room-grain" />
    </div>
  );
}
