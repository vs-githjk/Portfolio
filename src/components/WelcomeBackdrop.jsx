import { useEffect, useRef } from 'react';

/* The sky behind the first screen: deep space with one soft band of aurora where
   gold and ember red melt into the page's blue. It lives in the fixed background
   stack, under the hologram's canvas, so the figure stands in front of it; it is
   moved with the scroll so it leaves with the welcome, and fades as the greeting
   does.

   No shapes: the band is a few large, soft gradients (clouds of ember low at the
   sides, gold above them, a violet haze joining them to the blue) blurred as one
   layer, with a fine grain over it so it reads as painted light and not as a
   gradient. It is strongest toward the sides: the middle belongs to the blue of
   the figure. (A mountain range and a sun stood here for an hour: "that doesn't
   make sense ... seems like a work in progress". Do not bring back hard shapes.)
   Plain CSS. The one canvas here is 2D and is used only by the trial skies. */
export default function WelcomeBackdrop() {
  const ref = useRef(null);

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

    /* Trial skies (?sky=1|2|3|4; lib/skyPaint.js): a night painted once on a 2D
       canvas, asked for here, after the first paint, and only with the switch.
       Without it the sky is the aurora band, as before. */
    const kind = Number(new URLSearchParams(window.location.search).get('sky'));
    let timer = 0;
    let dead = false;
    let onSize = null;
    if (kind >= 1 && kind <= 4 && !document.documentElement.hasAttribute('data-plain')) {
      const canvas = node.querySelector('.room-stars');
      import('../lib/skyPaint.js').then(({ paintSky }) => {
        if (dead) return;
        let seen = 0;
        const paint = () => {
          const w = window.innerWidth;
          if (w === seen) return; /* a phone's bar hiding changes the height only */
          seen = w;
          const dpr = Math.min(window.devicePixelRatio || 1, w < 760 ? 1.5 : 2);
          paintSky(canvas, kind, w, Math.round(window.innerHeight * 1.4), dpr);
          node.dataset.sky = String(kind);
        };
        onSize = () => {
          clearTimeout(timer);
          timer = setTimeout(paint, 180);
        };
        paint();
        window.addEventListener('resize', onSize, { passive: true });
      });
    }
    return () => {
      dead = true;
      clearTimeout(timer);
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (onSize) window.removeEventListener('resize', onSize);
    };
  }, []);

  return (
    <div className="bg-room" ref={ref}>
      <span className="room-aurora" />
      <canvas className="room-stars" />
      <span className="room-grain" />
    </div>
  );
}
