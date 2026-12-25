/*
 * The planner's motion, after the car's lights: bars lighting up and columns growing, lines drawing themselves,
 * figures counting up, pages rising from the bottom, a light opening along the top and gliding along the tab bar, a
 * light sweeping through the word chosen in a switch or strip, a light running once round a round button; and beside the lights, a screen putting itself
 * together one piece at a time (see "a screen assembling itself"). All of it with the Web Animations API, so the page's redraws (js/morph.js rewrites
 * attributes) never cut an animation short, and every animation ends where the page already is: nothing is left
 * applied afterwards. With "reduce motion" on, nothing moves and numbers show straight away.
 */
(function (root) {
  const EASE = 'cubic-bezier(.2,.8,.2,1)';
  // an ease-out (quadratic) whose end isn't drawn out: what moves with it looks still only in its last few frames, so
  // a chart and a figure that end together are seen to end together, when they should
  const LAND = 'cubic-bezier(.5,1,.89,1)';
  const land = (t) => 1 - (1 - t) * (1 - t);
  const still = () => root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /*
   * The clock. Motion that answers a tap counts its delays from the tap itself (`at`; the app gives the moment the
   * finger touched), so the time the page takes to redraw, longer on a slow phone, comes out of the motion instead of
   * being added to it: a start-up still ends when it should. Without a tap, motion starts with the first frame it is
   * drawn in, the count-ups too.
   */
  let zero = null, held = null;
  /** Runs `fn`, timing all the motion it starts from the moment `t` (performance.now()'s clock, as an event's timeStamp). */
  function at(t, fn) {
    const before = zero;
    zero = isFinite(t) && t > 0 && t <= performance.now() ? t : null;
    try { fn(); } finally { zero = before; }
  }
  /*
   * Held motion, for what is still below the fold: what `fn` starts waits at its first frame (a figure at nothing, a
   * line not drawn yet) until the returned function is called, and then plays from that moment, its delays and all.
   */
  function hold(fn) {
    const before = held, mine = [];
    held = mine;
    try { fn(); } finally { held = before; }
    return () => mine.forEach((go) => go());
  }
  function run(el, frames, o) {
    const a = el.animate(frames, o);
    if (held) { a.pause(); held.push(() => a.playState === 'paused' && a.play()); } // one cancelled meanwhile stays so
    else if (zero != null && root.document && document.timeline) a.startTime = zero; // the same clock as performance.now()
    return a;
  }

  /** Plays keyframes on an element after cancelling what it was playing; holds the first frame through any delay. */
  function play(el, frames, o) {
    if (!el || !el.animate || still()) return null;
    for (const a of el.getAnimations ? el.getAnimations() : []) if (!o || !o.pseudoElement || a.effect && a.effect.pseudoElement === o.pseudoElement) a.cancel();
    return run(el, frames, Object.assign({ easing: EASE, fill: 'backwards' }, o));
  }

  // ---------------------------------------------------------------- numbers that count up
  const counts = new Set();
  const FRAME = 17; // ms, one frame at 60 Hz
  /** Counts an element's figure up from nothing (or from `was`, the figure it showed before); it reads its target from
   *  data-n each frame, so a redraw midway is fine. */
  function countUp(el, format, delay, duration, was) {
    if (!el) return;
    for (const c of counts) if (c.el === el) counts.delete(c);
    if (still()) return;
    const base = isFinite(was) ? +was : 0;
    // from the tap, or else from the first frame, as the animations beside it start
    const c = { el, format, base, from: held ? null : zero, delay: delay || 0, t0: null, dur: duration || 1000 };
    el.textContent = format(base);
    // held, it counts once let go, unless a redraw has put the figure back meanwhile
    if (held) held.push(() => { if (el.isConnected && el.textContent === format(base)) { counts.add(c); tick(); } });
    else { counts.add(c); tick(); }
  }
  let ticking = false;
  function tick() {
    if (ticking) return;
    ticking = true;
    let prev = 0;
    requestAnimationFrame(function frame(now) {
      const gap = prev ? Math.max(FRAME, now - prev) : FRAME; // how far off the next frame is likely to be
      prev = now;
      for (const c of counts) {
        const live = c.el.isConnected ? +c.el.dataset.n : NaN;
        if (!isFinite(live)) { counts.delete(c); continue; }
        if (c.t0 == null) c.t0 = (c.from != null ? c.from : now) + c.delay;
        // the last figure is shown on the frame before the end, never on one after it
        const t = now + gap >= c.t0 + c.dur ? 1 : Math.max(0, (now - c.t0) / c.dur), k = land(t);
        c.el.textContent = c.format(c.base + (live - c.base) * k);
        if (t >= 1) counts.delete(c);
      }
      if (counts.size) requestAnimationFrame(frame); else ticking = false;
    });
  }

  // ---------------------------------------------------------------- the summary's chart
  /*
   * Its figure counts up, its bar lights up left to right and its category rows fill, one after another. Each starts
   * when its own `CHART` time comes, and all of them land together at SETTLED after the tap: the figure's last count,
   * every part of the bar and every row, whatever their number, so the whole chart is seen to settle at once. The
   * plan's driver display settles at the same moment, so the two pages' start-ups last as long as each other.
   */
  const SETTLED = 1200;
  const CHART = { count: 225, bar: 315, barStep: 70, rows: 390, rowStep: 60 };
  const until = (start, step) => (i) => SETTLED - start - i * step; // the duration that ends piece i at SETTLED
  function chart(root, format) {
    if (!root) return;
    countUp(root.querySelector('.sum-fig .total'), format, CHART.count, SETTLED - CHART.count);
    ignite(root.querySelectorAll('.bar span'), CHART.bar, CHART.barStep, until(CHART.bar, CHART.barStep));
    fill(root.querySelectorAll('.band-track span'), CHART.rows, CHART.rowStep, until(CHART.rows, CHART.rowStep));
  }

  // ---------------------------------------------------------------- pages
  /** Blocks rise into place one after another. */
  function rise(els, delay) {
    Array.from(els || []).forEach((el, i) => play(el, [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 560, delay: (delay || 0) + i * 45 }));
  }
  /** A page rises from the bottom as it fades in, its blocks following one after another. */
  function pageIn(page) {
    if (!page) return;
    play(page, [{ opacity: 0, transform: 'translateY(28px)' }, { opacity: 1, transform: 'none' }], { duration: 520 });
    rise(Array.from(page.children).slice(0, 12), 0);
  }
  /** The light opening along the top from the chosen tab (`origin`, a fraction of the width), and gliding along the
   *  tab bar from the last one. */
  function navigate(sweep, glide, from, to, count, origin) {
    if (sweep) {
      sweep.style.transformOrigin = `${(origin == null ? (to + 0.5) / count : origin) * 100}% 50%`;
      play(sweep, [{ transform: 'scaleX(0)', opacity: 1 }, { transform: 'scaleX(1)', opacity: 1, offset: 0.6 }, { transform: 'scaleX(1)', opacity: 0 }], { duration: 720 });
    }
    if (glide) {
      play(glide, [{ transform: `translateX(${from * 100}%)`, opacity: 0 }, { opacity: 1, offset: 0.15 }, { transform: `translateX(${to * 100}%)`, opacity: 1, offset: 0.7 },
        { transform: `translateX(${to * 100}%)`, opacity: 0 }], { duration: 900, easing: 'ease' });
    }
  }

  // ---------------------------------------------------------------- controls
  /** A light sweeping once through a chosen word (lit in the accent by css/app.css) as it lifts into place. */
  function sweep(els, delay, duration) {
    many(els).forEach((el) => play(el, [{ backgroundPosition: '100% 0', transform: 'translateY(4px)' }, { backgroundPosition: '0% 0', transform: 'none' }],
      { duration: duration || 720, easing: LAND, delay: delay || 0 }));
  }
  /** A round button dips, and a light runs once round its ring. */
  function ring(btn) {
    if (!btn) return;
    play(btn, [{ transform: 'scale(.88)' }, { transform: 'scale(1)' }], { duration: 300 });
    play(btn, [{ opacity: 1, transform: 'rotate(-90deg)' }, { opacity: 1, offset: 0.75 }, { opacity: 0, transform: 'rotate(270deg)' }],
      { duration: 760, easing: 'ease-out', pseudoElement: '::after' });
  }
  /** A number rolls up into place. */
  function roll(el) { play(el, [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 420 }); }

  // ---------------------------------------------------------------- charts
  // a duration in ms, or for each bar its own: (i) => ms
  const lasting = (duration, i, ms) => typeof duration === 'function' ? duration(i) : duration || ms;
  /** Bars light up one after another, left to right, with a brief bright flash. */
  function ignite(spans, delay, step, duration) {
    Array.from(spans).forEach((s, i) => play(s, [{ transform: 'scaleX(0)', filter: 'brightness(2.6)' }, { transform: 'scaleX(1)', filter: 'brightness(2.2)', offset: 0.55 },
      { transform: 'scaleX(1)', filter: 'brightness(1)' }], { duration: lasting(duration, i, 760), easing: LAND, delay: (delay || 0) + i * (step == null ? 110 : step) }));
  }
  /** Bars fill from the left. */
  function fill(spans, delay, step, duration) {
    Array.from(spans).forEach((s, i) => play(s, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: lasting(duration, i, 820), easing: LAND, delay: (delay || 0) + i * (step == null ? 90 : step) }));
  }

  /*
   * A line chart draws itself from the left: its marks (a `.sweep` group, whose box spans the part drawn) are uncovered
   * left to right, and each dot on them (`data-at`, how far along the sweep it sits, 0 to 1) pops in as the line reaches
   * it, the last one landing at `end`.
   */
  const POP = 200;
  function pop(el, delay) {
    play(el, [{ opacity: 0, transform: 'scale(0.2)' }, { opacity: 1, transform: 'scale(1.35)', offset: 0.6 }, { opacity: 1, transform: 'scale(1)' }],
      { duration: POP, easing: 'ease-out', delay: delay || 0 });
  }
  function draw(svg, delay, end) {
    if (!svg) return;
    const dur = Math.max(1, end - POP - delay);
    play(svg.querySelector('.sweep'), [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: dur, easing: LAND, delay });
    // LAND is close to 1 - (1 - t)², so the line is a fraction p along at t = 1 - √(1 - p)
    svg.querySelectorAll('[data-at]').forEach((el) => pop(el, delay + dur * (1 - Math.sqrt(1 - Math.max(0, Math.min(1, +el.dataset.at))))));
  }

  /** Columns grow from the bottom. */
  function grow(els, delay, step, duration) {
    Array.from(els).forEach((s, i) => play(s, [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { duration: lasting(duration, i, 820), easing: LAND, delay: (delay || 0) + i * (step == null ? 30 : step) }));
  }

  // ---------------------------------------------------------------- a screen assembling itself
  /*
   * The second language, beside the lights: a screen puts itself together top to bottom, one piece at a time. A title
   * wipes in behind a soft edge, brightening as it goes; small type lights up before its figure; a big figure comes into
   * focus as it counts; the rows, tiles and cells of a list arrive one after another; a filled button grows out from its
   * centre; a soft clay light spreads from the main cards' top corners as they
   * land, and stays there. These move other elements than the lights do (or a card's ::before), so neither cuts the
   * other short, and like them they end where the page already is.
   */
  const many = (x) => (!x ? [] : x.nodeType ? [x] : Array.from(x));
  const SOFT = 'linear-gradient(90deg, #000 40%, rgb(0 0 0 / 0) 60%)';
  const MASK = root.CSS && CSS.supports && CSS.supports('mask-image', SOFT) ? 'mask' : 'webkitMask';
  /** A title wipes in from the left behind a soft edge, from dim to its own colour. */
  function wipe(el, delay, duration) {
    const at = (pos, o) => ({ [MASK + 'Image']: SOFT, [MASK + 'Size']: '250% 100%', [MASK + 'Position']: pos, [MASK + 'Repeat']: 'no-repeat', opacity: o });
    many(el).forEach((t) => play(t, [at('100% 0', 0.3), at('0% 0', 1)], { duration: duration || 620, easing: LAND, delay: delay || 0 }));
  }
  /** Small type lights up one after another: from nothing, through dim, to its own colour. */
  function light(els, delay, step) {
    many(els).forEach((el, i) => play(el, [{ opacity: 0 }, { opacity: 0.4, offset: 0.4 }, { opacity: 1 }],
      { duration: 380, easing: 'linear', delay: (delay || 0) + i * (step == null ? 60 : step) }));
  }
  /** A figure comes into focus: blurred and dim, then sharp. */
  function focus(els, delay, duration) {
    many(els).forEach((el) => play(el, [{ filter: 'blur(6px)', opacity: 0.25 }, { filter: 'blur(0px)', opacity: 1 }], { duration: duration || 520, easing: LAND, delay: delay || 0 }));
  }
  /** The pieces of a list arrive one after another, each rising a little as it fades in (`duration` as fill's). */
  function cascade(els, delay, step, duration) {
    many(els).forEach((el, i) => play(el, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }],
      { duration: lasting(duration, i, 420), easing: LAND, delay: (delay || 0) + i * (step == null ? 50 : step) }));
  }
  /** A button grows out from its centre: a dot first (a round button) or a hairline (`radius` given, a square one). */
  function spread(el, delay, duration, radius) {
    if (!el) return;
    const round = radius == null, h = el.offsetHeight, r = round ? h / 2 : radius, side = round ? `calc(50% - ${h / 2}px)` : '50%';
    play(el, [{ clipPath: `inset(0 ${side} 0 ${side} round ${r}px)`, opacity: 0 }, { opacity: 1, offset: 0.2 }, { clipPath: `inset(0 0 0 0 round ${r}px)`, opacity: 1 }],
      { duration: duration || 480, easing: LAND, delay: delay || 0 });
  }
  /** A soft clay light spreads from a card's top corner as it lands, to where it stays (its ::before, css/app.css). */
  function bloom(els, delay, duration) {
    many(els).forEach((el, i) => play(el, [{ opacity: 0, transform: 'scale(0.6)' }, { opacity: 1, transform: 'scale(1)' }],
      { duration: duration || 760, easing: LAND, delay: (delay || 0) + i * 120, pseudoElement: '::before' }));
  }

  root.Motion = { at, hold, chart, countUp, pageIn, rise, navigate, sweep, ring, roll, ignite, fill, grow, draw, pop, still, SETTLED,
    wipe, light, focus, cascade, spread, bloom };
})(typeof window !== 'undefined' ? window : globalThis);
