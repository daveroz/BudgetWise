/*
 * Budgetwise: the Finance Book workbook as a phone app, in Nova 2 (black and steps of grey, square edges, round icon
 * buttons, the car's lights in its motion). Four pages, drawn from the state on every change and patched into place
 * (js/morph.js); motion in js/motion.js.
 *
 *   Planner   one planner a year, as many years as you like: the year in twelve columns, how much of the chosen month's
 *             income is assigned and what is left over; then income, expenses, savings and debt one at a time, each
 *             line an amount a month, so much a week, or the same as another line
 *   Spending  the pay period running now: each tracked expense's budget, what has gone and what is left; the next
 *             one too, for a payday that comes early, and the ones before it
 *   Balance   what you have, what is set aside, what is free; savings pots and their year-end estimates; funds;
 *             the salary over the years, under a net pay calculator for Colombia
 *   Settings  Google Drive backups (in the Android app), backup files, payday, currency, debt capacity
 */
(function () {
  const M = MonthModel, S = MonthStore, I = MonthI18n, T = I.T, MO = Motion;
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const A = () => window.MonthAndroid || null;

  // ---------------------------------------------------------------- formatting
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nf0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
  /** A whole amount, Nova's digits: 16,500,000; a minus sign when below zero. */
  const money = (v) => (isFinite(v) ? (Math.round(v) < 0 ? '−' : '') + nf0.format(Math.abs(Math.round(v)) || 0) : '--');
  const pct = (share) => (share == null || !isFinite(share) ? '–' : share > 0 && share < 0.005 ? '<1%' : Math.round(share * 100) + '%');
  /** An amount that counts up from nothing as its page, section or dialog comes in (countIn), its value in data-n. */
  const num = (v) => (isFinite(v) ? `<span class="num" data-n="${Math.round(v)}">${money(v)}</span>` : money(v));
  const loc = () => (I.lang === 'es' ? 'es-CO' : 'en-GB');
  const monthName = (m, style) => new Date(2000, m, 1).toLocaleDateString(I.lang === 'es' ? 'es-CO' : 'en-US', { month: style || 'short' }).replace('.', '');
  const dayMonth = (d) => d.toLocaleDateString(loc(), { day: 'numeric', month: 'short' }).replace('.', '');
  const longDate = (d) => d.toLocaleDateString(loc(), { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '');
  const range = (p) => `${dayMonth(p.start)} – ${dayMonth(p.end)}`;
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const fromIso = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
  function group(raw) {
    const s = String(raw).replace(/[^0-9.]/g, '');
    const dot = s.indexOf('.');
    const int = (dot < 0 ? s : s.slice(0, dot)).replace(/^0+(?=\d)/, '');
    const dec = dot < 0 ? null : s.slice(dot + 1).replace(/\./g, '').slice(0, 2);
    return int.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (dec == null ? '' : '.' + dec);
  }
  const shown = (v) => (v == null || v === '' || !isFinite(v) ? '' : (v < 0 ? '-' : '') + group(String(Math.round(Math.abs(v) * 100) / 100)));
  const parse = (s) => { const t = String(s).replace(/,/g, '').trim(); if (!t || t === '.') return null; const n = Number(t); return isFinite(n) ? n : null; };
  /** A formula as it reads: 480000 + 95000 × 1.19. */
  const pretty = (f) => String(f).replace(/\*/g, ' × ').replace(/\//g, ' ÷ ').replace(/([^eE(,\s])([+-])/g, '$1 $2 ').replace(/\s+/g, ' ').trim();
  function ago(ts) {
    if (!ts) return T('never');
    const s = (Date.now() - ts) / 1000;
    if (s < 60) return T('just now');
    if (s < 3600) return T('{n} min ago', { n: Math.floor(s / 60) });
    if (s < 86400) return T('{n} h ago', { n: Math.floor(s / 3600) });
    return new Date(ts).toLocaleDateString(loc(), { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '');
  }
  const plain = (html) => { const d = document.createElement('div'); d.innerHTML = html; return d.textContent; };
  const kb = (n) => (n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');

  // ---------------------------------------------------------------- small parts
  const icon = (name, o) => {
    o = o || {};
    return `<span class="icon ${o.cls || ''}">${NovaIcons.svg(name, { weight: o.w, on: o.on })}</span>`;
  };
  /** The switch, after the car's mode selector: options [{val, label}], a lit frame on the chosen one. */
  function seg(options, current, attrs, cls) {
    const at = Math.max(0, options.findIndex((o) => String(o.val) === String(current)));
    return `<div class="seg ${cls || ''}" style="--n:${options.length};--at:${at}" role="group"><span class="seg-pill" aria-hidden="true"><span class="glint"></span></span>` +
      options.map((o, i) => `<button type="button" ${attrs} data-val="${esc(o.val)}" aria-pressed="${i === at}">${o.label}</button>`).join('') + '</div>';
  }
  const roundBtn = (attrs, ic, label, off) => `<button class="btn round" ${attrs} aria-label="${esc(label)}"${off ? ' disabled' : ''}>${icon(ic)}</button>`;
  /** An amount to type: a number, or a sum (shown worked out under it). */
  function moneyWell(attrs, value, formula, placeholder) {
    const f = formula && M.isFormula(formula) ? formula : null;
    const v = f ? M.calc(f) : value;
    const kbd = ui.sums ? 'text' : 'decimal';
    return `<label class="well money"><span class="code">${esc(S.settings.currency)}</span><input inputmode="${kbd}" autocomplete="off" data-money ${attrs} value="${esc(f || shown(value))}" placeholder="${esc(placeholder == null ? '0' : placeholder)}"${f && !isFinite(v) ? ' class="bad"' : ''}></label>` +
      (f ? `<span class="calc${isFinite(v) ? '' : ' bad'}">${isFinite(v) ? `= ${money(v)} · ${esc(pretty(f))}` : T("That sum doesn't add up")}</span>` : '');
  }
  const textWell = (attrs, value, placeholder) => `<input class="well text" autocomplete="off" ${attrs} value="${esc(value)}" placeholder="${esc(placeholder || '')}">`;
  const field = (label, inner) => `<div class="field"><span class="lbl">${label}</span>${inner}</div>`;
  const closeBtn = (label) => `<button class="btn lit" data-act="close">${label || T('Done')}</button>`;
  /**
   * Take an amount away, or add it: an amount to type with − and + beside it, then what changed and an undo. `on` is
   * the attributes naming the record (data-bind, data-act and the undo all carry them), `name` the binding and the act.
   */
  function byRow(label, name, on, d, minus, plus) {
    const off = !(d.by > 0);
    return `<div class="field" style="margin-top:12px"><span class="lbl">${label}</span><div class="field-row">
        <div class="field" style="margin-top:0">${moneyWell(`data-bind="${name}" ${on}`, d.by, null, T('An amount'))}</div>
        ${roundBtn(`data-act="${name}" ${on} data-d="-1"`, 'minus', minus, off)}
        ${roundBtn(`data-act="${name}" ${on} data-d="1"`, 'plus', plus, off)}</div></div>
      ${d.byDone ? `<div class="by-done" data-key="by-done"><p>${d.byDone.text}</p><button class="btn" data-act="${name}-undo" ${on}>${T('Undo')}</button></div>` : ''}`;
  }
  const stepBtn = (key, d, min, max, label, off) => roundBtn(`data-act="step" data-key="${key}" data-d="${d}" data-min="${min}" data-max="${max}"`, d < 0 ? 'minus' : 'plus', label, off);
  const groupName = { income: 'Income', expense: 'Expenses', saving: 'Savings', debt: 'Debt' };
  const groupOne = { income: 'income', expense: 'expense', saving: 'saving', debt: 'debt' };
  const groupAdd = { income: 'Add income', expense: 'Add expense', saving: 'Add saving', debt: 'Add debt' };
  /*
   * The palette's colour families, light to dark (the user's own palette): a group's lines, an account kind's accounts
   * and the funds take their colours from one, a step of it each, never a colour faded. Only the steps that still show
   * on the cards' grey (#111, about 1.5:1 and up) are kept: navy's Midnight and Ink, olive's Dark moss and taupe's Dark
   * chocolate are left out. Nor the near-whites: income starts at Sand, not White, Cream or Ecru, and goes on to
   * Oatmeal and Taupe (funds share Taupe, but they are on Balance, never beside income). Debt starts at Cognac, as Clay
   * is the colour for short.
   */
  const FAMILY = {
    sand: ['#D6C3A5', '#B5A18A', '#847773'], // income
    navy: ['#718096', '#45566D', '#263247'], // expenses, and the money to spend from
    olive: ['#AAA58C', '#89836B', '#625A49', '#454638'], // savings
    rust: ['#A96C49', '#91593B', '#8B5333', '#60402E'], // debt
    taupe: ['#B09B88', '#847773', '#604541', '#463F3D'], // funds, the long term
  };
  const groupFamily = { income: 'sand', expense: 'navy', saving: 'olive', debt: 'rust' };
  /**
   * n colours of a family, light to dark: its own colours, spread across it as far apart as they go; with more parts
   * than it has colours, colours in between them, evenly.
   */
  function shades(family, n) {
    const f = FAMILY[family], s = f.length;
    if (n < 2) return f.slice(0, Math.max(0, n));
    if (n <= s) return Array.from({ length: n }, (_, k) => f[Math.round((k * (s - 1)) / (n - 1))]);
    const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    return Array.from({ length: n }, (_, k) => {
      const t = (k * (s - 1)) / (n - 1), i = Math.min(s - 2, Math.floor(t)), u = t - i, a = rgb(f[i]), b = rgb(f[i + 1]);
      return '#' + a.map((x, j) => Math.round(x + (b[j] - x) * u).toString(16).padStart(2, '0')).join('').toUpperCase();
    });
  }

  // ---------------------------------------------------------------- state
  const ui = { tab: 'planner', month: null, dialog: null, scroll: {}, frames: {}, periodKey: null, sums: false, hideRestore: false, balTab: 'accounts', planGroup: 'expense', salId: null };
  const settings = () => S.settings;
  const plan = () => S.active;
  const today = () => new Date();
  const nowPeriod = () => M.periodOf(today(), settings());
  const nowKey = () => { const p = nowPeriod(); return M.periodKey(p.year, p.month); };
  const nextKey = () => { const p = nowPeriod(); return M.periodKey(p.month === 11 ? p.year + 1 : p.year, (p.month + 1) % 12); };
  /** The month shown on the planner: the one chosen, or the pay period running now, or January. */
  function shownMonth(p) {
    if (ui.month != null) return ui.month;
    const n = nowPeriod();
    return n.year === p.year ? n.month : 0;
  }
  const tabs = [['planner', 'Planner', 'calendar'], ['spending', 'Spending', 'cash'], ['balance', 'Balance', 'levels'], ['settings', 'Settings', 'settings']];
  const tabOrder = tabs.map((t) => t[0]);

  // ---------------------------------------------------------------- strips (years, months, pay periods)
  const shade = (i, n) => { const v = (n < 2 ? 0x14 : Math.round(0x12 + ((0x23 - 0x12) * i) / (n - 1))).toString(16).padStart(2, '0'); return `#${v}${v}${v}`; };
  /** Cells side by side, stepping from black to grey, a lit frame on the chosen one (placed by placeFrames). */
  function strip(key, items, cls, label) {
    const f = ui.frames[key];
    const chips = items.map((x, i) => `<button class="chip${x.on ? ' on' : ''}" ${x.attrs} data-key="${esc(key)}-${esc(x.id)}" aria-pressed="${!!x.on}" style="background:${shade(i, items.length)}"><span class="chip-name">${x.label}</span>${x.now ? '<span class="now" aria-hidden="true"></span>' : ''}</button>`).join('');
    return `<nav class="strip ${cls || ''}" data-strip="${esc(key)}" data-key="strip-${esc(key)}" aria-label="${esc(label)}">${chips}<span class="strip-frame" data-key="frame-${esc(key)}" aria-hidden="true"${f ? ` style="transform:translateX(${f.x}px);width:${f.w}px"` : ''}><span class="glint"></span></span></nav>`;
  }
  function placeFrames() {
    for (const s of $$('.strip')) {
      if (!s.offsetParent) continue;
      const on = $('.chip.on', s), fr = $('.strip-frame', s), key = s.dataset.strip;
      if (!on || !fr) continue;
      const x = on.offsetLeft, w = on.offsetWidth;
      ui.frames[key] = { x, w };
      if (fr.style.width === w + 'px' && fr.style.transform === `translateX(${x}px)`) continue;
      const first = !fr.style.width;
      if (first) fr.classList.add('still');
      fr.style.transform = `translateX(${x}px)`;
      fr.style.width = w + 'px';
      if (first) { void fr.offsetWidth; fr.classList.remove('still'); }
    }
  }
  function centreChips(smooth) {
    for (const s of $$('.strip')) {
      const on = $('.chip.on', s);
      if (!on || s.scrollWidth <= s.clientWidth) continue;
      s.scrollTo({ left: on.offsetLeft - (s.clientWidth - on.offsetWidth) / 2, behavior: smooth ? 'smooth' : 'auto' });
    }
  }

  // ---------------------------------------------------------------- the planner
  /**
   * What a line is, under its name. A saving also shows what it has put away from the year's first month up to the
   * chosen one, that month included ("1,400,000 saved by April"), counting up with the page: after what it is
   * ("Every month", "Same as …"), or in place of "Changes by month".
   */
  function lineDetail(p, l, c, m) {
    const vals = c.values[l.id], total = vals.reduce((a, b) => a + b, 0);
    const sofar = vals.slice(0, m + 1).reduce((a, b) => a + b, 0);
    const year = l.group === 'saving' && total ? `<span class="nw">${T('{v} saved by {m}', { v: num(sofar), m: esc(monthName(m, 'long')) })}</span>` : '';
    const withYear = (what) => (year ? `${what}\u00A0· ${year}` : what); // no line starts with the dot; the sum stays whole
    if (l.kind === 'weekly') {
      const w = c.weeks[m];
      return withYear(`${T('Weekly')} · ${l.times} × ${money(l.price)} × ${I.n(w, 'week')}${l.round ? T(', rounded up') : ''}`);
    }
    if (l.kind === 'link') {
      const src = p.lines.find((x) => x.id === l.link);
      return withYear(T('Same as {line}', { line: esc(src ? src.name : '?') }) + (src ? ` (${T(groupOne[src.group])})` : ''));
    }
    const same = vals.every((x) => x === vals[0]);
    const cycle = l.group === 'expense' && M.billEvery(l) > 1 ? ' · ' + T('paid every {n} months', { n: M.billEvery(l) }) : '';
    if (!same && year) return year;
    return withYear((same ? (vals[0] ? T('Every month') : T('Not set')) : T('Changes by month')) + cycle);
  }

  /**
   * One group of the planner at a time, as Balance's sections are: its total and its share of the income, a bar with a
   * part for each line, each line's square the colour of its part, so the list is the bar's legend; the debt capacity
   * sits with the debts. A line with nothing in the month has an empty square. Tap a line to change it.
   */
  function planPanel(p, c, g, m) {
    const gr = c.groups[g], mo = c.months[m], total = gr.total[m];
    const tracked = S.spending.tracked, isTracked = (l) => g === 'expense' && tracked.some((t) => M.sameName(t, l.name));
    const live = gr.lines.filter((l) => c.values[l.id][m] > 0);
    const hues = shades(groupFamily[g], live.length); // each line with something in the month, a step of the group's family
    const rows = gr.lines.map((l) => {
      const val = c.values[l.id][m], hue = hues[live.indexOf(l)];
      const tags = (l.salary && g === 'income' ? `<span class="tag">${T('Salary')}</span>` : '') + (isTracked(l) ? `<span class="tag">${T('Tracked')}</span>` : '');
      return `<button class="row" data-act="open" data-dlg="line" data-id="${esc(l.id)}" data-key="line-${esc(l.id)}">
          <span class="words"><span class="name">${hue ? swatch(hue) : swatch('none', true)}${esc(l.name || T('Untitled'))}${tags}</span><span class="detail">${lineDetail(p, l, c, m)}</span></span>
          <span class="value${val ? '' : ' zero'}">${num(val)}${val && total > 0 ? `<small>${pct(val / total)}</small>` : ''}</span>
        </button>`;
    }).join('');
    const cap = g !== 'debt' ? '' : `<button class="seccap" data-act="open" data-dlg="capacity" data-key="sec-cap" aria-label="${T('How debt capacity is worked out')}">
          <span class="lbl">${T('Debt capacity')}${icon('info')}</span>
          <span class="seccap-fig${mo.capacity < 0 ? ' short' : ''}">${num(mo.capacity)}<small>${T('{p} of the salary', { p: pct(mo.capacityPct) })}</small></span></button>`;
    const add = `<button class="row add" data-act="add-line" data-group="${g}" data-key="add-${g}">${icon('plus', { cls: 'plus' })}<span class="words"><span class="name">${T(groupAdd[g])}</span></span></button>`;
    const n = gr.lines.filter(isTracked).length;
    const note = [I.n(gr.lines.length, 'line'), n ? T('{n} tracked on Spending', { n }) : ''].filter(Boolean).join(' · ');
    const share = g !== 'income' && mo.income > 0 ? ` · ${T('{p} of the income', { p: pct(total / mo.income) })}` : '';
    return `<div class="card bal-panel plan-panel" role="region" aria-label="${esc(T(groupName[g]))}" data-key="plan-panel-${g}">
        <div class="bal-sum">
          <span class="lbl">${T(groupName[g])}${share}</span>
          <span class="bal-fig fig">${num(total)}</span>
          <span class="bal-note">${note}</span>
          ${split(live.map((l, k) => ({ v: c.values[l.id][m], c: hues[k] })), 'big')}
          ${cap}
        </div>${rows}${add}</div>`;
  }

  // The year as budget capacity: each column is its month's whole income, up to the line, filled from the bottom by
  // expenses, savings and debt. The empty, dashed part is what is left over; a hatched part above the line is what the
  // month plans past its income.
  const LINE = 80; // the income line, in % of the columns' height; above it is room for a month that goes past it
  function usage(x) {
    const out = x.expense + x.saving + x.debt, left = x.income - out;
    if (!(x.income > 0)) return out > 0 ? T('No income for {v} planned', { v: money(out) }) : T('Nothing planned yet');
    if (Math.abs(left) < 1) return T('{p} of the income assigned', { p: pct(1) });
    return T(left > 0 ? '{p} assigned · {q} left' : '{p} assigned · {q} short', { p: pct(out / x.income), q: pct(Math.abs(left) / x.income) });
  }
  function capacityColumn(x, i, on) {
    const out = x.expense + x.saving + x.debt, used = x.income > 0 ? out / x.income : out > 0 ? Infinity : 0;
    const h = (v) => (x.income > 0 ? Math.max(0, v) / x.income * LINE : 0);
    // drawn top to bottom; each part with another drawn under it gives 2px to the gap, so the stack still ends on the line
    const parts = [];
    let under = false;
    const part = (v, attrs) => {
      if (v <= 0.05) return;
      parts.unshift(`<i ${attrs(under ? `calc(${v.toFixed(2)}% - 2px)` : `${v.toFixed(2)}%`)}></i>`);
      under = true;
    };
    for (const k of ['expense', 'saving', 'debt']) part(h(x[k]), (ht) => `style="height:${ht};background:var(--${k})"`);
    if (used < 1) part((1 - used) * LINE, (ht) => `class="free" style="height:${ht}"`);
    if (!(x.income > 0) && out > 0) parts.push('<i class="over all" style="bottom:0;height:100%"></i>');
    else if (used > 1.0005) parts.push(`<i class="over" style="bottom:${LINE}%;height:${(Math.min(used - 1, (100 - LINE) / LINE) * LINE).toFixed(2)}%"></i>`);
    const top = Math.min(Math.max(isFinite(used) ? used : 0, 1) * LINE, 100);
    const tag = on ? `<b class="ypct${used > 1.0005 ? ' short' : ''}" style="bottom:min(calc(${top.toFixed(2)}% + 4px), calc(100% - 12px))">${x.income > 0 ? pct(used) : '–'}</b>` : '';
    return `<button class="ycol${on ? ' on' : ''}" data-act="month" data-m="${i}" data-key="ycol-${i}" aria-label="${esc(monthName(i, 'long'))}: ${esc(usage(x))}" aria-pressed="${on}"><span class="ystack">${parts.join('')}</span>${tag}</button>`;
  }
  function yearChart(c, m) {
    const cols = c.months.map((x, i) => capacityColumn(x, i, i === m)).join('');
    const names = c.months.map((x, i) => `<span${i === m ? ' class="on"' : ''}>${esc(monthName(i).slice(0, 3))}</span>`).join('');
    const mo = c.months[m], short = mo.surplus < 0, out = mo.expense + mo.saving + mo.debt;
    const fig = `<b class="fig${short ? ' short' : ''}" data-n="${Math.round(Math.abs(mo.surplus))}">${money(Math.abs(mo.surplus))}</b>`;
    const said = mo.income > 0 ? T(short ? '{p} assigned · {v} short' : '{p} assigned · {v} left over', { p: pct(out / mo.income), v: fig }) : esc(usage(mo));
    const key = [['expense', T('Expenses')], ['saving', T('Savings')], ['debt', T('Debt')]].map(([k, name]) => `<span><i style="background:var(--${k})"></i>${name}</span>`).join('')
      + `<span><i class="free"></i>${T('Left over')}</span>`;
    return `<section class="ychart" aria-label="${T('Budget capacity')} · ${c.year}">
        <div class="yhead"><span class="lbl b">${T('Budget capacity')} · ${c.year}</span>
          <button class="yweeks lbl" data-act="open" data-dlg="weeks" aria-label="${T('How the weeks are counted')}: ${I.n(mo.weeks, 'week')}">${I.n(mo.weeks, 'week')}${icon('info')}</button></div>
        <div class="ykey" aria-hidden="true">${key}</div>
        <div class="yplot">
          <div class="yaxis" aria-hidden="true"><span style="bottom:${LINE}%">${pct(1)}</span><span style="bottom:${LINE / 2}%">${pct(0.5)}</span><span style="bottom:0">0</span></div>
          <div class="ycols" data-key="ycols"><i class="yline half" style="bottom:${LINE / 2}%" aria-hidden="true"></i><i class="yline" style="bottom:${LINE}%" aria-hidden="true"></i>${cols}</div>
        </div>
        <div class="ymonths" aria-hidden="true">${names}</div>
        <div class="ymonth mfigs"><span class="lbl b">${esc(monthName(m, 'long'))}</span><span class="ysay">${said}</span></div>
      </section>`;
  }

  function restoreNotice() {
    if (!S.data.fresh || ui.hideRestore) return '';
    return `<div class="notice" data-key="notice-restore">${icon('download', { cls: 'lead' })}<div class="words"><b>${T('Coming from a backup?')}</b>${T('Restore it from Google Drive or a file in Settings, or start filling in this planner.')}
      <div class="actions"><button class="btn" data-act="tab" data-tab="settings">${T('Restore')}</button><button class="btn" data-act="hide-restore">${T('Start fresh')}</button></div></div></div>`;
  }

  function renderPlanner() {
    const p = plan(), c = M.computePlan(p, settings()), m = shownMonth(p), mo = c.months[m];
    const grp = M.GROUPS.includes(ui.planGroup) ? ui.planGroup : 'expense';
    const years = strip('years', S.plans.map((x) => ({ id: x.id, label: String(x.year), on: x.id === p.id, attrs: `data-act="open-plan" data-id="${esc(x.id)}"` })), '', T('Planners'));
    return `
      ${restoreNotice()}
      <div class="head">
        <button class="head-words" data-act="open" data-dlg="year" aria-label="${T('Manage this planner')}">
          <span class="kicker">${T('Planner')} · <span class="nw">${T('payday the {d}', { d: settings().payday })}${icon('pencil')}</span></span>
          <h1 class="title">${p.year}</h1>
          <span class="sub">${esc(range(mo.period))} · ${I.n(mo.weeks, 'week')}</span>
        </button>
        <div class="head-acts">${backupBtn()}${roundBtn('data-act="open" data-dlg="new-year"', 'plus', T('New planner'))}</div>
      </div>
      ${years}
      ${yearChart(c, m)}
      ${strip('groups', M.GROUPS.map((g) => ({ id: g, label: T(groupName[g]), on: g === grp, attrs: `data-act="plan-group" data-group="${g}"` })), 'bal-strip', T('Planner sections'))}
      ${planPanel(p, c, grp, m)}
      <p class="hint" style="padding-top:18px">${T('Each month runs from its payday to the next one. Weekly lines count the Sundays in between.')}</p>`;
  }

  // ---------------------------------------------------------------- spending
  function periodChoices() {
    const keys = new Set(Object.keys(S.spending.periods).filter((k) => (S.spending.periods[k].entries || []).length));
    // the pay period running now, the two before it (for an expense written down late) and the next one (for a payday
    // that comes early, as December's does: its budgets and bills to start on while this period's are still open)
    const n = nowPeriod();
    for (let i = -1; i < 3; i++) { const d = new Date(n.year, n.month - i, 1); keys.add(M.periodKey(d.getFullYear(), d.getMonth())); }
    if (ui.periodKey) keys.add(ui.periodKey);
    return Array.from(keys).sort().slice(-12);
  }
  function renderSpending() {
    const key = ui.periodKey || nowKey(), sp = M.computeSpending(S.data, key), isNow = key === nowKey(), ahead = key > nowKey();
    const per = sp.period;
    // free to use: on the pay period running now, and on the next one while the switch counts it (its pay came early)
    const bal = isNow || ahead ? M.computeBalance(S.data, today()) : null, free = bal && (isNow || bal.nextKey === key && bal.next);
    const periods = strip('periods', periodChoices().map((k) => { const q = M.keyPeriod(k); return { id: k, label: `${esc(monthName(q.month))} ${String(q.year).slice(2)}`, on: k === key, now: k === nowKey(), attrs: `data-act="period" data-key-period="${k}"` }; }), 'months', T('Pay periods'));
    // each budget as a tile, two to a row: what is left of it (or how far over), a bar of what is spent, its amount
    const tiles = sp.envelopes.map((e) => {
      const over = e.left < 0;
      return `<button class="tile" data-act="open" data-dlg="envelope" data-name="${esc(e.name)}" data-key="env-${esc(e.name)}">
        <span class="tile-name">${esc(e.name)}${e.own ? ` <span class="tag">${T('Own budget')}</span>` : ''}</span>
        <span class="tile-fig${over ? ' over' : ''}">${num(e.left)}</span>
        <span class="track${over ? ' over' : ''}" aria-hidden="true"><span style="width:${Math.min(100, e.share * 100)}%"></span></span>
        <span class="tile-foot">${over ? T('over {budget}', { budget: money(e.budget) }) : T('left of {budget}', { budget: money(e.budget) })}</span>
      </button>`;
    }).join('');
    const add = `<button class="tile add" data-act="open" data-dlg="track" data-key="env-add">${icon('plus', { cls: 'plus' })}<span>${T('Track another expense')}</span></button>`;
    // the period's other expenses, ticked off here once paid
    const bills = sp.bills.length ? `<div class="sec-head"><h2 class="section">${T('Bills to pay')}</h2><span class="sec-sum">${num(sp.unpaid)}</span></div>
      <div class="card list">${billRows(sp)}</div><p class="hint">${T('Tick a bill once it is paid.')}</p>` : '';
    const noPlan = !sp.plan ? `<p class="hint">${T('There is no {y} planner yet, so budgets start at nothing. Add one on the Planner page.', { y: per.year })}</p>` : '';
    return `
      <div class="head">
        <div class="head-text">
          <span class="kicker">${isNow ? T('Spending · this pay period') : ahead ? T('Spending · next pay period') : T('Spending · a past pay period')}</span>
          <h1 class="title">${esc(monthName(per.month, 'long'))}</h1>
          <span class="sub">${esc(range(per))}</span>
        </div>
        ${backupBtn()}
      </div>
      ${periods}
      ${free ? freeCard(bal, true) : ''}
      <div class="sec-head"><h2 class="section">${T('Budgets')}</h2><span class="sec-sum">${num(sp.left)}<small>${T('left of {budget}', { budget: money(sp.budget) })}</small></span></div>
      <div class="tiles">${tiles}${add}</div>
      ${noPlan}
      <p class="hint">${T("A budget is the planner's amount for this month, unless you set your own for this period. Expenses you don't track are bills.")}</p>
      ${bills}
      ${isNow ? paceCard(sp, today()) : ''}`;
  }

  /*
   * The pay period so far as a chart: what the budgets have taken by the end of each day (a line, shaded under), against
   * an even pace to their total by payday (dashed), and where today's pace would take them by payday (dotted clay). An
   * expense with no date counts on the period's first day, one dated later than today, on today.
   */
  function paceCard(sp, now) {
    if (!(sp.budget > 0)) return '';
    const per = sp.period, start = M.dayNo(per.start), len = Math.max(1, M.dayNo(per.next) - start);
    const day = Math.min(len, Math.max(1, M.dayNo(now) - start + 1));
    const daily = new Array(day).fill(0);
    for (const e of sp.envelopes) for (const x of e.entries) {
      const d = fromIso(x.date), i = d ? M.dayNo(d) - start : 0;
      daily[Math.max(0, Math.min(day - 1, i))] += typeof x.amount === 'number' && isFinite(x.amount) ? x.amount : 0;
    }
    // where today's pace would take the budgets by payday: from the fourth day on (before it, one big shop reads as a pace)
    const guess = day >= 4 && day < len, proj = (sp.spent / day) * len;
    const { top, ticks } = niceScale(Math.max(sp.budget, sp.spent, guess ? Math.min(proj, Math.max(sp.budget, sp.spent) * 1.5) : 0) * 1.12);
    const W = 314, H = 150, pl = 30, X = (i) => pl + (i / len) * (W - pl), Y = (v) => H - (Math.max(0, Math.min(top, v)) / top) * H;
    const f = (n) => n.toFixed(1);
    let run = `M${f(X(0))} ${f(Y(0))}`, cum = 0;
    daily.forEach((v, i) => { cum += v; run += `L${f(X(i + 1))} ${f(Y(cum))}`; });
    // past the top of the scale, the pace's line stops where it leaves the chart
    let end = { i: len, v: proj };
    if (proj > top && proj > sp.spent) end = { i: day + ((len - day) * (top - sp.spent)) / (proj - sp.spent), v: top };
    const tx = X(day), lbl = (s) => esc(s).toLocaleUpperCase(loc());
    const out = [];
    ticks.forEach((v) => out.push(`<path class="grid" d="M${pl} ${f(Y(v))}H${W}"/><text x="${pl - 6}" y="${f(Y(v) + 3.5)}" text-anchor="end">${esc(compact(v))}</text>`));
    const by = Y(sp.budget), early = tx - pl < 50;
    out.push(`<path class="ref" d="M${pl} ${f(by)}H${W}"/><path class="guide" d="M${f(X(0))} ${f(Y(0))}L${f(X(len))} ${f(Y(sp.budget))}"/>`);
    // drawn in from the left as the chart comes in (js/motion.js draw): the line and the pace ahead, in a box as wide as
    // they go, and today's dot popping in as the line reaches it
    const x0 = pl - 3, x1 = (guess ? X(end.i) : tx) + 3, along = (x) => ((x - x0) / (x1 - x0)).toFixed(3);
    out.push(`<g class="sweep"><rect class="box" x="${x0}" y="-6" width="${f(x1 - x0)}" height="${H + 12}"/>`
      + `<path class="area" d="${run}L${f(tx)} ${H}L${f(X(0))} ${H}Z"/><path class="run" d="${run}"/>`
      + `${guess ? `<path class="ahead" d="M${f(tx)} ${f(Y(sp.spent))}L${f(X(end.i))} ${f(Y(end.v))}"/>` : ''}</g>`);
    out.push(`<path class="mark" d="M${f(tx)} 0V${H}"/><circle class="dot" data-at="${along(tx)}" cx="${f(tx)}" cy="${f(Y(sp.spent))}" r="4"/><path class="axis" d="M${pl} ${H}H${W}"/>`);
    // over the lines, ringed in the card's grey so a line that crosses one stops short of it: the budgets' total, named
    // on the side away from today's mark, and today
    const right = tx < (pl + W) / 2;
    out.push(`<text class="soft halo" x="${right ? W : pl + 4}" y="${f(by - 5)}" text-anchor="${right ? 'end' : 'start'}">${T('Budgets {v}', { v: money(sp.budget) })}</text>`);
    out.push(`<text class="today halo" x="${f(early ? tx + 4 : tx - 4)}" y="9" text-anchor="${early ? 'start' : 'end'}">${lbl(T('Today'))}</text>`);
    // the dates under it: the payday that opened the period, today, the next payday; today's wins where they would meet
    const near = 48, xs = [];
    if (tx - X(0) >= near) xs.push(`<text x="${f(X(0))}" y="${H + 14}" text-anchor="start">${esc(dayMonth(per.start))}</text>`);
    if (X(len) - tx >= near) xs.push(`<text x="${f(X(len))}" y="${H + 14}" text-anchor="end">${esc(dayMonth(per.next))}</text>`);
    const anchor = tx - X(0) < 24 ? 'start' : X(len) - tx < 24 ? 'end' : 'middle';
    xs.push(`<text class="now" x="${f(tx)}" y="${H + 14}" text-anchor="${anchor}">${esc(dayMonth(now))}</text>`);
    const over = proj > sp.budget, at = { v: `<b class="${over ? 'over' : ''}">${money(proj)}</b>`, d: money(Math.abs(proj - sp.budget)) };
    return `<div class="card pace" data-key="pace">
        <div class="pace-head"><div><span class="lbl">${T('Spent this period')}</span><span class="pace-fig" data-n="${sp.spent}">${money(sp.spent)}</span></div>
          <span class="pace-of">${T('of {budget}', { budget: money(sp.budget) })}<br>${T('in the budgets')}</span></div>
        <svg class="line-chart" viewBox="0 0 ${W} ${H + 18}" role="img" aria-label="${T('Spent so far each day of the pay period, against an even pace')}">${out.join('')}${xs.join('')}</svg>
        <div class="line-key" aria-hidden="true"><span><i class="k-run"></i>${T('Spent so far')}</span><span><i class="k-guide"></i>${T('Even pace')}</span>${guess ? `<span><i class="k-ahead"></i>${T('At this pace')}</span>` : ''}</div>
        ${guess ? `<p class="pace-say">${over ? T('At this pace the budgets reach {v} by payday, {d} over.', at) : T('At this pace the budgets reach {v} by payday, {d} to spare.', at)}</p>` : ''}
      </div>`;
  }
  /** A chart's scale: up to three steps of 1, 2, 2.5 or 5 times a power of ten, the top a whole step at or over `max`. */
  function niceScale(max) {
    const mag = Math.pow(10, Math.floor(Math.log10(max / 3)));
    const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((s) => s * 3 >= max);
    const top = step * Math.ceil(max / step), ticks = [];
    for (let v = step; v <= top + step / 1e6; v += step) ticks.push(v);
    return { top, ticks };
  }

  /**
   * Free to use until payday: the main reading on Balance and on Spending. What you have to spend (the everyday
   * accounts, less what is saved in the pots), less what the pay period still needs (what is left in the budgets and
   * the bills still to pay): one figure and a line on what it means. A tap shows the sum, and the switch that counts
   * the next pay period too, when its pay comes early: then it is free until that period's payday, and says so. On
   * Balance (`full`) it also says how many days are left, and shows how far through the pay period today is.
   */
  function freeCard(b, full) {
    const sp = b.spending, free = b.free, short = free < 0, per = sp.period;
    const say = `<span class="free-say">${short ? T('The budgets and bills still ahead need more than you have to spend.') : T('Yours to use once the budgets and bills still ahead are paid.')}</span>`;
    const too = b.next ? `<span class="free-say">${T("{m}'s budgets and bills count too.", { m: esc(monthName(b.next.period.month, 'long')) })}</span>` : '';
    let body = `<span class="free-fig${short ? ' short' : ''}">${num(free)}</span>${say}${too}`;
    if (full) {
      const start = M.dayNo(per.start), next = M.dayNo(b.until), now = M.dayNo(b.today);
      const left = Math.max(1, next - now), len = Math.max(1, next - start), dayIn = Math.min(len, Math.max(1, now - start + 1));
      body = `<span class="free-top"><span class="free-fig${short ? ' short' : ''}">${num(free)}</span>
          <span class="free-pace">${left === 1 ? T('1 day left') : T('{n} days left', { n: left })}</span></span>
        ${short ? say : ''}${too}
        <span class="free-run" aria-hidden="true"><i style="width:${((dayIn / len) * 100).toFixed(2)}%"></i></span>
        <span class="free-days"><span>${T('Paid {d}', { d: esc(dayMonth(per.start)) })}</span><span>${T('Day {n} of {t}', { n: dayIn, t: len })}</span><span>${T('Payday {d}', { d: esc(dayMonth(b.until)) })}</span></span>`;
    }
    return `<button class="free${full ? ' full' : ''}" data-act="open" data-dlg="free" data-key="free" aria-label="${T('How free to use is worked out')}">
        <span class="lbl">${T('Free to use until {d}', { d: esc(longDate(b.until)) })}${icon('info')}</span>
        ${body}
      </button>`;
  }
  /** A pay period's bills: tick one once it is paid; one paid every few months shows what is set aside for it meanwhile. */
  function billRows(sp) {
    return sp.bills.map((x) => x.due ? `<button class="row${x.paid ? ' paid' : ''}" data-act="paid" data-name="${esc(x.name)}" data-key="bill-${esc(x.name)}" aria-pressed="${x.paid}">
        <span class="tick${x.paid ? ' on' : ''}" aria-hidden="true">${x.paid ? icon('check', { w: 2 }) : ''}</span>
        <span class="words"><span class="name">${esc(x.name)}</span>${x.every > 1 ? `<span class="detail">${x.months.map((i) => esc(monthName(i))).join(' + ')}</span>` : ''}</span><span class="value">${num(x.amount)}</span></button>`
      : `<div class="row aside" data-key="bill-${esc(x.name)}"><span class="tick wait" aria-hidden="true"></span>
        <span class="words"><span class="name">${esc(x.name)}</span><span class="detail">${T('Set aside for {month}', { month: esc(monthName(x.next, 'long')) })}</span></span><span class="value">${num(x.amount)}</span></div>`).join('');
  }

  // ---------------------------------------------------------------- balance
  /*
   * Balance: the free card, then four sections in a strip, as the pay periods are on Spending (accounts, savings,
   * funds, the salary); under it, the chosen section. One colour family for each kind of money: navy to spend from,
   * olive set aside (as savings are on the Planner), taupe for the long term; each account or fund a step of it.
   */
  const kindName = { spending: 'To spend from', savings: 'Savings account', credit: 'Owed on a card', investment: 'Investment, not counted' };
  const fundKind = { pension: 'Pension', severance: 'Severance', other: 'Fund' };
  const kindFamily = { spending: 'navy', savings: 'olive' }; // the kinds counted in what you have
  const balTabs = [['accounts', 'Accounts'], ['savings', 'Savings'], ['funds', 'Funds'], ['salary', 'Salary']];
  const monthYear = (iso) => { const d = fromIso(iso); return d ? d.toLocaleDateString(loc(), { month: 'short', year: 'numeric' }).replace('.', '') : ''; };
  const riseText = (r) => (r.rise != null ? `${r.rise >= 0 ? '+' : ''}${(r.rise * 100).toFixed(1)}%` : '');
  const compact = (v) => new Intl.NumberFormat(I.lang === 'es' ? 'es-CO' : 'en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(v); // 20M, not 20m
  const percentOf = (v, total) => (total > 0 ? Math.max(0, Math.min(100, (v / total) * 100)) : 0);
  const swatch = (c, ring) => `<i class="sw${ring ? ' ring' : ''}" style="background:${c}" aria-hidden="true"></i>`;
  /** A bar in parts, 2px apart, each as long as its share: [{ v, c }]; parts with nothing in them are left out. */
  function split(parts, cls) {
    const live = parts.filter((p) => p.v > 0), total = live.reduce((s, p) => s + p.v, 0);
    if (!total) return `<span class="bal-split empty ${cls || ''}" aria-hidden="true"></span>`;
    return `<span class="bal-split ${cls || ''}" aria-hidden="true">${live.map((p) => `<i style="flex:${(p.v / total).toFixed(4)} 1 0;background:${p.c}"></i>`).join('')}</span>`;
  }
  const addRow = (dlg, label) => `<button class="row add" data-act="add" data-what="${dlg}" data-key="add-${dlg}">${icon('plus', { cls: 'plus' })}<span class="words"><span class="name">${label}</span></span></button>`;

  function renderBalance() {
    const b = M.computeBalance(S.data, today());
    const tab = balTabs.some((t) => t[0] === ui.balTab) ? ui.balTab : 'accounts', name = balTabs.find((t) => t[0] === tab)[1];
    const kindSum = (k) => b.accounts.filter((a) => a.kind === k).reduce((s, a) => s + a.amount, 0);
    const december = b.pots.reduce((s, p) => s + p.estimate, 0) + kindSum('savings');
    const sections = strip('balance', balTabs.map(([id, label]) => ({ id, label: T(label), on: id === tab, attrs: `data-act="bal-tab" data-tab="${id}"` })), 'bal-strip', T('Balance sections'));
    const panel = tab === 'accounts' ? accountsPanel(b) : tab === 'savings' ? savingsPanel(b, december) : tab === 'funds' ? fundsPanel(b) : salaryPanel(b);
    return `
      <div class="head"><div class="head-text"><span class="kicker">${T('Balance · today')}</span><h1 class="title">${T('Balance')}</h1>
        <span class="sub">${esc(longDate(today()))}</span></div>${backupBtn()}</div>
      ${freeCard(b, true)}
      ${sections}
      <div class="card bal-panel" role="region" aria-label="${esc(T(name))}" data-key="bal-panel-${tab}">${panel}</div>`;
  }
  /**
   * Accounts: what you have, in a bar with a part for each account it counts (to spend from, or saved), then each
   * account, its colour beside its name, so the list is the bar's legend. A card's debt comes off what you have and an
   * investment is kept out of it: neither has a part in the bar, and each says so.
   */
  function accountsPanel(b) {
    const counted = b.accounts.filter((a) => a.kind === 'spending' || a.kind === 'savings');
    // each kind its family, and each of its accounts a step of it, in the accounts' order
    const ofKind = (k) => counted.filter((a) => a.kind === k);
    const hues = Object.fromEntries(Object.keys(kindFamily).map((k) => [k, shades(kindFamily[k], ofKind(k).length)]));
    const colour = (a) => (kindFamily[a.kind] ? hues[a.kind][ofKind(a.kind).indexOf(a)] || null : null);
    const rows = b.accounts.map((a) => {
      const c = colour(a), aside = a.kind === 'credit' ? T('Owed on a card') : a.kind === 'investment' ? T('Investment, not counted') : '';
      return `<button class="row" data-act="open" data-dlg="account" data-id="${esc(a.id)}" data-key="acct-${esc(a.id)}">
        <span class="words"><span class="name">${c ? swatch(c) : swatch('none', true)}${esc(a.name || T('Untitled'))}</span>${aside ? `<span class="detail">${aside}</span>` : ''}</span>
        <span class="value${a.amount ? '' : ' zero'}">${num(a.kind === 'credit' ? -a.amount : a.amount)}</span></button>`;
    }).join('');
    return `<div class="bal-sum">
        <span class="lbl">${T('What you have')}</span>
        <span class="bal-fig fig${b.have < 0 ? ' short' : ''}">${num(b.have)}</span>
        ${counted.length ? split(counted.map((a) => ({ v: a.amount, c: colour(a) })), 'big') : ''}
      </div>${rows}${addRow('account', T('Add account'))}`;
  }

  /** Savings: what is saved and how far along December's estimate it is, then each pot with its own bar. */
  function savingsPanel(b, december) {
    const pots = b.pots.map((p) => {
      const has = p.estimate > 0, part = has ? Math.min(1, Math.max(0, p.saved / p.estimate)) : 0;
      return `<button class="row pot" data-act="open" data-dlg="pot" data-id="${esc(p.id)}" data-key="pot-${esc(p.id)}">
        <span class="words"><span class="pot-top"><span class="name">${esc(p.name || T('Untitled'))}</span><span class="value${p.saved ? '' : ' zero'}">${num(p.saved)}</span></span>
          ${has ? `<span class="track pot-track" aria-hidden="true"><span style="width:${(part * 100).toFixed(2)}%"></span></span>` : ''}
          <span class="pot-foot">${has ? `<span>${T("{p} of December's", { p: pct(part) })}</span>` : ''}<span>${T('By December: {v}', { v: money(p.estimate) })}</span></span></span></button>`;
    }).join('');
    // a savings account shows with the pots too, and opens the same as it does under Accounts
    const saving = b.accounts.filter((a) => a.kind === 'savings'), hues = shades(kindFamily.savings, saving.length); // the steps they have under Accounts
    const accts = saving.map((a, i) => `<button class="row" data-act="open" data-dlg="account" data-id="${esc(a.id)}" data-key="sav-${esc(a.id)}">
        <span class="words"><span class="name">${esc(a.name || T('Untitled'))}</span><span class="detail">${swatch(hues[i])}${T('Savings account')}</span></span><span class="value${a.amount ? '' : ' zero'}">${num(a.amount)}</span></button>`).join('');
    return `<div class="bal-sum">
        <span class="lbl">${T('Saved')}</span>
        <span class="bal-fig fig">${num(b.saved)}</span>
        ${december > 0 ? `<span class="track bal-prog" aria-hidden="true"><span style="width:${percentOf(b.saved, december).toFixed(2)}%"></span></span>
        <span class="pot-foot"><span>${T("{p} of December's", { p: pct(b.saved / december) })}</span><span>${T('By December: {v}', { v: money(december) })}</span></span>` : ''}
      </div>${pots}${accts}${addRow('pot', T('Add savings pot'))}`;
  }

  /** Funds: what is in them, a bar with a part for each, then each fund. */
  function fundsPanel(b) {
    const hues = shades('taupe', b.funds.length); // each fund a step of taupe, in the funds' order
    const rows = b.funds.map((f, i) => `<button class="row" data-act="open" data-dlg="fund" data-id="${esc(f.id)}" data-key="fund-${esc(f.id)}">
        <span class="words"><span class="name">${esc(f.name || T('Untitled'))}</span><span class="detail">${swatch(hues[i])}${T(fundKind[f.kind])}</span></span><span class="value${f.amount ? '' : ' zero'}">${num(f.amount)}</span></button>`).join('');
    return `<div class="bal-sum">
        <span class="lbl">${T('In funds')}</span>
        <span class="bal-fig fig">${num(b.fundsTotal)}</span>
        ${b.funds.length ? split(b.funds.map((f, i) => ({ v: f.amount, c: hues[i] })), 'big') : ''}
      </div>${rows}${addRow('fund', T('Add fund'))}`;
  }

  /*
   * Salary, as the Spending chart is drawn: on top, the salary picked (the one paid now, to start with), then each
   * salary over time as a line, shaded under, from the first one to today; past today, dotted in clay, a salary still to
   * come or an estimate. Touch or drag along the chart (or use the
   * arrow keys) to pick another salary: the top shows it, as the year it began in; a tap there opens it. A salary with
   * no date has no place on the chart, so it is listed under it; with fewer than two dated, every salary is listed.
   */
  function salaryPanel(b) {
    const dated = b.salaries.filter((r) => fromIso(r.date));
    const chart = dated.length >= 2 ? salaryChart(b, dated) : '';
    const listed = (chart ? b.salaries.filter((r) => !fromIso(r.date)) : b.salaries.slice().reverse()).map((r) => salaryRow(r)).join('');
    const cur = b.currentSalary;
    const about = cur ? [esc(cur.company || T('Untitled')), cur.date ? T('since {when}', { when: esc(monthYear(cur.date)) }) : '', riseText(cur)].filter(Boolean).join(' · ') : '';
    const head = chart ? '' : `<div class="bal-sum">
        <span class="lbl">${T('Salary now')}</span>
        ${cur ? `<span class="bal-fig fig">${num(cur.amount)}</span><span class="bal-note">${about}</span>` : `<span class="bal-note">${T('Add your salary to see it over the years.')}</span>`}
      </div>`;
    return `${netPayCard(b)}${head}${chart}${listed}${addRow('salary', T('Add salary'))}`;
  }
  /*
   * Net pay in Colombia (M.netPay), over the salary chart: what a gross salary leaves a month, big, then what goes into
   * it (the gross: the salary paid now until another is typed; the law: the one in force, or the Ley de Rescate from
   * 2027; an ordinary or an integral salary; dependents or none), then the sum line by line, down to the net.
   */
  const payCfg = () => S.settings.netPay || (S.settings.netPay = {});
  function netPayCard(b) {
    const c = S.settings.netPay || {}, now = b.currentSalary ? b.currentSalary.amount : 0;
    const year = c.year === 2026 || c.year === 2027 ? c.year : b.today.getFullYear() >= 2027 ? 2027 : 2026;
    const two = c.method === 2, r = M.netPay(typeof c.gross === 'number' ? c.gross : now, { year, integral: !!c.integral, dependents: !!c.dependents,
      method: two ? 2 : 1, rate: c.rate, allowance: c.allowance, benefits: c.benefits }), R = r.rules;
    const rate = (x) => `${+(x * 100).toFixed(2)}%`;
    const line = (name, v, detail, cls) => `<div class="ledger-row${cls ? ' ' + cls : ''}"><span class="words"><span class="name">${name}</span>${detail ? `<span class="detail">${detail}</span>` : ''}</span><span class="fig">${num(v)}</span></div>`;
    const on = r.ibc && r.ibc !== r.gross ? ' ' + T('of {v}', { v: money(r.ibc) }) : ''; // contributions on 70%, or within one and 25 minimum wages
    const note = R.rescate
      ? T("The Ley de Rescate as Congress passed it on 21 December 2026; it still needs the President's signature. From 1 January 2027: minimum wage {w}, UVT {u}. The solidarity fund takes the pension reform's rates from 1 April.", { w: money(R.smmlv), u: money(R.uvt) })
      : T('The law in force in 2026: minimum wage {w}, UVT {u}.', { w: money(R.smmlv), u: money(R.uvt) });
    return `<div class="netpay" data-key="netpay">
        <span class="lbl">${T('Net pay a month')}</span>
        <span class="bal-fig fig">${num(r.net)}</span>
        <span class="bal-note">${r.gross ? T('From {v} gross, in Colombia', { v: money(r.gross) }) : T('Type a gross salary to see what it leaves.')}</span>
        ${field(T('Gross a month'), moneyWell('data-bind="pay-gross"', typeof c.gross === 'number' ? c.gross : null, null, shown(now)))}
        ${field(T('Law'), seg([{ val: 2026, label: T('Current law') }, { val: 2027, label: T('Ley de Rescate') }], year, 'data-act="pay-year"'))}
        ${field(T('Salary'), seg([{ val: 'no', label: T('Ordinary') }, { val: 'yes', label: T('Integral') }], c.integral ? 'yes' : 'no', 'data-act="pay-integral"'))}
        ${field(T('Dependents'), seg([{ val: 'no', label: T('No') }, { val: 'yes', label: T('Yes, some') }], c.dependents ? 'yes' : 'no', 'data-act="pay-deps"'))}
        ${field(T('Withholding'), seg([{ val: 1, label: T('Procedure 1') }, { val: 2, label: T('Procedure 2') }], two ? 2 : 1, 'data-act="pay-method"'))}
        ${two ? field(T('Percentage on your payslip'), `<label class="well money"><span class="code">%</span><input inputmode="decimal" autocomplete="off" data-bind="pay-rate" value="${typeof c.rate === 'number' ? esc(+(c.rate * 100).toFixed(2)) : ''}" placeholder="0"></label>`) : ''}
        ${field(T('Allowances not taxed'), moneyWell('data-bind="pay-allow"', c.allowance || null, null))}
        ${field(T('Benefits paid for you, taxed'), moneyWell('data-bind="pay-benefit"', c.benefits || null, null))}
        <p class="dnote">${T('Allowances paid in cash that are not income (telework, …) add to the net; benefits paid for you in kind that are taxed (a life insurance, …) only raise the withholding base.')}</p>
        <div class="ledger">
          ${line(T('Gross salary'), r.gross)}
          ${line(T('Health'), -r.health, rate(r.rates.health) + on)}
          ${line(T('Pension'), -r.pension, rate(0.04) + on)}
          ${r.fsp ? line(T('Solidarity fund'), -r.fsp, rate(r.rates.fsp) + on) : ''}
          ${line(T('Withholding tax'), -r.tax, r.base ? (two ? T('Procedure 2: {p} of {v}', { p: rate(r.rates.tax || 0), v: money(r.base) }) : T('Procedure 1, on {v}', { v: money(r.base) })) : '')}
          ${r.transport ? line(T('Transport allowance'), r.transport, T('Up to two minimum wages')) : ''}
          ${r.allowance ? line(T('Allowances not taxed'), r.allowance) : ''}
          ${line(T('Net pay'), r.net, '', 'total')}
        </div>
        <p class="dnote">${note}</p>
      </div>`;
  }
  /** A salary as a row that opens it: who, the month it started, the rise. */
  function salaryRow(r) {
    return `<button class="row" data-act="open" data-dlg="salary" data-id="${esc(r.id)}" data-key="sal-${esc(r.id)}">
        <span class="words"><span class="name">${esc(r.company || T('Untitled'))}${r.est ? `<span class="tag">${T('Estimate')}</span>` : ''}</span><span class="detail">${fromIso(r.date) ? esc(monthYear(r.date)) : T('No date')}${r.rise != null ? ` · ${riseText(r)}` : ''}</span></span>
        <span class="value">${num(r.amount)}</span></button>`;
  }
  /** What the top of the salary card says of a salary: the one paid now, one to come, an estimate, or the year it began. */
  function salarySaid(b, r) {
    const d = fromIso(r.date), now = b.currentSalary && r.id === b.currentSalary.id, ahead = d > b.today;
    const label = now ? T('Salary now') : r.est ? T('Estimate for {y}', { y: d.getFullYear() }) : ahead ? T('Salary from {when}', { when: esc(monthYear(r.date)) })
      : T('Salary in {y}', { y: d.getFullYear() });
    const when = now ? T('since {when}', { when: esc(monthYear(r.date)) }) : r.est ? esc(monthYear(r.date)) : ahead ? '' : T('from {when}', { when: esc(monthYear(r.date)) });
    return { label, note: [esc(r.company || T('Untitled')), when, riseText(r)].filter(Boolean).join(' · ') };
  }
  function salaryChart(b, dated) {
    const n = dated.length, f = (v) => v.toFixed(1);
    // time in months, a day a 31st of one
    const mo = (d) => d.getFullYear() * 12 + d.getMonth() + (d.getDate() - 1) / 31;
    const ms = dated.map((r) => mo(fromIso(r.date))), tm = mo(b.today), t0 = ms[0];
    const later = ms.filter((m) => m > tm);
    const t1 = Math.max(tm, later.length ? later[later.length - 1] + 4 : tm, t0 + 1);
    const { top, ticks } = niceScale(Math.max(1, ...dated.map((r) => r.amount)) * 1.1);
    const W = 314, H = 150, pl = 30, pr = 6;
    const X = (m) => pl + ((m - t0) / (t1 - t0)) * (W - pl - pr), Y = (v) => H - (Math.max(0, Math.min(top, v)) / top) * H;
    // each salary flat until the next begins: drawn solid up to today, dotted from it
    const P = [];
    dated.forEach((r, i) => { if (i) P.push([ms[i], dated[i - 1].amount]); P.push([ms[i], r.amount]); });
    P.push([t1, dated[n - 1].amount]);
    const cut = Math.min(Math.max(tm, t0), t1), past = [], ahead = [];
    P.forEach((p, k) => {
      if (p[0] <= cut) past.push(p);
      if (k && P[k - 1][0] < cut && p[0] > cut) { past.push([cut, P[k - 1][1]]); ahead.push([cut, P[k - 1][1]]); }
      if (p[0] >= cut) ahead.push(p);
    });
    const path = (pts) => pts.map(([m, v], k) => `${k ? 'L' : 'M'}${f(X(m))} ${f(Y(v))}`).join('');
    const out = [];
    ticks.forEach((v) => out.push(`<path class="grid" d="M${pl} ${f(Y(v))}H${W}"/><text x="${pl - 6}" y="${f(Y(v) + 3.5)}" text-anchor="end">${esc(compact(v))}</text>`));
    // drawn in from the left as the chart comes in (js/motion.js draw), each salary's dot popping in as the line reaches it
    const shown = past.length > 1, x0 = X(t0) - 3, x1 = X(t1) + 3, along = (x) => ((x - x0) / (x1 - x0)).toFixed(3);
    out.push(`<g class="sweep"><rect class="box" x="${f(x0)}" y="-6" width="${f(x1 - x0)}" height="${H + 12}"/>`
      + `${shown ? `<path class="area" d="${path(past)}L${f(X(past[past.length - 1][0]))} ${H}L${f(X(t0))} ${H}Z"/><path class="run" d="${path(past)}"/>` : ''}`
      + `${ahead.length > 1 ? `<path class="ahead" d="${path(ahead)}"/>` : ''}</g>`);
    if (later.length) out.push(`<path class="mark" d="M${f(X(tm))} 0V${H}"/>`);
    out.push(`<path class="axis" d="M${pl} ${H}H${W}"/>`);
    dated.forEach((r, i) => out.push(`<circle class="pt${r.est ? ' est' : ''}" data-at="${along(X(ms[i]))}" cx="${f(X(ms[i]))}" cy="${f(Y(r.amount))}" r="2.5"/>`));
    if (later.length) out.push(`<text class="today halo" x="${f(X(tm) - 4)}" y="9" text-anchor="end">${esc(T('Today')).toLocaleUpperCase(loc())}</text>`);
    // the salary picked, to start with the one paid now: its dot made bigger, its year under the axis in white, and
    // the first and last years where it leaves them room and they are other years; one of these for each salary, only the picked one showing
    const want = [ui.salId, b.currentSalary && b.currentSalary.id].map((id) => dated.findIndex((r) => r.id === id)).find((k) => k >= 0);
    const pick = want != null ? want : n - 1;
    const yearOf = (m) => Math.floor(m / 12), near = 34;
    const sel = dated.map((r, i) => {
      const x = X(ms[i]), anchor = x - X(t0) < 14 ? 'start' : X(t1) - x < 14 ? 'end' : 'middle';
      const xs = [];
      if (x - X(t0) >= near && yearOf(t0) !== yearOf(ms[i])) xs.push(`<text x="${f(X(t0))}" y="${H + 14}" text-anchor="start">${yearOf(t0)}</text>`);
      if (X(t1) - x >= near && yearOf(t1) !== yearOf(ms[i]) && yearOf(t1) !== yearOf(t0)) xs.push(`<text x="${f(X(t1))}" y="${H + 14}" text-anchor="end">${yearOf(t1)}</text>`);
      xs.push(`<text class="now" x="${f(x)}" y="${H + 14}" text-anchor="${anchor}">${yearOf(ms[i])}</text>`);
      return `<g class="sal-sel${i === pick ? ' on' : ''}" data-i="${i}"><circle class="dot${r.est ? ' est' : ''}" data-at="${along(x)}" cx="${f(x)}" cy="${f(Y(r.amount))}" r="4.5"/>${xs.join('')}</g>`;
    }).join('');
    const said = dated.map((r) => salarySaid(b, r));
    const heads = dated.map((r, i) => `<button class="sal-head${i === pick ? ' on' : ''}" data-act="open" data-dlg="salary" data-id="${esc(r.id)}" data-i="${i}" data-key="sal-head-${esc(r.id)}">
        <span class="lbl">${said[i].label}${icon('chevron', { cls: 'go' })}</span>
        <span class="bal-fig fig" data-n="${r.amount}">${money(r.amount)}</span>
        <span class="bal-note">${said[i].note}</span></button>`).join('');
    const tell = (i) => plain(`${said[i].label}: ${money(dated[i].amount)}, ${said[i].note}`);
    // how far it has come: from the first salary to the latest that has happened
    const real = dated.filter((r) => !r.est && fromIso(r.date) <= b.today);
    let sum = '';
    if (real.length >= 2) {
      const a = real[0], z = real[real.length - 1], yrs = (fromIso(z.date) - fromIso(a.date)) / 31557600000, k = a.amount > 0 ? z.amount / a.amount : null;
      if (k) sum = T('×{f} since {when}', { f: (Math.round(k * 10) / 10).toLocaleString(loc()), when: esc(monthYear(a.date)) })
        + (yrs >= 1 ? ` · ${T('{p} a year on average', { p: pct(Math.pow(k, 1 / yrs) - 1) })}` : '');
    }
    const key = `${shown ? `<span><i class="k-run"></i>${T('Salary')}</span>` : ''}${ahead.length > 1 ? `<span><i class="k-ahead"></i>${later.some((m, k) => dated[n - later.length + k].est) ? T('Estimate') : T('Still to come')}</span>` : ''}`;
    return `<div class="sal-heads">${heads}</div>
      <div class="sal" data-key="sal-chart">
        <div class="sal-chart">
          <svg class="line-chart" viewBox="0 0 ${W} ${H + 18}" aria-hidden="true">${out.join('')}${sel}</svg>
          <div class="sal-pick" tabindex="0" role="slider" aria-label="${T('Salaries')}" aria-valuemin="0" aria-valuemax="${n - 1}" aria-valuenow="${pick}" aria-valuetext="${esc(tell(pick))}"
            data-xs="${ms.map((m) => f(X(m))).join(' ')}" data-w="${W}" data-says="${esc(JSON.stringify(dated.map((r, i) => tell(i))))}" data-ids="${esc(dated.map((r) => r.id).join(' '))}"></div>
        </div>
        ${ahead.length > 1 ? `<div class="line-key" aria-hidden="true">${key}</div>` : ''}
        ${sum ? `<p class="sal-sum">${sum}</p>` : ''}
      </div>`;
  }
  /** Picking a salary on the chart: its dot and year show, and the top of the card says it. */
  function pickSalary(el, i) {
    const n = el.dataset.xs.split(' ').length;
    i = Math.max(0, Math.min(n - 1, i));
    if (+el.getAttribute('aria-valuenow') === i) return;
    const panel = el.closest('.bal-panel');
    $$('.sal-sel', panel).forEach((g) => g.classList.toggle('on', +g.dataset.i === i));
    $$('.sal-head', panel).forEach((h) => h.classList.toggle('on', +h.dataset.i === i));
    el.setAttribute('aria-valuenow', i);
    el.setAttribute('aria-valuetext', JSON.parse(el.dataset.says)[i]);
    ui.salId = el.dataset.ids.split(' ')[i];
    MO.pop($('.sal-sel.on .dot', panel));
    MO.roll($('.sal-head.on .bal-fig', panel));
  }
  /** The salary whose start is nearest the finger. */
  function salaryAt(el, clientX) {
    const box = el.getBoundingClientRect();
    if (!(box.width > 0)) return;
    const x = ((clientX - box.left) / box.width) * +el.dataset.w, xs = el.dataset.xs.split(' ').map(Number);
    let best = 0;
    xs.forEach((v, k) => { if (Math.abs(v - x) <= Math.abs(xs[best] - x)) best = k; });
    pickSalary(el, best);
  }
  // ---------------------------------------------------------------- settings
  function backupState() {
    try { return A() && A().backupState ? JSON.parse(A().backupState()) : null; } catch (e) { return null; }
  }
  /**
   * Back up now, at the head of every page, where the plan's + is. In the Android app it sends a backup to Google
   * Drive at once, once Drive is connected (until then it opens the backup settings, on Settings); in a browser it
   * saves a backup file. While it runs the button rests; when it lands, a tick for a moment; if it fails, it says why.
   */
  function backupBtn() {
    const st = backupState(), q = ui.quick;
    const btn = (cls, ic, label, off) => `<button class="btn round head-backup${cls}" data-act="quick-backup" data-key="head-backup" aria-label="${label}"${off ? ' disabled aria-busy="true"' : ''}>${icon(ic)}</button>`;
    if (!st) return btn('', 'upload', T('Save a backup'));
    if (!st.connected) return btn('', 'upload', T('Set up Google Drive backup'));
    if (q && q.done) return btn(' done', 'check', T('Backed up'));
    const busy = !!(st.busy || q);
    return btn('', 'upload', busy ? T('Backing up…') : T('Back up now'), busy);
  }
  /** Follows a backup started from a page's head, as the Android app reports it: landed, failed (it says why) or let go. */
  function followQuick() {
    const q = ui.quick, st = backupState();
    if (!q || q.done) return;
    if (!st) { ui.quick = null; return; }
    if (st.busy) { q.seen = true; return; }
    const landed = !!(st.last && st.last >= q.since && !st.lastError);
    if (!landed && !q.seen && Date.now() - q.since < 6000) return; // asked, not started yet
    clearTimeout(q.timer);
    if (landed) {
      q.done = true;
      q.timer = setTimeout(() => { if (ui.quick === q) { ui.quick = null; render(); } }, 2400);
    } else {
      ui.quick = null;
      if (st.lastError) openDialog({ type: 'backup-failed', text: st.lastError });
    }
  }
  const FREQ = [['off', 'Off'], ['daily', 'Daily'], ['weekly', 'Weekly'], ['monthly', 'Monthly']];
  const DAYS = { daily: 1, weekly: 7, monthly: 31 };
  /** Is the Drive backup late or failing? */
  function backupLate(st) {
    if (!st || st.frequency === 'off' || !st.connected) return false;
    if (st.lastError) return true;
    return !st.last || Date.now() - st.last > (DAYS[st.frequency] * 2 + 1) * 86400000;
  }
  function renderSettings() {
    const st = backupState(), s = settings();
    let drive;
    if (!st) {
      drive = `<div class="status-row">${icon('lock', { cls: 'lead' })}<div class="words"><div class="name">${T('Google Drive')}</div><div class="detail">${T('Backups to Google Drive run in the Android app. Here, keep a backup file instead.')}</div></div></div>`;
    } else {
      const detail = st.busy ? T('Working…')
        : !st.connected ? (st.lastError ? T("Couldn't connect: {e}", { e: esc(st.lastError) }) : T('Not connected. Connect it once, then backups run on their own.'))
          : st.lastError ? `${T('Last try failed: {e}', { e: esc(st.lastError) })}`
            : st.last ? T('Last backup {when} · {size}', { when: ago(st.last), size: kb(st.lastSize || 0) }) : T('No backup yet');
      drive = `<div class="status-row">${icon(st.connected ? 'check' : 'download', { cls: 'lead' })}<div class="words"><div class="name">${st.connected && st.account ? esc(st.account) : T('Google Drive')}</div><div class="detail${st.lastError ? ' warn' : ''}">${detail}</div></div></div>
        <div class="pad">
          ${st.connected ? `${seg(FREQ.map(([v, l]) => ({ val: v, label: T(l) })), st.frequency, 'data-act="backup-freq"')}
          ${seg([{ val: 'wifi', label: T('Wi-Fi only') }, { val: 'any', label: T('Any network') }], st.wifiOnly ? 'wifi' : 'any', 'data-act="backup-net"')}
          <div class="actions"><button class="btn" data-act="backup-now"${st.busy ? ' disabled' : ''}>${icon('upload')}${T('Back up now')}</button><button class="btn" data-act="backup-restore"${st.busy ? ' disabled' : ''}>${icon('download')}${T('Restore')}</button></div>
          <div class="actions"><button class="btn" data-act="backup-disconnect">${T('Disconnect')}</button></div>`
          : `<div class="actions"><button class="btn lit" data-act="backup-connect"${st.busy ? ' disabled' : ''}>${T('Connect Google Drive')}</button></div>`}
        </div>`;
      if (st.setupNeeded) {
        drive += `<div class="pad"><p class="dlg-text" style="margin:0 0 8px">${T("Google lets the app into Drive only once it's registered in Google Cloud, a one-time setup (see the README). Register it with these two, exactly:")}</p>
          <div class="code-line">${esc(st.package || '')}</div><div class="code-line">SHA-1 ${esc(st.sha1 || '')}</div></div>`;
      }
    }
    return `
      <div class="head"><div class="head-text"><span class="kicker">${T('Settings')}</span><h1 class="title">${T('Settings')}</h1><span class="sub">${T('Backups, payday and money')}</span></div>${backupBtn()}</div>
      <div class="sec-head" style="padding-top:8px"><h2 class="section">${T('Google Drive backup')}</h2></div>
      <div class="card">${drive}</div>
      <p class="hint">${T('Like a chat app: a copy of everything goes to your own Google Drive, in a Budgetwise folder, as often as you choose. Android also keeps the app in its own phone backup.')}</p>
      <div class="sec-head"><h2 class="section">${T('Backup file')}</h2></div>
      <div class="card"><div class="pad" style="padding-top:16px"><div class="actions" style="margin-top:0"><button class="btn" data-act="export">${icon('share')}${T('Save a backup')}</button><button class="btn" data-act="import">${icon('download')}${T('Restore from a file')}</button></div></div></div>
      <p class="hint">${T('A backup holds every planner, budget, expense, account and salary. Restoring one replaces what is on this phone.')}</p>
      <div class="sec-head"><h2 class="section">${T('Payday')}</h2></div>
      <div class="card"><div class="stepper"><div class="words"><div class="name">${T('Day of the month')}</div><div class="detail">${T('The month runs from this day to the same day next month')}</div></div>
        <span class="count" data-of="payday">${s.payday}</span>${stepBtn('payday', -1, 1, 31, T('A day earlier'), s.payday <= 1)}${stepBtn('payday', 1, 1, 31, T('A day later'), s.payday >= 31)}</div>
        <div class="pad">${seg([{ val: 'before', label: T('Friday before') }, { val: 'after', label: T('Monday after') }, { val: 'none', label: T('Same day') }], s.shift, 'data-act="shift"')}</div></div>
      <p class="hint">${T('When payday falls on a weekend, it moves to the Friday before (or the Monday after). Changing it changes every month\'s weeks.')}</p>
      <div class="sec-head"><h2 class="section">${T('Money')}</h2></div>
      <div class="card"><div class="pad" style="padding-top:16px">
        ${field(T('Currency'), textWell('data-bind="currency" maxlength="3" style="text-transform:uppercase"', s.currency, 'COP'))}
        ${field(T('Debt capacity'), `<label class="well money"><span class="code">%</span><input inputmode="decimal" autocomplete="off" data-bind="capacity" value="${esc(+(s.capacity * 100).toFixed(2))}" placeholder="35"></label>`)}
        <p class="dnote">${T('Debt capacity is what is left of the salary after expenses, times this share: what a new loan could take each month.')}</p>
      </div></div>
      <p class="hint">${T('Your figures stay on this phone, and in your own Google Drive if you turn backups on. Budgetwise has no server.')}</p>`;
  }

  // ---------------------------------------------------------------- dialogs
  function findLine(id) { return plan().lines.find((l) => l.id === id); }
  /** A record on the Balance page and the key of its amount: an account's balance, a pot's saved, a fund's value. */
  const record = (what, id) => {
    const [list, key] = { acct: [S.balance.accounts, 'amount'], pot: [S.balance.pots, 'saved'], fund: [S.balance.funds, 'amount'] }[what] || [[]];
    return [list.find((x) => x.id === id), key];
  };
  function dialogContent() {
    const d = ui.dialog, p = plan(), s = settings();
    switch (d.type) {
      case 'backup-failed':
        return { title: T("Couldn't back up"), sub: T('Google Drive'), body: `<p class="dlg-text">${esc(d.text)}</p><div class="actions"><button class="btn" data-act="quick-settings">${T('Backup settings')}</button>${closeBtn(T('OK'))}</div>` };
      case 'message':
        return { title: d.title, sub: d.sub || '', body: `<p class="dlg-text">${d.text}</p><div class="actions">${closeBtn(T('OK'))}</div>` };
      case 'confirm':
        return { title: d.title, sub: d.sub || '', body: `<p class="dlg-text">${d.text}</p><div class="actions"><button class="btn" data-act="close">${T('Cancel')}</button><button class="btn lit" data-act="${d.go}">${d.goLabel}</button></div>` };

      case 'line': {
        const l = findLine(d.id);
        if (!l) return null;
        const c = M.computePlan(p, s), m = shownMonth(p);
        const kinds = [{ val: 'fixed', label: T('Amount') }, { val: 'weekly', label: T('Weekly') }, { val: 'link', label: T('Same as') }];
        let body = field(T('Name'), textWell(`data-bind="line-name" data-id="${esc(l.id)}"`, l.name, T('What it is')));
        body += field(T('Kind'), seg(kinds, l.kind, `data-act="line-kind" data-id="${esc(l.id)}"`));
        if (l.kind === 'fixed') {
          const v = l.v || [];
          body += `<div class="field"><span class="lbl">${T('Each month')}</span>${seg([{ val: 'n', label: T('Numbers') }, { val: 's', label: T('Sums') }], ui.sums ? 's' : 'n', 'data-act="sums"', 'sm')}</div>
            <div class="field-row"><div class="field">${moneyWell(`data-bind="line-all" data-id="${esc(l.id)}"`, d.all, null, T('Same every month'))}</div>
              <button class="btn" data-act="line-fill" data-id="${esc(l.id)}">${T('All 12')}</button></div>
            ${byRow(T('Take away or add, in all 12'), 'line-by', `data-id="${esc(l.id)}"`, d, T('Take it away from every month'), T('Add it to every month'))}
            <div class="mgrid" style="margin-top:12px">${Array.from({ length: 12 }, (_, i) => `<div class="mcell"><span class="lbl"><span>${esc(monthName(i))}</span><span>${I.n(c.weeks[i], 'wk')}</span></span>${moneyWell(`data-bind="line-v" data-id="${esc(l.id)}" data-m="${i}"`, v[i])}</div>`).join('')}</div>
            <p class="dnote">${T('Type a sum and only its total is kept: 1200000+350000 keeps 1,550,000. Switch to Sums for a keyboard with + and ×.')}</p>`;
        } else if (l.kind === 'weekly') {
          const w = c.weeks[m], val = c.values[l.id][m];
          body += field(T('Each time'), moneyWell(`data-bind="line-price" data-id="${esc(l.id)}"`, l.price));
          body += `<div class="field"><span class="lbl">${T('Times a week')}</span><div class="card stepper" style="background:var(--sunk);border:1px solid var(--edge)"><div class="words"><div class="name">${I.n(l.times, 'time')}</div></div>
            <span class="count" data-of="times">${l.times}</span>${stepBtn('line-times', -1, 0, 14, T('Once less'), l.times <= 0)}${stepBtn('line-times', 1, 0, 14, T('Once more'), l.times >= 14)}</div></div>`;
          body += field(T('Round up'), seg([{ val: 'no', label: T('As it comes') }, { val: 'yes', label: T('To the thousand') }], l.round ? 'yes' : 'no', `data-act="line-round" data-id="${esc(l.id)}"`));
          body += `<div class="result"><span class="math">${esc(monthName(m, 'long'))}: ${l.times} × ${money(l.price)} × ${I.n(w, 'week')}${l.round ? T(', rounded up') : ''}</span><span class="fig">${num(val)}</span></div>`;
          body += field(T('Note'), textWell(`data-bind="line-note" data-id="${esc(l.id)}"`, l.note || '', T('Public transport and a car ride…')));
        } else {
          const others = p.lines.filter((x) => x.id !== l.id && x.kind !== 'link');
          body += `<div class="field"><span class="lbl">${T('The same as')}</span><div class="card list" style="background:var(--sunk);border:1px solid var(--edge)">${others.map((x) =>
            `<button class="row" data-act="line-link" data-id="${esc(l.id)}" data-to="${esc(x.id)}"><span class="words"><span class="name">${esc(x.name)}</span><span class="detail">${T(groupName[x.group])}</span></span>${x.id === l.link ? icon('check', { cls: 'check', w: 2 }) : ''}</button>`).join('')}</div></div>`;
        }
        if (l.group === 'income') body += field(T('Salary'), seg([{ val: 'no', label: T('No') }, { val: 'yes', label: T('Counts as salary') }], l.salary ? 'yes' : 'no', `data-act="line-salary" data-id="${esc(l.id)}"`));
        if (l.group === 'expense') {
          const on = S.spending.tracked.some((t) => M.sameName(t, l.name));
          body += field(T('Spending'), seg([{ val: 'no', label: T('A bill') }, { val: 'yes', label: T('Track a budget') }], on ? 'yes' : 'no', `data-act="line-track" data-id="${esc(l.id)}"`));
          if (!on) {
            const every = M.billEvery(l);
            body += field(T('Paid'), seg([{ val: 1, label: T('Monthly') }, { val: 2, label: T('Every 2 months') }, { val: 3, label: T('Every 3 months') }], every, `data-act="line-every" data-id="${esc(l.id)}"`, 'sm'));
            if (every > 1) {
              const opts = Array.from({ length: every }, (_, k) => ({ val: k, label: [0, 1, 2].map((j) => esc(monthName(k + j * every))).join(', ') + '…' }));
              body += field(T('Paid in'), seg(opts, M.billDue(l), `data-act="line-due" data-id="${esc(l.id)}"`, 'sm'));
              body += `<p class="dnote">${T('The planner keeps its amount every month. Between payments that amount is set aside on the Balance page; in the month it is paid, the months since the last payment come together to tick off once.')}</p>`;
            }
          }
        }
        body += field(T('Section'), seg(M.GROUPS.map((g) => ({ val: g, label: T(groupName[g]) })), l.group, `data-act="line-group" data-id="${esc(l.id)}"`, 'sm'));
        body += `<div class="actions">${roundBtn(`data-act="line-up" data-id="${esc(l.id)}"`, 'arrow', T('Move up'))}${roundBtn(`data-act="line-delete" data-id="${esc(l.id)}"`, 'trash', T('Delete this line'))}${closeBtn()}</div>`;
        const yearTotal = c.values[l.id].reduce((a, b) => a + b, 0);
        return { title: l.name || T('New line'), sub: `${T(groupName[l.group])} · ${T('{v} in {y}', { v: money(yearTotal), y: p.year })}`, body, focus: d.isNew ? '[data-bind="line-name"]' : null };
      }

      case 'new-year': {
        const years = S.plans.map((x) => x.year);
        const taken = years.includes(d.year);
        const from = [{ id: '', name: T('The usual lines, empty') }].concat(S.plans.slice().reverse().map((x) => ({ id: x.id, name: T('A copy of {y}', { y: x.year }) })));
        return {
          title: T('New planner'), sub: T('One planner a year; add as many as you like'),
          body: `<div class="card stepper" style="background:var(--sunk);border:1px solid var(--edge)"><div class="words"><div class="name">${T('Year')}</div><div class="detail">${taken ? T('There is a planner for this year already') : T('Its months start on payday')}</div></div>
              <span class="count" data-of="year">${d.year}</span>${stepBtn('new-year', -1, 1990, 2200, T('A year earlier'))}${stepBtn('new-year', 1, 1990, 2200, T('A year later'))}</div>
            <div class="field"><span class="lbl">${T('Start from')}</span><div class="card list" style="background:var(--sunk);border:1px solid var(--edge)">${from.map((x) =>
              `<button class="row" data-act="new-from" data-id="${esc(x.id)}"><span class="words"><span class="name">${esc(x.name)}</span></span>${x.id === d.from ? icon('check', { cls: 'check', w: 2 }) : ''}</button>`).join('')}</div></div>
            <p class="dnote">${T('A copy keeps every line and amount; weekly lines follow the new year\'s weeks.')}</p>
            <div class="actions"><button class="btn" data-act="close">${T('Cancel')}</button><button class="btn lit" data-act="new-create"${taken ? ' disabled' : ''}>${T('Create')}</button></div>`,
        };
      }

      case 'year': {
        const c = M.computePlan(p, s);
        return {
          title: String(p.year), sub: T('{n} lines · left over {v} in the year', { n: p.lines.length, v: money(c.total.surplus) }),
          body: `<div class="card stepper" style="background:var(--sunk);border:1px solid var(--edge)"><div class="words"><div class="name">${T('Year')}</div><div class="detail">${T('Move this planner to another year')}</div></div>
              <span class="count" data-of="plan-year">${p.year}</span>${stepBtn('plan-year', -1, 1990, 2200, T('A year earlier'))}${stepBtn('plan-year', 1, 1990, 2200, T('A year later'))}</div>
            <div class="actions"><button class="btn" data-act="plan-copy">${icon('copy')}${T('Copy to {y}', { y: nextFreeYear(p.year) })}</button></div>
            <div class="actions">${roundBtn('data-act="plan-delete"', 'trash', T('Delete this planner'), S.plans.length < 2)}${closeBtn()}</div>`,
        };
      }

      case 'weeks': {
        const m = shownMonth(p), per = M.period(p.year, m, s), w = M.weeks(p.year, m, s);
        return {
          title: T('Weeks in {m}', { m: monthName(m, 'long') }), sub: esc(range(per)),
          body: `<p class="dlg-text">${T('{m} runs from its payday, {a}, to the next one, {b}. It has {n}: the Sundays in between, as the workbook counted them. Weekly lines multiply by this.', { m: esc(monthName(m, 'long')), a: esc(longDate(per.start)), b: esc(longDate(per.next)), n: I.n(w, 'week') })}</p>
            <p class="dlg-text" style="margin-top:12px">${T('Payday is the {d}; on a weekend it moves as set in Settings.', { d: s.payday })}</p><div class="actions">${closeBtn(T('OK'))}</div>`,
        };
      }

      case 'free': {
        const b = M.computeBalance(S.data, today()), sp = b.spending, nx = b.next;
        const cur = monthName(sp.period.month, 'long'), after = monthName(M.keyPeriod(b.nextKey).month, 'long');
        const from = b.accounts.filter((a) => a.kind === 'spending').map((a) => esc(a.name)).concat(b.accounts.filter((a) => a.kind === 'credit' && a.amount).map((a) => '− ' + esc(a.name)));
        const row = (name, v, detail, cls) => `<div class="ledger-row${cls ? ' ' + cls : ''}"><span class="words"><span class="name">${name}</span>${detail ? `<span class="detail">${detail}</span>` : ''}</span><span class="fig${cls && v < 0 ? ' short' : ''}">${num(v)}</span></div>`;
        // what a pay period still needs, named by its month when two are counted
        const needs = (x, m) => row(T('Left in the budgets'), -x.left, nx ? esc(m) : '')
          + row(T('Bills to pay'), -x.unpaid, [nx ? esc(m) : '', x.aside > 0 ? T('{v} set aside', { v: money(x.aside) }) : ''].filter(Boolean).join(' · '));
        return {
          title: T('Free to use'), sub: T('Until {d}', { d: esc(longDate(b.until)) }),
          body: field(T('Pay periods'), seg([{ val: 'now', label: T('Only {m}', { m: esc(cur) }) }, { val: 'next', label: T('With {m}', { m: esc(after) }) }], nx ? 'next' : 'now', 'data-act="free-next"'))
            + `<p class="dnote" style="padding-bottom:16px">${T("Paid early? Count {m}'s budgets and bills too, so the early pay doesn't show as free. On its payday, {d}, it goes back to one pay period.", { m: esc(after), d: esc(longDate(sp.period.next)) })}</p>
            <div class="ledger">
              ${row(T('In your accounts'), b.everyday, from.join(' · '))}
              ${row(T('Saved in the pots'), -b.potsSaved)}
              ${row(T('You have to spend'), b.spendable, '', 'total')}
              ${needs(sp, cur)}${nx ? needs(nx, after) : ''}
              ${row(T('Free to use'), b.free, '', 'total')}
            </div>
            <p class="dnote">${T('Savings accounts and investments stay out of it: what is in them is not for spending.')}</p><div class="actions">${closeBtn(T('OK'))}</div>`,
        };
      }

      case 'capacity': {
        const c = M.computePlan(p, s), m = shownMonth(p), mo = c.months[m];
        return {
          title: T('Debt capacity'), sub: esc(monthName(m, 'long')),
          body: `<p class="dlg-text">${T('What is left of the salary after expenses, times {p}: how much a month a new loan could take.', { p: pct(s.capacity) })}</p>
            <div class="result"><span class="math">(${money(mo.salary)} − ${money(mo.expense)}) × ${pct(s.capacity)}</span><span class="fig">${num(mo.capacity)}</span></div>
            <p class="dnote">${T('{p} of the salary. The salary is the income line marked Salary.', { p: pct(mo.capacityPct) })}</p><div class="actions">${closeBtn(T('OK'))}</div>`,
        };
      }

      case 'envelope': {
        const key = ui.periodKey || nowKey(), sp = M.computeSpending(S.data, key), e = sp.envelopes.find((x) => M.sameName(x.name, d.name));
        if (!e) return null;
        const rows = e.entries.slice().reverse().map((x) => `<button class="row" data-act="open" data-dlg="entry" data-id="${esc(x.id)}"><span class="words"><span class="name">${esc(x.note || T('Expense'))}</span><span class="detail">${x.date ? esc(longDate(fromIso(x.date))) : T('No date')}</span></span><span class="value">${num(x.amount)}</span></button>`).join('');
        return {
          title: e.name, sub: T('{spent} of {budget} · {left} left', { spent: money(e.spent), budget: money(e.budget), left: money(e.left) }),
          body: `<div class="field-row"><div class="field"><span class="lbl">${T('Budget this period')}</span>${moneyWell(`data-bind="budget" data-name="${esc(e.name)}"`, e.own ? e.budget : null, null, shown(e.planned || 0))}</div>
              ${e.own ? `<button class="btn" data-act="budget-plan" data-name="${esc(e.name)}">${T('Plan\'s')}</button>` : ''}</div>
            <p class="dnote">${e.planned != null ? T('The planner has {v} for this month.', { v: money(e.planned) }) : T('This expense is not in the planner for this year.')}</p>
            <div class="field"><span class="lbl">${T('Expenses')}</span><div class="card list" style="background:var(--sunk);border:1px solid var(--edge)">${rows || `<div class="row"><span class="words"><span class="detail">${T('Nothing spent yet')}</span></span></div>`}
              <button class="row add" data-act="new-entry" data-name="${esc(e.name)}">${icon('plus', { cls: 'plus' })}<span class="words"><span class="name">${T('Add expense')}</span></span></button></div></div>
            <div class="actions"><button class="btn" data-act="untrack" data-name="${esc(e.name)}">${T('Stop tracking')}</button>${closeBtn()}</div>`,
        };
      }

      case 'entry': {
        const rec = S.period(ui.periodKey || nowKey()), e = rec.entries.find((x) => x.id === d.id);
        if (!e) return null;
        const names = S.spending.tracked;
        return {
          title: d.isNew ? T('New expense') : T('Expense'), sub: esc(e.envelope),
          body: field(T('Amount'), moneyWell(`data-bind="entry-amount" data-id="${esc(e.id)}"`, e.amount || null, null)) +
            field(T('For'), `<div class="card list" style="background:var(--sunk);border:1px solid var(--edge);max-height:220px;overflow-y:auto">${names.map((n) =>
              `<button class="row" data-act="entry-env" data-id="${esc(e.id)}" data-name="${esc(n)}"><span class="words"><span class="name">${esc(n)}</span></span>${M.sameName(n, e.envelope) ? icon('check', { cls: 'check', w: 2 }) : ''}</button>`).join('')}</div>`) +
            field(T('What'), textWell(`data-bind="entry-note" data-id="${esc(e.id)}"`, e.note, T('Lunch, a taxi…'))) +
            field(T('Day'), `<input class="well text" type="date" data-bind="entry-date" data-id="${esc(e.id)}" value="${esc(e.date || '')}">`) +
            `<div class="actions">${roundBtn(`data-act="entry-delete" data-id="${esc(e.id)}"`, 'trash', T('Delete this expense'))}${closeBtn()}</div>`,
          focus: d.isNew ? '[data-bind="entry-amount"]' : null,
        };
      }

      case 'track': {
        const year = (M.keyPeriod(ui.periodKey || nowKey()) || {}).year, pl = M.planFor(S.data, year);
        const lines = pl ? pl.lines.filter((l) => l.group === 'expense' && !S.spending.tracked.some((t) => M.sameName(t, l.name))) : [];
        return {
          title: T('Track an expense'), sub: T('Its budget comes from the {y} planner', { y: year }),
          body: `<div class="card list" style="background:var(--sunk);border:1px solid var(--edge)">${lines.map((l) =>
            `<button class="row" data-act="track" data-name="${esc(l.name)}"><span class="words"><span class="name">${esc(l.name)}</span></span>${icon('plus', { cls: 'chev' })}</button>`).join('') || `<div class="row"><span class="words"><span class="detail">${T('Every expense in the planner is tracked already.')}</span></span></div>`}</div>
            <div class="actions">${closeBtn()}</div>`,
        };
      }

      case 'account': {
        const a = S.balance.accounts.find((x) => x.id === d.id);
        if (!a) return null;
        const kinds = [['spending', 'To spend'], ['savings', 'Savings'], ['credit', 'Card debt'], ['investment', 'Invested']];
        const what = { spending: 'Counts in what you have.', savings: 'Counts in what you have, and as saved.', credit: 'What you owe on it comes off what you have.', investment: "Kept apart: it isn't counted in what you have, but a savings pot can count on it." };
        return {
          title: a.name || T('New account'), sub: T(kindName[a.kind]),
          body: field(T('Name'), textWell(`data-bind="acct-name" data-id="${esc(a.id)}"`, a.name, T('Debit card, cash…'))) +
            field(a.kind === 'credit' ? T('Owed') : T('Balance'), moneyWell(`data-bind="acct-amount" data-id="${esc(a.id)}"`, a.amount)) +
            byRow(T('Take away or add'), 'rec-by', `data-what="acct" data-id="${esc(a.id)}"`, d, T('Take it away'), T('Add it')) +
            field(T('Kind'), seg(kinds.map(([v, l]) => ({ val: v, label: T(l) })), a.kind, `data-act="acct-kind" data-id="${esc(a.id)}"`, 'sm')) +
            `<p class="dnote">${T(what[a.kind])}</p><div class="actions">${roundBtn(`data-act="acct-delete" data-id="${esc(a.id)}"`, 'trash', T('Delete this account'))}${closeBtn()}</div>`,
          focus: d.isNew ? '[data-bind="acct-name"]' : null,
        };
      }

      case 'pot': {
        const b = M.computeBalance(S.data, today()), pc = b.pots.find((x) => x.id === d.id), pot = S.balance.pots.find((x) => x.id === d.id);
        if (!pot || !pc) return null;
        const pl = M.planFor(S.data, today().getFullYear());
        const lines = pl ? pl.lines.filter((l) => l.group === 'saving') : [];
        const extraName = (x) => x.kind === 'account' ? (b.accounts.find((a) => a.id === x.ref) || {}).name || '?' : x.kind === 'fund' ? (b.funds.find((f) => f.id === x.ref) || {}).name || '?' : x.kind === 'salary' ? T('The latest salary') : (x.name || T('An amount'));
        const extras = pc.extras.map((x, i) => `<div class="row"><span class="words"><span class="name">${esc(extraName(x))}</span><span class="detail">${x.kind === 'amount' ? '' : T({ account: 'Account', fund: 'Fund', salary: 'From the salary history' }[x.kind])}</span></span><span class="value">${money(x.value)}</span>${roundBtn(`data-act="extra-delete" data-id="${esc(pot.id)}" data-i="${i}"`, 'close', T('Remove'))}</div>`).join('');
        return {
          title: pot.name || T('New savings pot'), sub: T('By December: {v}', { v: money(pc.estimate) }),
          body: field(T('Name'), textWell(`data-bind="pot-name" data-id="${esc(pot.id)}"`, pot.name, T('Mortgage, a trip…'))) +
            field(T('Saved'), moneyWell(`data-bind="pot-saved" data-id="${esc(pot.id)}"`, pot.saved)) +
            byRow(T('Take away or add'), 'rec-by', `data-what="pot" data-id="${esc(pot.id)}"`, d, T('Take it away'), T('Add it')) +
            `<div class="field"><span class="lbl">${T('Fed by the planner line')}</span><div class="card list" style="background:var(--sunk);border:1px solid var(--edge)">${[{ name: '' }].concat(lines).map((l) =>
              `<button class="row" data-act="pot-line" data-id="${esc(pot.id)}" data-name="${esc(l.name)}"><span class="words"><span class="name">${l.name ? esc(l.name) : T('None')}</span></span>${M.sameName(l.name, pot.line) ? icon('check', { cls: 'check', w: 2 }) : ''}</button>`).join('')}</div></div>
            <div class="field"><span class="lbl">${T('Also counts on')}</span><div class="card list" style="background:var(--sunk);border:1px solid var(--edge)">${extras}
              <button class="row add" data-act="open" data-dlg="extra" data-id="${esc(pot.id)}">${icon('plus', { cls: 'plus' })}<span class="words"><span class="name">${T('Add')}</span></span></button></div></div>
            <div class="result"><span class="math">${T('{saved} saved + {extras} + {toCome} still to come from the planner this year', { saved: money(pc.saved), extras: money(pc.extras.reduce((a, x) => a + x.value, 0)), toCome: money(pc.toCome) })}</span><span class="fig">${num(pc.estimate)}</span></div>
            <div class="actions">${roundBtn(`data-act="pot-delete" data-id="${esc(pot.id)}"`, 'trash', T('Delete this pot'))}${closeBtn()}</div>`,
          focus: d.isNew ? '[data-bind="pot-name"]' : null,
        };
      }

      case 'extra': {
        const b = S.balance;
        const opts = b.accounts.map((a) => ({ kind: 'account', ref: a.id, name: a.name, detail: T('Account') }))
          .concat(b.funds.map((f) => ({ kind: 'fund', ref: f.id, name: f.name, detail: T('Fund') })))
          .concat([{ kind: 'salary', name: T('The latest salary'), detail: T('From the salary history') }, { kind: 'amount', name: T('An amount'), detail: T('Typed in') }]);
        return {
          title: T('Also counts on'), sub: T('Added to the pot\'s year-end estimate'),
          body: `<div class="card list" style="background:var(--sunk);border:1px solid var(--edge)">${opts.map((o) =>
            `<button class="row" data-act="extra-add" data-id="${esc(d.id)}" data-kind="${o.kind}" data-ref="${esc(o.ref || '')}"><span class="words"><span class="name">${esc(o.name)}</span><span class="detail">${o.detail}</span></span>${icon('plus', { cls: 'chev' })}</button>`).join('')}</div>
            <div class="actions">${closeBtn(T('Cancel'))}</div>`,
        };
      }

      case 'extra-amount': {
        const pot = S.balance.pots.find((x) => x.id === d.id), x = pot && pot.extras[d.i];
        if (!x) return null;
        return {
          title: T('An amount'), sub: esc(pot.name),
          body: field(T('Name'), textWell(`data-bind="extra-name" data-id="${esc(pot.id)}" data-i="${d.i}"`, x.name || '', T('A bonus…'))) +
            field(T('Amount'), moneyWell(`data-bind="extra-amount" data-id="${esc(pot.id)}" data-i="${d.i}"`, x.amount, null)) + `<div class="actions">${closeBtn()}</div>`,
          focus: '[data-bind="extra-name"]',
        };
      }

      case 'fund': {
        const f = S.balance.funds.find((x) => x.id === d.id);
        if (!f) return null;
        return {
          title: f.name || T('New fund'), sub: T(fundKind[f.kind]),
          body: field(T('Name'), textWell(`data-bind="fund-name" data-id="${esc(f.id)}"`, f.name, T('Pension fund…'))) +
            field(T('Value'), moneyWell(`data-bind="fund-amount" data-id="${esc(f.id)}"`, f.amount, null)) +
            byRow(T('Take away or add'), 'rec-by', `data-what="fund" data-id="${esc(f.id)}"`, d, T('Take it away'), T('Add it')) +
            field(T('Kind'), seg([{ val: 'pension', label: T('Pension') }, { val: 'severance', label: T('Severance') }, { val: 'other', label: T('Other') }], f.kind, `data-act="fund-kind" data-id="${esc(f.id)}"`)) +
            `<div class="actions">${roundBtn(`data-act="fund-delete" data-id="${esc(f.id)}"`, 'trash', T('Delete this fund'))}${closeBtn()}</div>`,
          focus: d.isNew ? '[data-bind="fund-name"]' : null,
        };
      }

      case 'salary': {
        const r = S.balance.salaries.find((x) => x.id === d.id);
        if (!r) return null;
        const hist = M.salaryHistory(S.balance.salaries), h = hist.find((x) => x.id === r.id);
        return {
          title: r.company || T('New salary'), sub: h && h.rise != null ? T('{p} on the one before', { p: `${h.rise >= 0 ? '+' : ''}${(h.rise * 100).toFixed(1)}%` }) : '',
          body: field(T('Company'), textWell(`data-bind="sal-company" data-id="${esc(r.id)}"`, r.company, T('Where'))) +
            field(T('Since'), `<input class="well text" type="date" data-bind="sal-date" data-id="${esc(r.id)}" value="${esc(r.date || '')}">`) +
            field(T('Kind'), seg([{ val: 'no', label: T('Actual') }, { val: 'yes', label: T('Estimate') }], r.est ? 'yes' : 'no', `data-act="sal-est" data-id="${esc(r.id)}"`)) +
            (r.est ? field(T('Rise on the one before'), `<label class="well money"><span class="code">%</span><input inputmode="decimal" autocomplete="off" data-bind="sal-growth" data-id="${esc(r.id)}" value="${esc(+(r.growth * 100).toFixed(2))}" placeholder="10"></label>`) +
              `<div class="result"><span class="math">${T('Estimated')}</span><span class="fig">${num(h ? h.amount : 0)}</span></div>`
              : field(T('Monthly salary'), moneyWell(`data-bind="sal-amount" data-id="${esc(r.id)}"`, r.amount, null))) +
            `<div class="actions">${roundBtn(`data-act="sal-delete" data-id="${esc(r.id)}"`, 'trash', T('Delete'))}${closeBtn()}</div>`,
          focus: d.isNew ? '[data-bind="sal-company"]' : null,
        };
      }

      case 'restore': {
        const info = d.info;
        const when = info.exported ? new Date(info.exported) : info.updated ? new Date(info.updated) : null;
        return {
          title: T('Restore this backup?'), sub: d.source === 'drive' ? T('From Google Drive') : esc(d.name || ''),
          body: `<p class="dlg-text">${T('It replaces everything on this phone with the backup: {plans}.', { plans: info.plans.length ? T('planners for {y}', { y: info.plans.join(', ') }) : T('no planners') })}${when && isFinite(when) ? ' ' + T('Made {when}.', { when: esc(when.toLocaleString(loc(), { dateStyle: 'medium', timeStyle: 'short' })) }) : ''}</p>
            <div class="actions"><button class="btn" data-act="close">${T('Cancel')}</button><button class="btn lit" data-act="restore-go">${T('Restore')}</button></div>`,
        };
      }
    }
    return null;
  }
  const nextFreeYear = (y) => { let n = y + 1; while (S.plans.some((p) => p.year === n)) n++; return n; };

  // ---------------------------------------------------------------- drawing
  function render() {
    morph($('#page-planner'), renderPlanner());
    morph($('#page-spending'), renderSpending());
    morph($('#page-balance'), renderBalance());
    morph($('#page-settings'), renderSettings());
    for (const t of tabOrder) $('#page-' + t).hidden = ui.tab !== t;
    renderTabs();
    renderPill();
    renderDialog();
    placeFrames();
  }
  function renderTabs() {
    const late = backupLate(backupState());
    morph($('#tabbar'), `<div class="tabbar-inner">${tabs.map(([id, name, ic]) =>
      `<button role="tab" class="tab-${id}" data-act="tab" data-tab="${id}" aria-selected="${ui.tab === id}" aria-controls="page-${id}">${icon(ic, { on: ui.tab === id })}<span>${T(name)}</span>${id === 'settings' && late ? '<i class="dot-tab" aria-hidden="true"></i>' : ''}</button>`).join('')}<span class="glide" data-key="glide" aria-hidden="true"></span></div>`);
  }
  function renderPill() {
    let html = '';
    if (!ui.dialog && ui.tab === 'spending' && S.spending.tracked.length) html = `<button class="pill float-pill" data-act="new-entry">${T('Add expense')} ${icon('plus', { w: 2 })}</button>`;
    morph($('#pill-slot'), html);
  }
  function renderDialog() {
    const layer = $('#layer');
    const c = ui.dialog && dialogContent();
    if (!c) {
      if (!layer.hidden) { layer.hidden = true; document.body.style.overflow = ''; if (ui.opener && document.contains(ui.opener)) ui.opener.focus({ preventScroll: true }); }
      ui.dialog = null;
      return;
    }
    const opening = layer.hidden, kind = ui.dialog.type + ':' + (ui.dialog.id || ui.dialog.name || '');
    const swapped = !opening && layer.dataset.kind !== kind;
    layer.dataset.kind = kind;
    $('#dlg-title').textContent = c.title;
    $('#dlg-sub').innerHTML = c.sub || '';
    if (swapped) $('#dlg-body').innerHTML = '';
    morph($('#dlg-body'), c.body);
    if (opening) {
      layer.hidden = false;
      document.body.style.overflow = 'hidden';
    }
    if (opening || swapped) {
      const box = $('.dialog', layer);
      box.scrollTop = 0;
      MO.pageIn(box, 0);
      countIn(box, 120, 720, null, true);
      const first = c.focus && $(c.focus, layer);
      requestAnimationFrame(() => (first || box).focus({ preventScroll: true }));
    }
  }

  // ---------------------------------------------------------------- motion
  const fmt = (v) => money(v);
  // figures land this much before what moves beside them, so their last digit is never seen to change after it has stopped
  const EARLY = 40;
  /** Pieces starting one after another, `step` apart, that all land together at Motion.SETTLED (1.2 s after the tap). */
  const together = (delay, step) => (i) => MO.SETTLED - delay - i * step;
  function arrive(tab) {
    const page = $('#page-' + tab);
    countIn(page, 300, MO.SETTLED);
    if (tab === 'planner') { growColumns(page); MO.fill($$('.plan-panel .bal-split', page), 380, 0, together(380, 0)); }
    if (tab === 'spending') {
      const tracks = $$('.free-run i, .track span', page), step = Math.min(40, 360 / Math.max(1, tracks.length));
      MO.fill(tracks, 380, step, together(380, step));
      const pace = $('.pace', page);
      whenSeen(pace, (now) => paceIn(pace, now ? 380 : 0, now ? MO.SETTLED : MO.SETTLED - 380));
    }
    if (tab === 'balance') {
      // the pay period so far and the open section's bars and columns, all landing together
      const fills = $$('.free-run i, .bal-panel .bal-split, .bal-panel .track span', page), step = Math.min(40, 360 / Math.max(1, fills.length));
      MO.fill(fills, 380, step, together(380, step));
      const panel = $('.bal-panel', page);
      whenSeen(panel && $('.sal', panel), (now) => salaryIn(panel, now ? 380 : 0, now ? MO.SETTLED : MO.SETTLED - 380));
    }
  }
  /*
   * A chart that may be below the fold moves when it is seen: at once (`now`), if enough of it is in view, else held at
   * its first frame until a third of it has scrolled into view, and then without the wait it would have had after a tap.
   */
  const seen = new Map();
  function whenSeen(el, fn) {
    if (!el) return;
    if (seen.has(el)) { seen.get(el).disconnect(); seen.delete(el); }
    const r = el.getBoundingClientRect(), shown = Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0);
    if (!('IntersectionObserver' in window) || (r.height > 0 && shown >= Math.min(r.height * 0.3, 120))) { fn(true); return; }
    const go = MO.hold(() => fn(false));
    const io = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting && e.intersectionRatio >= 0.29)) return;
      io.disconnect(); seen.delete(el); go();
    }, { threshold: 0.3 });
    io.observe(el);
    seen.set(el, io);
  }
  /** The pay period's chart on Spending: what is spent counts up as its line draws itself in, both landing at `end`. */
  function paceIn(card, delay, end) {
    const from = Math.max(0, delay - 80);
    MO.countUp($('.pace-fig', card), fmt, from, end - EARLY - from);
    MO.draw($('svg', card), delay, end);
  }
  /** The salary chart: the salary picked counts up as the line draws itself in, both landing at `end`. */
  function salaryIn(panel, delay, end) {
    const from = Math.max(0, delay - 80);
    MO.countUp($('.sal-head.on .bal-fig', panel), fmt, from, end - EARLY - from);
    MO.draw($('.sal svg', panel), delay, end);
  }
  /** A section of Balance (or a group of the planner) opening under the strip: it rises in, its bars fill, its columns
   *  grow and the salary chart draws itself in, done by 0.9 s. */
  function panelIn(panel) {
    if (!panel) return;
    MO.rise([panel], 0);
    const end = 900, fills = $$('.bal-split, .track span', panel), step = Math.min(40, 240 / Math.max(1, fills.length));
    MO.fill(fills, 160, step, (i) => end - 160 - i * step);
    countIn(panel, 100, end);
    whenSeen($('.sal', panel), (now) => salaryIn(panel, now ? 160 : 0, now ? end : end - 160));
  }
  /*
   * The amounts that matter count up from nothing as a page, a section or a dialog comes in (`data-n`, see num): those
   * in view from `delay`, landing at `end`; those still below the fold held at nothing, each counting up once half
   * of it has scrolled into view. The Spending chart's figure and the salary picked count with their charts.
   */
  const heldFigs = new Map();
  let figIO = null;
  /** In a dialog (`all`), every amount counts at once; on a page, the tab bar's top is the bottom of the view. */
  function countIn(root, delay, end, sel, all) {
    if (!root) return;
    const bar = $('#tabbar'), floor = bar && bar.getBoundingClientRect().height > 0 ? bar.getBoundingClientRect().top : window.innerHeight;
    if (!figIO && !all && 'IntersectionObserver' in window) {
      figIO = new IntersectionObserver((es) => {
        for (const e of es) {
          const go = heldFigs.get(e.target);
          if (!go || !e.isIntersecting || e.intersectionRatio < 0.49) continue;
          heldFigs.delete(e.target); figIO.unobserve(e.target); go();
        }
      }, { threshold: 0.5, rootMargin: `0px 0px -${Math.max(0, Math.round(window.innerHeight - floor))}px 0px` });
    }
    for (const el of $$(sel || '[data-n]', root)) {
      if (el.closest('.pace, .sal-heads') || !isFinite(+el.dataset.n)) continue;
      if (heldFigs.has(el)) { heldFigs.delete(el); figIO.unobserve(el); }
      const r = el.getBoundingClientRect();
      if (!(r.height > 0)) continue; // not shown
      if (all || !figIO || (r.top < floor && r.bottom > 0)) MO.countUp(el, fmt, delay, end - EARLY - delay);
      else { heldFigs.set(el, MO.hold(() => MO.countUp(el, fmt, 0, 700))); figIO.observe(el); }
    }
  }
  /** The year's columns grow from the bottom one after another, all landing together; the chosen month's share follows. */
  function growColumns(page) {
    MO.grow($$('.ystack', page), 300, 30, (i) => MO.SETTLED - 300 - i * 30);
    MO.rise($$('.ypct', page), MO.SETTLED - 560);
  }
  function goTo(tab, from) {
    MO.pageIn($('#page-' + tab));
    const btn = $(`#tabbar [data-tab="${tab}"]`);
    if (btn && from !== tab) {
      const box = btn.getBoundingClientRect();
      MO.navigate($('#nav-sweep'), $('#tabbar .glide'), Math.max(0, tabOrder.indexOf(from)), tabOrder.indexOf(tab), tabOrder.length, (box.left + box.width / 2) / window.innerWidth);
    }
    arrive(tab);
  }

  // ---------------------------------------------------------------- changes
  function changed() { S.touch(); render(); }
  function openDialog(spec, opener) {
    ui.opener = opener || document.activeElement;
    ui.dialog = Object.assign({}, spec);
    render();
  }
  function closeDialog() {
    const d = ui.dialog;
    // a new thing left empty goes away again
    if (d && d.isNew) {
      if (d.type === 'line') { const l = findLine(d.id); if (l && !l.name.trim() && M.lineValues(plan(), l, new Array(12).fill(4)).every((v) => !v)) plan().lines = plan().lines.filter((x) => x !== l); }
      if (d.type === 'entry') { const rec = S.period(ui.periodKey || nowKey()); rec.entries = rec.entries.filter((e) => e.id !== d.id || e.amount); }
      if (d.type === 'account') S.balance.accounts = S.balance.accounts.filter((a) => a.id !== d.id || a.name.trim() || a.amount);
      if (d.type === 'pot') S.balance.pots = S.balance.pots.filter((a) => a.id !== d.id || a.name.trim() || a.saved);
      if (d.type === 'fund') S.balance.funds = S.balance.funds.filter((a) => a.id !== d.id || a.name.trim() || a.amount);
      if (d.type === 'salary') S.balance.salaries = S.balance.salaries.filter((a) => a.id !== d.id || a.company.trim() || a.amount);
    }
    ui.dialog = (d && d.back) || null; // back to the dialog this one was opened from, if any
    changed();
  }
  function stepKey(key, d, min, max) {
    const clamp = (v) => Math.max(min, Math.min(max, v));
    const dl = ui.dialog;
    if (key === 'payday') { const n = clamp(settings().payday + d); if (n === settings().payday) return false; settings().payday = n; changed(); return true; }
    if (key === 'line-times') { const l = findLine(dl.id); const n = clamp(l.times + d); if (n === l.times) return false; l.times = n; changed(); return true; }
    if (key === 'new-year') { dl.year = clamp(dl.year + d); render(); return true; }
    if (key === 'plan-year') {
      const p = plan(); let n = p.year + d;
      while (S.plans.some((x) => x.year === n && x !== p)) n += d;
      if (n < min || n > max) return false;
      p.year = n; S.plans.sort((a, b) => a.year - b.year); changed(); return true;
    }
    return false;
  }

  /** The moment a tap began (the finger touching, not the click on lifting), so motion is timed from it. */
  let touch = null;
  document.addEventListener('pointerdown', (e) => { touch = e.isPrimary ? { t: e.timeStamp, el: e.target } : null; }, true);
  function tappedAt(el, e) {
    const t = e && e.timeStamp > 0 ? e.timeStamp : performance.now();
    if (e && e.type === 'click' && touch && el.contains(touch.el) && t - touch.t >= 0 && t - touch.t <= 300) return touch.t;
    return t;
  }

  function pickFile() { $('#import-file').click(); }
  function exportFile() {
    const name = `Budgetwise backup ${iso(today())}.json`, text = S.exportJSON();
    if (A() && A().save) { A().save(name, text); return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  function askRestore(text, source, name) {
    try {
      const info = S.peek(text);
      openDialog({ type: 'restore', text, source, name, info });
    } catch (err) {
      openDialog({ type: 'message', title: T("Couldn't restore"), sub: name || '', text: T("That isn't a Budgetwise backup. Save one from Settings, or make one from the workbook with tools/import_workbook.py.") });
    }
  }

  function act(el, e) {
    const a = el.dataset.act, d = ui.dialog, tap = tappedAt(el, e), p = plan();
    const id = el.dataset.id;
    switch (a) {
      case 'tab': {
        const to = el.dataset.tab, from = ui.tab;
        if (d) ui.dialog = null;
        if (from === to) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
        ui.scroll[from] = window.scrollY;
        ui.tab = to;
        render();
        window.scrollTo(0, ui.scroll[to] || 0);
        centreChips(false); placeFrames();
        MO.at(tap, () => goTo(to, from));
        return;
      }
      case 'bal-tab': {
        const to = el.dataset.tab;
        if (to === ui.balTab) return;
        ui.balTab = to;
        render();
        MO.at(tap, () => panelIn($('#page-balance .bal-panel')));
        return;
      }
      case 'plan-group': {
        const to = el.dataset.group;
        if (to === ui.planGroup) return;
        ui.planGroup = to;
        render();
        MO.at(tap, () => panelIn($('#page-planner .plan-panel')));
        return;
      }
      case 'close': closeDialog(); return;
      case 'open': {
        const dlg = el.dataset.dlg;
        if (dlg === 'new-year') return openDialog({ type: 'new-year', year: nextFreeYear(Math.max(...S.plans.map((x) => x.year))), from: S.plans[S.plans.length - 1].id }, el);
        if (dlg === 'envelope') return openDialog({ type: 'envelope', name: el.dataset.name }, el);
        return openDialog({ type: dlg, id }, el);
      }
      case 'hide-restore': ui.hideRestore = true; delete S.data.fresh; S.save(); render(); return;
      case 'open-plan': {
        if (id === p.id) return;
        S.open(id); ui.month = null;
        render(); centreChips(true);
        MO.at(tap, () => arrive('planner'));
        return;
      }
      case 'month': {
        const m = +el.dataset.m;
        if (m === shownMonth(p)) return;
        ui.month = m;
        render(); centreChips(true);
        MO.at(tap, () => { countIn($('#page-planner'), 0, 700, '.mfigs [data-n], .plan-panel [data-n]'); MO.roll($('#page-planner .ypct')); });
        return;
      }
      case 'period': ui.periodKey = el.dataset.keyPeriod === nowKey() ? null : el.dataset.keyPeriod; render(); centreChips(true); MO.at(tap, () => arrive('spending')); return;
      case 'step': stepKey(el.dataset.key, +el.dataset.d, +el.dataset.min, +el.dataset.max); return;

      // ---- planners
      case 'new-from': d.from = id; render(); return;
      case 'new-create': {
        const made = S.addPlan(d.year, d.from || null);
        if (!made) return;
        ui.dialog = null; ui.month = null;
        render(); centreChips(true);
        MO.at(tap, () => arrive('planner'));
        return;
      }
      case 'plan-copy': {
        const y = nextFreeYear(p.year);
        S.addPlan(y, p.id); ui.dialog = null; ui.month = null; render(); centreChips(true); MO.at(tap, () => arrive('planner'));
        return;
      }
      case 'plan-delete': return openDialog({ type: 'confirm', title: T('Delete {y}?', { y: p.year }), text: T('Its lines and amounts go. Spending and balance stay.'), go: 'plan-delete-go', goLabel: T('Delete'), back: d }, el);
      case 'plan-delete-go': S.removePlan(p.id); ui.dialog = null; ui.month = null; changed(); return;

      // ---- lines
      case 'add-line': {
        const g = el.dataset.group;
        const l = { id: S.uid(), group: g, name: '', kind: 'fixed', v: new Array(12).fill(0) };
        const last = p.lines.map((x) => x.group).lastIndexOf(g);
        p.lines.splice(last < 0 ? p.lines.length : last + 1, 0, l);
        return openDialog({ type: 'line', id: l.id, isNew: true }, el);
      }
      case 'line-kind': {
        const l = findLine(id), k = el.dataset.val;
        if (l.kind === k) return;
        if (k === 'weekly' && l.price == null) Object.assign(l, { price: 0, times: 1, round: false });
        if (k === 'link' && !l.link) { const first = p.lines.find((x) => x.id !== l.id && x.kind !== 'link'); l.link = first ? first.id : null; }
        l.kind = k; changed(); return;
      }
      case 'sums': ui.sums = el.dataset.val === 's'; render(); return;
      case 'line-fill': {
        const l = findLine(id), v = d.all;
        if (v == null) return;
        l.v = new Array(12).fill(v); delete l.f; d.all = null; d.byDone = null; changed(); return;
      }
      // an amount taken away from every month of the line, or added to it; a month with less than that stops at 0
      case 'line-by': {
        const l = findLine(id), by = d.by, sign = +el.dataset.d;
        if (!(by > 0)) return;
        const before = Array.from({ length: 12 }, (_, i) => (l.v || [])[i] || 0);
        l.v = before.map((x) => Math.max(0, x + sign * by)); delete l.f;
        const moved = Math.abs(l.v.reduce((a, b) => a + b, 0) - before.reduce((a, b) => a + b, 0));
        const floored = sign < 0 ? before.filter((x) => x < by).length : 0;
        const said = { v: money(by), y: money(moved), year: p.year };
        d.byDone = { before, text: (sign > 0 ? T('{v} added to each month: {y} more in {year}.', said) : floored ? T('Up to {v} taken away from each month: {y} less in {year}.', said) : T('{v} taken away from each month: {y} less in {year}.', said))
          + (floored ? ' ' + T('{months} had less, so they stop at 0.', { months: I.n(floored, 'month') }) : '') };
        d.by = null;
        changed(); return;
      }
      case 'line-by-undo': {
        const l = findLine(id);
        if (!d.byDone) return;
        l.v = d.byDone.before.slice(); d.byDone = null; changed(); return;
      }
      case 'line-round': findLine(id).round = el.dataset.val === 'yes'; changed(); return;
      case 'line-every': {
        const l = findLine(id), n = +el.dataset.val;
        // at first, this pay period is one between payments and the next is paid in; Paid in changes which
        if (n > 1) { l.every = n; l.due = (nowPeriod().month + 1) % n; } else { delete l.every; delete l.due; }
        changed(); return;
      }
      case 'line-due': findLine(id).due = +el.dataset.val; changed(); return;
      case 'line-link': findLine(id).link = el.dataset.to; changed(); return;
      case 'line-salary': findLine(id).salary = el.dataset.val === 'yes' || undefined; changed(); return;
      case 'line-track': {
        const l = findLine(id), on = el.dataset.val === 'yes', t = S.spending.tracked;
        S.spending.tracked = on ? (t.some((x) => M.sameName(x, l.name)) ? t : t.concat([l.name])) : t.filter((x) => !M.sameName(x, l.name));
        changed(); return;
      }
      case 'line-group': findLine(id).group = el.dataset.val; ui.planGroup = el.dataset.val; changed(); return;
      case 'line-up': {
        const l = findLine(id), same = p.lines.filter((x) => x.group === l.group), i = same.indexOf(l);
        if (i <= 0) return;
        const j = p.lines.indexOf(same[i - 1]), k = p.lines.indexOf(l);
        p.lines.splice(k, 1); p.lines.splice(j, 0, l); changed(); return;
      }
      case 'line-delete': {
        p.lines = p.lines.filter((x) => x.id !== id);
        for (const x of p.lines) if (x.kind === 'link' && x.link === id) { x.kind = 'fixed'; delete x.link; }
        ui.dialog = null; changed(); return;
      }

      // ---- spending
      case 'new-entry': {
        const name = el.dataset.name || (d && d.type === 'envelope' ? d.name : S.spending.tracked[0]);
        if (!name) return;
        const key = ui.periodKey || nowKey(), rec = S.period(key);
        // dated today in this pay period or the next (spent now, from money paid early); undated in one gone by
        const e = { id: S.uid(), envelope: name, note: '', amount: 0, date: key >= nowKey() ? iso(today()) : null };
        rec.entries.push(e);
        return openDialog({ type: 'entry', id: e.id, isNew: true, back: d && d.type === 'envelope' ? d : null }, el);
      }
      case 'entry-env': { const rec = S.period(ui.periodKey || nowKey()); const e = rec.entries.find((x) => x.id === id); if (e) e.envelope = el.dataset.name; changed(); return; }
      case 'entry-delete': { const rec = S.period(ui.periodKey || nowKey()); rec.entries = rec.entries.filter((x) => x.id !== id); ui.dialog = d && d.back ? d.back : null; changed(); return; }
      case 'budget-plan': { const rec = S.period(ui.periodKey || nowKey()); delete rec.budgets[el.dataset.name]; changed(); return; }
      case 'track': S.spending.tracked = S.spending.tracked.concat([el.dataset.name]); ui.dialog = null; changed(); return;
      case 'untrack': S.spending.tracked = S.spending.tracked.filter((x) => !M.sameName(x, el.dataset.name)); ui.dialog = null; changed(); return;
      case 'free-next': if (el.dataset.val === 'next') S.spending.withNext = nextKey(); else delete S.spending.withNext; changed(); return;
      case 'pay-year': payCfg().year = +el.dataset.val; changed(); return;
      case 'pay-integral': payCfg().integral = el.dataset.val === 'yes'; changed(); return;
      case 'pay-deps': payCfg().dependents = el.dataset.val === 'yes'; changed(); return;
      case 'pay-method': payCfg().method = +el.dataset.val; changed(); return;
      case 'paid': { const rec = S.period(ui.periodKey || nowKey()), n = el.dataset.name; if (rec.paid[n]) delete rec.paid[n]; else rec.paid[n] = true; changed(); return; }

      // ---- balance
      case 'add': {
        const what = el.dataset.what, b = S.balance, nid = S.uid();
        if (what === 'account') b.accounts.push({ id: nid, name: '', kind: 'spending', amount: 0 });
        if (what === 'pot') b.pots.push({ id: nid, name: '', saved: 0, line: '', extras: [] });
        if (what === 'fund') b.funds.push({ id: nid, name: '', kind: 'pension', amount: 0 });
        if (what === 'salary') b.salaries.push({ id: nid, company: '', date: iso(today()), amount: 0 });
        return openDialog({ type: what, id: nid, isNew: true }, el);
      }
      case 'acct-kind': S.balance.accounts.find((x) => x.id === id).kind = el.dataset.val; changed(); return;
      // an amount taken away from an account, a pot or a fund, or added to it; one that had less stops at 0
      case 'rec-by': {
        const [r, key] = record(el.dataset.what, id), by = d.by, sign = +el.dataset.d;
        if (!r || !(by > 0)) return;
        const was = r[key] || 0, now = sign > 0 ? was + by : was < 0 ? was - by : Math.max(0, was - by);
        r[key] = now;
        const said = { v: money(by), was: money(was), now: money(now) };
        d.byDone = { was, text: sign > 0 ? T('{v} added: it was {was}, now {now}.', said)
          : was >= 0 && was < by ? T('It had only {was}, so it stops at 0.', said) : T('{v} taken away: it was {was}, now {now}.', said) };
        d.by = null;
        changed(); return;
      }
      case 'rec-by-undo': {
        const [r, key] = record(el.dataset.what, id);
        if (!r || !d.byDone) return;
        r[key] = d.byDone.was; d.byDone = null; changed(); return;
      }
      case 'acct-delete': S.balance.accounts = S.balance.accounts.filter((x) => x.id !== id); for (const pt of S.balance.pots) pt.extras = pt.extras.filter((x) => !(x.kind === 'account' && x.ref === id)); ui.dialog = null; changed(); return;
      case 'pot-line': S.balance.pots.find((x) => x.id === id).line = el.dataset.name; changed(); return;
      case 'pot-delete': S.balance.pots = S.balance.pots.filter((x) => x.id !== id); ui.dialog = null; changed(); return;
      case 'extra-add': {
        const pot = S.balance.pots.find((x) => x.id === id), kind = el.dataset.kind;
        const x = { kind };
        if (el.dataset.ref) x.ref = el.dataset.ref;
        if (kind === 'amount') { x.name = ''; x.amount = 0; }
        pot.extras.push(x);
        ui.dialog = kind === 'amount' ? { type: 'extra-amount', id, i: pot.extras.length - 1, back: { type: 'pot', id } } : { type: 'pot', id };
        changed(); return;
      }
      case 'extra-delete': { const pot = S.balance.pots.find((x) => x.id === id); pot.extras.splice(+el.dataset.i, 1); changed(); return; }
      case 'fund-kind': S.balance.funds.find((x) => x.id === id).kind = el.dataset.val; changed(); return;
      case 'fund-delete': S.balance.funds = S.balance.funds.filter((x) => x.id !== id); ui.dialog = null; changed(); return;
      case 'sal-est': {
        const r = S.balance.salaries.find((x) => x.id === id), on = el.dataset.val === 'yes';
        if (on) { r.est = true; r.growth = r.growth || 0.1; } else { const h = M.salaryHistory(S.balance.salaries).find((x) => x.id === id); r.amount = Math.round(h ? h.amount : r.amount); delete r.est; delete r.growth; }
        changed(); return;
      }
      case 'sal-delete': S.balance.salaries = S.balance.salaries.filter((x) => x.id !== id); ui.dialog = null; changed(); return;

      // ---- settings
      case 'shift': settings().shift = el.dataset.val; changed(); return;
      case 'export': exportFile(); return;
      case 'import': pickFile(); return;
      case 'restore-go': {
        S.restore(d.text);
        ui.dialog = null; ui.month = null; ui.periodKey = null; ui.hideRestore = true;
        render();
        openDialog({ type: 'message', title: T('Restored'), text: T('Everything from the backup is on this phone now.') });
        return;
      }
      case 'backup-connect': if (A()) A().backupConnect(); render(); return;
      case 'backup-disconnect': if (A()) A().backupDisconnect(); render(); return;
      case 'backup-freq': { const st = backupState(); if (A() && st) A().backupSet(el.dataset.val, st.wifiOnly); S.saveNow(); render(); return; }
      case 'backup-net': { const st = backupState(); if (A() && st) A().backupSet(st.frequency, el.dataset.val === 'wifi'); render(); return; }
      case 'backup-now': S.saveNow(); if (A()) A().backupNow(); render(); return;
      // Back up now, from a page's head (backupBtn): Drive in the Android app, its settings until it is connected, a
      // backup file in a browser
      case 'quick-backup': {
        const st = backupState(), as = (data) => act({ dataset: data, contains: (n) => el.contains(n) }, e);
        if (!st) return as({ act: 'export' });
        if (!st.connected) { ui.scroll.settings = 0; return as({ act: 'tab', tab: 'settings' }); }
        if (st.busy || ui.quick) return;
        S.saveNow(); A().backupNow();
        const q = ui.quick = { since: Date.now() };
        q.timer = setTimeout(() => { followQuick(); render(); }, 6500);
        render();
        return;
      }
      case 'quick-settings': closeDialog(); ui.scroll.settings = 0; return act({ dataset: { act: 'tab', tab: 'settings' }, contains: (n) => el.contains(n) }, e);
      case 'backup-restore': if (A()) A().backupRestore(); render(); return;
    }
  }

  /** What a typed field sets. */
  function bind(el) {
    const k = el.dataset.bind, id = el.dataset.id, d = ui.dialog;
    let raw = el.value, v = null, f = null;
    if (el.hasAttribute('data-money')) {
      if (M.isFormula(raw)) { f = raw.trim(); v = M.calc(f); if (!isFinite(v)) v = null; }
      else {
        const caret = el.selectionStart, before = raw.slice(0, caret).replace(/[^0-9.]/g, '').length;
        const g = (raw.trim().startsWith('-') ? '-' : '') + group(raw);
        if (g !== raw) {
          el.value = g;
          let pos = 0, seen = 0;
          while (pos < g.length && seen < before) { if (/[0-9.]/.test(g[pos])) seen++; pos++; }
          el.setSelectionRange(pos, pos);
        }
        v = parse(g);
      }
    }
    const b = S.balance;
    switch (k) {
      case 'line-name': { const l = findLine(id), old = l.name; l.name = raw; if (old.trim()) S.renamed(old, raw.trim()); break; }
      case 'line-note': findLine(id).note = raw; break;
      case 'line-all': d.all = v; render(); return;
      case 'line-by': case 'rec-by': d.by = v; render(); return;
      // a sum keeps only its total; one still being typed waits until it adds up
      case 'line-v': {
        if (f && v == null) return;
        const l = findLine(id);
        (l.v = l.v || new Array(12).fill(0))[+el.dataset.m] = v || 0;
        if (d.byDone) { d.byDone = null; render(); }
        break;
      }
      case 'line-price': { if (f && v == null) return; findLine(id).price = v || 0; break; }
      case 'budget': { const rec = S.period(ui.periodKey || nowKey()); if (v == null) delete rec.budgets[el.dataset.name]; else rec.budgets[el.dataset.name] = v; break; }
      case 'entry-amount': { const e = S.period(ui.periodKey || nowKey()).entries.find((x) => x.id === id); e.amount = v || 0; break; }
      case 'entry-note': { const e = S.period(ui.periodKey || nowKey()).entries.find((x) => x.id === id); e.note = raw; break; }
      case 'entry-date': { const e = S.period(ui.periodKey || nowKey()).entries.find((x) => x.id === id); e.date = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : null; break; }
      case 'acct-name': b.accounts.find((x) => x.id === id).name = raw; break;
      case 'acct-amount': { if (f && v == null) return; b.accounts.find((y) => y.id === id).amount = v || 0; if (d) d.byDone = null; break; }
      case 'pot-name': b.pots.find((x) => x.id === id).name = raw; break;
      case 'pot-saved': { if (f && v == null) return; b.pots.find((y) => y.id === id).saved = v || 0; if (d) d.byDone = null; break; }
      case 'extra-name': b.pots.find((x) => x.id === id).extras[+el.dataset.i].name = raw; break;
      case 'extra-amount': b.pots.find((x) => x.id === id).extras[+el.dataset.i].amount = v || 0; break;
      case 'fund-name': b.funds.find((x) => x.id === id).name = raw; break;
      case 'fund-amount': b.funds.find((x) => x.id === id).amount = v || 0; if (d) d.byDone = null; break;
      case 'sal-company': b.salaries.find((x) => x.id === id).company = raw; break;
      case 'sal-date': b.salaries.find((x) => x.id === id).date = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : null; break;
      case 'sal-amount': b.salaries.find((x) => x.id === id).amount = v || 0; break;
      case 'pay-rate': { const n = parse(raw); if (n == null) delete payCfg().rate; else payCfg().rate = Math.max(0, Math.min(100, n)) / 100; break; }
      case 'pay-allow': { if (f && v == null) return; payCfg().allowance = Math.max(0, v || 0); break; }
      case 'pay-benefit': { if (f && v == null) return; payCfg().benefits = Math.max(0, v || 0); break; }
      case 'pay-gross': { if (f && v == null) return; if (v == null) delete payCfg().gross; else payCfg().gross = Math.max(0, v); break; }
      case 'sal-growth': { const n = parse(raw); b.salaries.find((x) => x.id === id).growth = n == null ? 0 : n / 100; break; }
      case 'currency': { const c = raw.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3); if (c.length === 3) settings().currency = c; break; }
      case 'capacity': { const n = parse(raw); if (n != null && n > 0 && n < 100) settings().capacity = n / 100; break; }
      default: return;
    }
    changed();
  }

  // ---------------------------------------------------------------- events
  /** A light tick under the finger: the phone's own touch feedback in the app, the shortest buzz in a browser. */
  function feel(kind) {
    try {
      if (A() && A().feel) A().feel(kind);
      else if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(kind === 'tap' ? 8 : 5);
    } catch (err) { /* nothing to vibrate with */ }
  }
  function feelTap(el, e) {
    const sw = el.closest('.seg');
    if ((sw || el.classList.contains('chip') || el.classList.contains('ycol')) && el.getAttribute('aria-pressed') === 'true') return;
    if (el.dataset.act === 'step' && holdFired && e.detail !== 0) return;
    feel(sw ? 'switch' : 'tap');
  }

  let holdTimer = 0, holdFired = false, swallowClick = false;
  document.addEventListener('click', (e) => {
    if (swallowClick) { swallowClick = false; e.preventDefault(); return; }
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    if (el.closest('.layer') === null && ui.dialog && el.dataset.act !== 'close') return;
    feelTap(el, e);
    const round = e.target.closest('.btn.round');
    if (round && !round.disabled) MO.ring(round);
    const sw = el.closest('.seg');
    const wasOn = el.getAttribute('aria-pressed') === 'true';
    act(el, e);
    if (sw && sw.isConnected) MO.glint($('.seg-pill', sw));
    const st = el.closest('.strip');
    if (st && st.isConnected && !wasOn) MO.glint($('.strip-frame', st));
  });

  // a switch can be swiped across: the lit frame moves one place towards the swipe
  let swipe = null;
  document.addEventListener('pointerdown', (e) => {
    const sw = e.target.closest && e.target.closest('.seg');
    swipe = sw && e.isPrimary ? { sw, x: e.clientX, y: e.clientY } : null;
  });
  document.addEventListener('pointerup', (e) => {
    if (!swipe) return;
    const { sw, x, y } = swipe;
    swipe = null;
    const dx = e.clientX - x;
    if (Math.abs(dx) < 24 || Math.abs(dx) < Math.abs(e.clientY - y)) return;
    const btns = $$('button', sw), at = btns.findIndex((b) => b.getAttribute('aria-pressed') === 'true');
    const next = btns[Math.max(0, Math.min(btns.length - 1, at + (dx > 0 ? 1 : -1)))];
    swallowClick = true;
    setTimeout(() => { swallowClick = false; }, 350);
    if (!next || next === btns[at] || next.disabled || (ui.dialog && !sw.closest('.layer'))) return;
    feel('switch');
    act(next, e);
    if (sw.isConnected) MO.glint($('.seg-pill', sw));
  });
  document.addEventListener('pointercancel', () => { swipe = null; });

  // steppers repeat while held
  document.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('[data-act="step"]');
    if (!el || el.disabled || e.button !== 0) return;
    holdFired = false;
    clearTimeout(holdTimer);
    const again = (delay) => { holdTimer = setTimeout(() => { holdFired = true; const live = document.querySelector(`[data-act="step"][data-key="${el.dataset.key}"][data-d="${el.dataset.d}"]`); if (live && !live.disabled && stepKey(live.dataset.key, +live.dataset.d, +live.dataset.min, +live.dataset.max) !== false) { feel('step'); again(70); } }, delay); };
    again(420);
  });
  const stopHold = () => clearTimeout(holdTimer);
  document.addEventListener('pointerup', stopHold);
  document.addEventListener('pointercancel', stopHold);

  document.addEventListener('input', (e) => { if (e.target.dataset && e.target.dataset.bind) bind(e.target); });
  // leaving a field that holds a typed sum shows the total it kept
  document.addEventListener('change', (e) => { if (e.target.hasAttribute && e.target.hasAttribute('data-money') && M.isFormula(e.target.value)) render(); });
  // the salary chart picks the salary nearest the finger, and follows it along; the arrow keys step one salary
  let reading = null;
  document.addEventListener('pointerdown', (e) => { const el = e.target.closest && e.target.closest('.sal-pick'); if (el) { reading = el; salaryAt(el, e.clientX); } });
  document.addEventListener('pointermove', (e) => { if (reading) salaryAt(reading, e.clientX); });
  for (const t of ['pointerup', 'pointercancel']) document.addEventListener(t, () => { reading = null; });
  document.addEventListener('keydown', (e) => {
    const el = e.target.closest && e.target.closest('.sal-pick');
    if (!el || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    e.preventDefault();
    pickSalary(el, +el.getAttribute('aria-valuenow') + (e.key === 'ArrowRight' ? 1 : -1));
  });
  document.addEventListener('keydown', (e) => {
    if (!ui.dialog) return;
    if (e.key === 'Escape') { e.preventDefault(); closeDialog(); return; }
    if (e.key === 'Enter' && e.target.matches('#layer input')) {
      e.preventDefault();
      const inputs = $$('#layer input');
      const i = inputs.indexOf(e.target);
      if (i >= 0 && i < inputs.length - 1) inputs[i + 1].focus(); else closeDialog();
    }
  });

  $('#import-file').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (file) askRestore(await file.text(), 'file', file.name);
  });
  window.addEventListener('resize', placeFrames);
  window.addEventListener('pagehide', () => S.saveNow());
  document.addEventListener('visibilitychange', () => { if (document.hidden) S.saveNow(); else render(); });

  // ---------------------------------------------------------------- start
  document.documentElement.lang = I.lang;
  document.title = 'Budgetwise';
  for (const [sel, label] of [['#page-planner', 'Planner'], ['#page-spending', 'Spending'], ['#page-balance', 'Balance'], ['#page-settings', 'Settings'], ['#tabbar', 'Pages']]) {
    const el = $(sel); if (el) el.setAttribute('aria-label', T(label));
  }
  render();
  centreChips(false);
  placeFrames();
  MO.pageIn($('#page-' + ui.tab));
  arrive(ui.tab);
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !A()) {
    navigator.serviceWorker.register('sw.js').catch(() => { /* offline support is a bonus */ });
  }
  /** The Android back button: closes the dialog, then returns to the planner; false when there is nothing to undo. */
  function back() {
    if (ui.dialog) { closeDialog(); return true; }
    if (ui.tab !== 'planner') { act({ dataset: { act: 'tab', tab: 'planner' }, getAttribute: () => null, contains: () => false }); return true; }
    return false;
  }
  window.MonthApp = {
    render, ui, back,
    /** The Android app's backup changed state (connected, backed up, failed). */
    backupChanged() { followQuick(); render(); },
    /** A backup fetched from Google Drive, to ask about before it replaces what is here. */
    restoreFrom(text) { askRestore(text, 'drive'); },
  };
})();
