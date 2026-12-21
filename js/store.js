/*
 * What Budgetwise keeps: the planners (one a year), what you track and spend each pay period, your accounts, savings
 * pots, funds and salaries, and the settings. Kept in this browser (localStorage), saved a moment after each
 * change; in the Android app also written to a file the app backs up (Android's own backup, and Google Drive when
 * that is on). A backup is the whole of it as JSON; restoring one replaces what is here.
 */
(function (root) {
  const M = root.MonthModel;
  const KEY = 'monthwise.v1'; // the app's first name, Monthwise: kept, so what is here carries over
  const tr = (s) => (root.MonthI18n ? root.MonthI18n.T(s) : s);
  const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
  const DEFAULT_SETTINGS = { currency: 'COP', payday: 25, shift: 'before', capacity: 0.35 };
  const zero12 = () => new Array(12).fill(0);

  const fixed = (group, name, extra) => Object.assign({ id: uid(), group, name: tr(name), kind: 'fixed', v: zero12() }, extra || {});
  /** A first planner: the usual lines, every amount still to fill in. */
  function starterPlan(year) {
    return {
      id: uid(), year, created: Date.now(), updated: Date.now(),
      lines: [
        fixed('income', 'Salary', { salary: true }),
        fixed('expense', 'Rent'),
        fixed('expense', 'Groceries'),
        { id: uid(), group: 'expense', name: tr('Transport'), kind: 'weekly', price: 0, times: 5, round: true },
        fixed('expense', 'Bills'),
        fixed('expense', 'Phone and internet'),
        fixed('saving', 'Emergency fund'),
        fixed('debt', 'Credit card'),
      ],
    };
  }
  function fresh() {
    const plan = starterPlan(new Date().getFullYear());
    return {
      version: 1, settings: Object.assign({}, DEFAULT_SETTINGS), plans: [plan], activePlan: plan.id,
      spending: { tracked: [tr('Groceries'), tr('Transport')], periods: {} },
      balance: {
        accounts: [
          { id: uid(), name: tr('Debit card'), kind: 'spending', amount: 0 },
          { id: uid(), name: tr('Cash'), kind: 'spending', amount: 0 },
          { id: uid(), name: tr('Credit card'), kind: 'credit', amount: 0 },
        ],
        pots: [], funds: [], salaries: [],
      },
      created: Date.now(), updated: Date.now(),
      fresh: true, // nothing typed in yet: the planner offers to restore a backup until something is
    };
  }

  // ---------------------------------------------------------------- repair
  const amount = (v) => (typeof v === 'number' && isFinite(v) ? v : +v && isFinite(+v) ? +v : 0);
  const text = (v, max) => String(v == null ? '' : v).slice(0, max || 60);
  const oneOf = (v, list, dflt) => (list.includes(v) ? v : dflt);
  const formula = (v) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 200) : null);
  /** Amounts are kept as totals: a sum typed in an earlier version, or brought from the workbook, becomes its total. */
  const total = (f, v) => { const x = formula(f) ? M.calc(f) : NaN; return isFinite(x) ? x : amount(v); };
  const list = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
  const id = (v) => (typeof v === 'string' && v ? v.slice(0, 40) : uid());

  function repairLine(l) {
    const out = { id: id(l.id), group: oneOf(l.group, M.GROUPS, 'expense'), name: text(l.name), kind: oneOf(l.kind, ['fixed', 'weekly', 'link'], 'fixed') };
    if (l.note) out.note = text(l.note, 200);
    if (l.salary) out.salary = true;
    if (out.kind === 'weekly') {
      out.price = total(l.pf, l.price);
      out.times = Math.max(0, Math.min(14, Math.round(amount(l.times))));
      out.round = !!l.round;
    } else if (out.kind === 'link') {
      out.link = typeof l.link === 'string' ? l.link : null;
    }
    // a fixed line's amounts, kept on any line so switching kinds and back loses nothing
    out.v = Array.from({ length: 12 }, (_, m) => total((l.f || [])[m], (l.v || [])[m]));
    // a bill paid every 2 or 3 months, and which of them it is paid in
    if (l.every === 2 || l.every === 3) { out.every = l.every; out.due = Math.max(0, Math.min(l.every - 1, Math.round(amount(l.due)))); }
    return out;
  }
  function repairPlan(p) {
    const year = Math.round(amount(p.year)) || new Date().getFullYear();
    const lines = list(p.lines).map(repairLine);
    for (const l of lines) if (l.kind === 'link' && !lines.some((x) => x.id === l.link && x !== l)) { l.kind = 'fixed'; delete l.link; }
    return { id: id(p.id), year: Math.max(1990, Math.min(2200, year)), lines, created: amount(p.created) || Date.now(), updated: amount(p.updated) || Date.now() };
  }
  function repair(s) {
    const out = {
      version: 1,
      settings: Object.assign({}, DEFAULT_SETTINGS, s.settings || {}),
      plans: list(s.plans).map(repairPlan),
      spending: { tracked: [], periods: {} },
      balance: { accounts: [], pots: [], funds: [], salaries: [] },
      created: amount(s.created) || Date.now(), updated: amount(s.updated) || Date.now(),
    };
    if (s.fresh === true) out.fresh = true;
    const st = out.settings;
    st.currency = /^[A-Z]{3}$/.test(st.currency) ? st.currency : 'COP';
    st.payday = Math.max(1, Math.min(31, Math.round(amount(st.payday)) || 25));
    st.shift = oneOf(st.shift, ['before', 'after', 'none'], 'before');
    st.capacity = amount(st.capacity) > 0 && amount(st.capacity) < 1 ? amount(st.capacity) : 0.35;
    // the net pay calculator's last figures (Balance › Salary)
    const np = st.netPay && typeof st.netPay === 'object' ? st.netPay : null;
    if (np) st.netPay = Object.assign(typeof np.gross === 'number' && isFinite(np.gross) ? { gross: Math.max(0, np.gross) } : {},
      np.year === 2026 || np.year === 2027 ? { year: np.year } : {}, { integral: !!np.integral, dependents: !!np.dependents },
      np.method === 2 ? { method: 2 } : {}, typeof np.rate === 'number' && np.rate >= 0 && np.rate <= 1 ? { rate: np.rate } : {},
      { allowance: Math.max(0, amount(np.allowance)), benefits: Math.max(0, amount(np.benefits)) });
    else delete st.netPay;
    if (!out.plans.length) out.plans.push(starterPlan(new Date().getFullYear()));
    // one planner a year
    const seen = new Set();
    out.plans = out.plans.filter((p) => !seen.has(p.year) && seen.add(p.year)).sort((a, b) => a.year - b.year);
    out.activePlan = out.plans.some((p) => p.id === s.activePlan) ? s.activePlan : (M.planFor(out, new Date().getFullYear()) || out.plans[out.plans.length - 1]).id;

    const sp = s.spending || {};
    out.spending.tracked = Array.from(new Set((Array.isArray(sp.tracked) ? sp.tracked : []).map((x) => text(x)).filter(Boolean)));
    // the next pay period counted in what is free, its pay having come early (until its payday)
    if (M.keyPeriod(sp.withNext)) out.spending.withNext = sp.withNext;
    for (const [key, rec] of Object.entries(sp.periods || {})) {
      if (!M.keyPeriod(key) || !rec || typeof rec !== 'object') continue;
      const budgets = {};
      for (const [k, v] of Object.entries(rec.budgets || {})) if (typeof v === 'number' && isFinite(v)) budgets[text(k)] = v;
      const paid = {};
      for (const [k, v] of Object.entries(rec.paid || {})) if (v) paid[text(k)] = true;
      out.spending.periods[key] = {
        budgets, paid,
        entries: list(rec.entries).map((e) => ({ id: id(e.id), envelope: text(e.envelope), note: text(e.note, 80), amount: amount(e.amount),
          date: typeof e.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.date) ? e.date : null })),
      };
    }

    const b = s.balance || {};
    out.balance.accounts = list(b.accounts).map((a) => Object.assign({ id: id(a.id), name: text(a.name), kind: oneOf(a.kind, M.ACCOUNT_KINDS, 'spending'), amount: total(a.f, a.amount) }));
    out.balance.funds = list(b.funds).map((f) => ({ id: id(f.id), name: text(f.name), kind: oneOf(f.kind, ['pension', 'severance', 'other'], 'other'), amount: amount(f.amount) }));
    out.balance.pots = list(b.pots).map((p) => Object.assign({
      id: id(p.id), name: text(p.name), saved: total(p.f, p.saved), line: text(p.line),
      extras: list(p.extras).map((x) => Object.assign({ kind: oneOf(x.kind, ['account', 'fund', 'salary', 'amount'], 'amount') },
        x.ref ? { ref: text(x.ref, 40) } : {}, x.name ? { name: text(x.name) } : {}, x.kind === 'amount' || !x.kind ? { amount: amount(x.amount) } : {})),
    }));
    out.balance.salaries = list(b.salaries).map((r) => Object.assign({ id: id(r.id), company: text(r.company),
      date: typeof r.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : null, amount: amount(r.amount) },
    r.est ? { est: true, growth: amount(r.growth) } : {}));
    return out;
  }

  // ---------------------------------------------------------------- keeping
  const android = () => root.MonthAndroid;
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (s && Array.isArray(s.plans)) return repair(s);
    } catch (e) { /* first visit, or storage off */ }
    // a new phone, or the app reinstalled: what Android's backup brought back, if anything
    try {
      const restored = android() && android().restored && android().restored();
      if (restored) { const s = JSON.parse(restored); if (s && Array.isArray(s.plans)) { const out = repair(s); out.fromBackup = true; return out; } }
    } catch (e) { /* nothing restored */ }
    return fresh();
  }

  let data = load();
  let timer = 0;
  const listeners = [];

  function serialize() {
    const { fromBackup, ...rest } = data;
    return JSON.stringify(Object.assign({ app: 'monthwise' }, rest)); // a backup's mark, kept from the first name
  }
  function saveNow() {
    clearTimeout(timer);
    let ok = true;
    const json = serialize();
    try { localStorage.setItem(KEY, json); } catch (e) { ok = false; }
    try { if (android() && android().snapshot) android().snapshot(json); } catch (e) { /* the app's copy is a bonus */ }
    return ok;
  }
  function save() { clearTimeout(timer); timer = setTimeout(saveNow, 400); }
  function touch() { data.updated = Date.now(); delete data.fresh; save(); listeners.forEach((f) => f()); }
  if (data.fromBackup) saveNow();

  const plans = () => data.plans;
  const api = {
    get data() { return data; },
    get settings() { return data.settings; },
    get plans() { return data.plans; },
    get active() { return data.plans.find((p) => p.id === data.activePlan) || data.plans[data.plans.length - 1]; },
    get spending() { return data.spending; },
    get balance() { return data.balance; },
    uid, save, saveNow, touch, starterPlan, serialize,
    onChange(f) { listeners.push(f); },
    open(id) { if (plans().some((p) => p.id === id)) { data.activePlan = id; save(); } },
    /** A planner for another year: a copy of one (its lines and amounts), or the usual lines to fill in. */
    addPlan(year, fromId) {
      if (plans().some((p) => p.year === year)) return null;
      const src = plans().find((p) => p.id === fromId);
      let plan;
      if (src) {
        plan = JSON.parse(JSON.stringify(src));
        plan.id = uid(); plan.year = year; plan.created = plan.updated = Date.now();
        const ids = {};
        for (const l of plan.lines) { const n = uid(); ids[l.id] = n; l.id = n; }
        for (const l of plan.lines) if (l.kind === 'link') l.link = ids[l.link] || null;
      } else plan = starterPlan(year);
      data.plans.push(plan);
      data.plans.sort((a, b) => a.year - b.year);
      data.activePlan = plan.id;
      touch();
      return plan;
    },
    removePlan(id) {
      if (plans().length < 2) return false;
      data.plans = plans().filter((p) => p.id !== id);
      if (!plans().some((p) => p.id === data.activePlan)) data.activePlan = plans()[plans().length - 1].id;
      touch();
      return true;
    },
    /** A pay period's record (budgets, expenses, bills paid), made when first needed. */
    period(key) {
      const ps = data.spending.periods;
      return ps[key] || (ps[key] = { budgets: {}, entries: [], paid: {} });
    },
    /** A line renamed in a planner: what tracks it by name (budgets, expenses, bills, pots) follows. */
    renamed(from, to) {
      if (!from || !to || M.sameName(from, to)) return;
      const same = (x) => M.sameName(x, from);
      data.spending.tracked = data.spending.tracked.map((x) => (same(x) ? to : x));
      for (const rec of Object.values(data.spending.periods)) {
        for (const k of Object.keys(rec.budgets)) if (same(k)) { rec.budgets[to] = rec.budgets[k]; delete rec.budgets[k]; }
        for (const k of Object.keys(rec.paid)) if (same(k)) { rec.paid[to] = rec.paid[k]; delete rec.paid[k]; }
        for (const e of rec.entries) if (same(e.envelope)) e.envelope = to;
      }
      for (const p of data.balance.pots) if (same(p.line)) p.line = to;
    },
    exportJSON() {
      const { fromBackup, ...rest } = data;
      return JSON.stringify(Object.assign({ app: 'monthwise', exported: new Date().toISOString() }, rest), null, 1);
    },
    /** Reads a backup without keeping it: what it holds, for asking before it replaces what is here. */
    peek(text) {
      const j = JSON.parse(text);
      if (!j || j.app !== 'monthwise' || !Array.isArray(j.plans)) throw new Error('not a Budgetwise backup');
      const s = repair(j);
      return { state: s, plans: s.plans.map((p) => p.year), exported: j.exported || null, updated: s.updated };
    },
    /** Replaces everything here with a backup's. */
    restore(text) {
      data = api.peek(text).state;
      delete data.fresh;
      data.updated = Date.now();
      saveNow();
      listeners.forEach((f) => f());
      return data;
    },
    reset() { data = fresh(); saveNow(); listeners.forEach((f) => f()); },
  };
  root.MonthStore = api;
})(typeof window !== 'undefined' ? window : globalThis);
