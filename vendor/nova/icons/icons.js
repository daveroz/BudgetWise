/*
 * Nova's icons, as the driver display draws them: thin lines on a 24-unit grid with square ends and sharp corners,
 * one colour (currentColor). Circles stay round where the thing is round (a clock, a globe, a ball); everything else
 * is drawn in straight runs. Chosen (the open tab, play on a lit button) an icon is drawn heavier, and its solid parts
 * (play's triangle, a battery's charge) fill in.
 *
 *   <i data-i="clock"></i>                  1.5 units
 *   <i data-i="clock" data-on></i>          chosen: 2 units, solid parts filled
 *   <i data-i="refresh" data-w="1.8"></i>   another weight
 *   NovaIcons.render();                     fills in every <i data-i> on the page
 *   NovaIcons.svg('globe', { on: true, weight: 1.6 })
 *
 * Each icon has `d` (lines) and may have `solid` (shapes filled when chosen, outlined otherwise) and `dot` (always
 * filled: a point, a hole).
 */
(function (root) {
  const circle = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
  const sq = (x, y, s) => `M${x - s / 2} ${y - s / 2}h${s}v${s}h${-s}Z`;

  const ICONS = {
    // ---- places and time
    globe: { d: [circle(12, 12, 9), 'M12 3c-2.6 2.6-4 5.6-4 9s1.4 6.4 4 9M12 3c2.6 2.6 4 5.6 4 9s-1.4 6.4-4 9', 'M3 12h18'] },
    clock: { d: [circle(12, 12, 9), 'M12 7v5l3.5 2'] },
    stopwatch: { d: [circle(12, 13.5, 7.5), 'M12 13.5V9.5M10 2.5h4M12 2.5V6M18.5 6.5l1.5-1.5'] },
    calendar: { d: ['M3.5 5.5h17v15h-17z', 'M3.5 10h17M8 3v5M16 3v5'], dot: [sq(8, 14, 2)] },
    history: { d: ['M4.5 12a7.5 7.5 0 1 0 2.2-5.3', 'M4 4.5V9h4.5', 'M12 8v4.5l3 1.8'] },
    sun: { d: [circle(12, 12, 4), 'M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8'] },
    moon: { d: ['M19.5 14.5A8 8 0 1 1 9.5 4.5a6.5 6.5 0 0 0 10 10z'] },
    pin: { d: ['M12 21.5s-6.5-6.2-6.5-11.5a6.5 6.5 0 0 1 13 0c0 5.3-6.5 11.5-6.5 11.5z'], dot: [sq(12, 10, 3)] },
    map: { d: ['M3 6l6-2.5 6 2.5 6-2.5v14.5l-6 2.5-6-2.5-6 2.5z', 'M9 3.5v14.5M15 6v14.5'] },

    // ---- money and trips
    rates: { d: ['M4 8h15l-4-4', 'M20 16H5l4 4'] },
    swap: { d: ['M8 20V5L4 9', 'M16 4v15l4-4'] },
    card: { d: ['M3 5.5h18v13H3z', 'M3 9.5h18M6.5 14.5H10'] },
    cash: { d: ['M2.5 6.5h19v11h-19z', circle(12, 12, 2.6)] },
    plan: { d: ['M3 7h18v13H3z', 'M9 7V4h6v3'] },
    case: { d: ['M6.5 8h11v12h-11z', 'M9.5 8V3.5h5V8', 'M8 21.5v-1.5M16 21.5v-1.5', 'M9.5 15h5'] },
    person: { d: [circle(12, 8, 3.5), 'M5 20.5c0-4 3-7 7-7s7 3 7 7'] },
    group: { d: [circle(9, 8.5, 3), 'M3.5 19.5c0-3.3 2.4-6 5.5-6s5.5 2.7 5.5 6', 'M15 5.8a3 3 0 0 1 0 5.6M17 13.8c2 .7 3.5 2.9 3.5 5.7'] },

    // ---- charts and signals
    summary: { d: ['M5 20V11M12 20V4M19 20v-6'] },
    chart: { d: ['M4 20.5h16', 'M6.5 17V12M12 17V6M17.5 17V9.5'] },
    levels: { d: ['M5 20V14M9.67 20V8M14.33 20V11M19 20V4'] },
    wave: { d: ['M3 16l5-6 4 3.5L17 7l4 4.5'] },
    status: { d: ['M3 12h4l2.5-6 5 12 2.5-6h4'] },
    sparkle: { d: ['M12 3v5M12 16v5M3 12h5M16 12h5'], dot: [sq(12, 12, 2.5)] },
    bell: { d: ['M6 17V10.5a6 6 0 0 1 12 0V17', 'M4 17h16', 'M10 20.5h4'] },
    alert: { d: ['M12 3.5L21.5 20h-19z', 'M12 10v4.5'], dot: [sq(12, 17, 1.6)] },
    info: { d: [circle(12, 12, 8.5), 'M12 11v5'], dot: [sq(12, 8.2, 1.6)] },
    battery: { d: ['M3 7.5h16v9H3z', 'M21 10.5v3'], solid: ['M5.5 10h7v4h-7z'] },
    ball: { d: [circle(12, 12, 9)], solid: [circle(12, 12, 4.2)] },
    rain: { d: ['M6.5 15.5a4 4 0 0 1-.4-8A6 6 0 0 1 17.5 8a3.8 3.8 0 0 1 0 7.5z', 'M8 18.5l-1 2.5M12 18.5l-1 2.5M16 18.5l-1 2.5'] },
    drop: { d: ['M12 3.5s6 6.4 6 10.5a6 6 0 0 1-12 0c0-4.1 6-10.5 6-10.5z'] },
    radar: { d: [circle(12, 12, 9), circle(12, 12, 5), 'M12 12l6.4-6.4'], dot: [sq(12, 12, 2)] },
    thermo: { d: ['M10 14.5V4.5h4v10', circle(12, 17.5, 3.5), 'M12 9v8'] },

    // ---- media
    play: { d: [], solid: ['M7 4.5v15L19.5 12z'] },
    pause: { d: [], solid: ['M6.5 5h4v14h-4zM13.5 5h4v14h-4z'] },
    prev: { d: ['M5.5 5v14'], solid: ['M18.5 5v14L8.5 12z'] },
    next: { d: ['M18.5 5v14'], solid: ['M5.5 5v14l10-7z'] },
    note: { d: ['M9 18V5l11-2v13', circle(6.5, 18, 2.5), circle(17.5, 16, 2.5)] },
    mic: { d: ['M9 3h6v10H9z', 'M5.5 11a6.5 6.5 0 0 0 13 0', 'M12 17.5V21M8.5 21h7'] },
    volume: { d: ['M3.5 9h4l5-4.5v15l-5-4.5h-4z', 'M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11'] },
    image: { d: ['M3.5 4.5h17v15h-17z', 'M3.5 16l5-5 4 4 2.5-2.5 5.5 5.5'], dot: [sq(15.5, 9, 2.4)] },
    camera: { d: ['M3 7.5h4l1.5-2.5h7L17 7.5h4v12H3z', circle(12, 13.5, 3.8)] },
    tv: { d: ['M3 5h18v12H3z', 'M8 20.5h8M12 17v3.5'] },

    // ---- things to do
    plus: { d: ['M12 5v14M5 12h14'] },
    minus: { d: ['M5 12h14'] },
    equal: { d: ['M5 9h14M5 15h14'] },
    close: { d: ['M6 6l12 12M18 6L6 18'] },
    check: { d: ['M5 12.5l4.5 4.5L19 7.5'] },
    chevron: { d: ['M9 6l6 6-6 6'] },
    back: { d: ['M20 12H5M11 5l-7 7 7 7'] },
    arrow: { d: ['M4 12h15M13 5l7 7-7 7'] },
    refresh: { d: ['M19.5 12a7.5 7.5 0 1 1-2.2-5.3', 'M19.5 4v4.5H15'] },
    pencil: { d: ['M14.5 5.5l4 4L8.5 19.5h-4v-4z'] },
    copy: { d: ['M8.5 8.5h11v11h-11z', 'M15.5 8.5V4.5h-11v11h4'] },
    trash: { d: ['M4.5 6.5h15M9.5 6.5v-2h5v2M6.5 6.5l1 14h9l1-14M10.5 10v7M13.5 10v7'] },
    download: { d: ['M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14'] },
    upload: { d: ['M12 15V4M7.5 8.5L12 4l4.5 4.5M5 19.5h14'] },
    share: { d: ['M12 15V3.5M8 7.5l4-4 4 4', 'M6 11H4.5v9.5h15V11H18'] },
    link: { d: ['M10 14l4-4', 'M8.5 11l-3 3a3.5 3.5 0 0 0 5 5l3-3M15.5 13l3-3a3.5 3.5 0 0 0-5-5l-3 3'] },
    search: { d: [circle(10.5, 10.5, 6.5), 'M15.5 15.5l5 5'] },
    settings: { d: ['M4 7h10M18 7h2M4 17h2M10 17h10', 'M14 4.5h4v5h-4zM6 14.5h4v5H6z'] },
    filter: { d: ['M3.5 5h17l-6.5 7.5v6l-4 2v-8z'] },
    list: { d: ['M9 6.5h11M9 12h11M9 17.5h11'], dot: [sq(5, 6.5, 2), sq(5, 12, 2), sq(5, 17.5, 2)] },
    more: { d: [], dot: [sq(5.5, 12, 2.4), sq(12, 12, 2.4), sq(18.5, 12, 2.4)] },
    widgets: { d: ['M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z'] },
    apps: { d: [], dot: [sq(6, 6, 3.2), sq(12, 6, 3.2), sq(18, 6, 3.2), sq(6, 12, 3.2), sq(12, 12, 3.2), sq(18, 12, 3.2), sq(6, 18, 3.2), sq(12, 18, 3.2), sq(18, 18, 3.2)] },
    home: { d: ['M3.5 11L12 3.5l8.5 7.5', 'M6 9v11.5h4.5v-6h3v6H18V9'] },
    lock: { d: ['M5 10.5h14v10H5z', 'M8 10.5V7a4 4 0 0 1 8 0v3.5'], dot: [sq(12, 15.5, 2)] },
    eye: { d: ['M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z', circle(12, 12, 3)] },
    power: { d: ['M12 3v8', 'M7 5.8a8 8 0 1 0 10 0'] },
    bolt: { d: ['M13.5 2.5L5 13.5h6.5l-1 8 8.5-11H12.5z'] },
    wifi: { d: ['M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.5 16a5 5 0 0 1 7 0'], dot: [sq(12, 19.5, 2.2)] },
    bluetooth: { d: ['M7 7.5l10 9-5 4.5v-18l5 4.5-10 9'] },
    star: { d: ['M12 3l2.7 6 6.3.6-4.8 4.3 1.4 6.4L12 17l-5.6 3.3 1.4-6.4L3 9.6l6.3-.6z'] },
  };

  let uid = 0;
  /** An icon's SVG: `opts.weight` (1.5), `opts.on` (chosen: heavier, solid parts filled), `opts.size` (px). */
  function svg(name, opts) {
    opts = opts || {};
    const ic = ICONS[name];
    if (!ic) return '';
    const on = !!(opts.on || opts.filled);
    const w = opts.weight || (on ? 2 : 1.5);
    const size = opts.size ? ` width="${opts.size}" height="${opts.size}"` : '';
    const line = (d) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="square" stroke-linejoin="miter" stroke-miterlimit="10"/>`;
    const parts = (ic.d || []).map(line);
    for (const d of ic.solid || []) parts.push(on ? `<path d="${d}" fill="currentColor"/>` : line(d));
    for (const d of ic.dot || []) parts.push(`<path d="${d}" fill="currentColor"/>`);
    uid++;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"${size} aria-hidden="true">${parts.join('')}</svg>`;
  }

  /** Fills in every <i data-i="name"> under `scope`. */
  function render(scope) {
    (scope || document).querySelectorAll('i[data-i]').forEach((el) => {
      el.innerHTML = svg(el.dataset.i, { on: el.hasAttribute('data-on') || el.hasAttribute('data-filled'), weight: +el.dataset.w || undefined });
      el.classList.add('icon');
    });
  }

  root.NovaIcons = { ICONS, NAMES: Object.keys(ICONS), svg, render };
})(typeof window !== 'undefined' ? window : globalThis);
