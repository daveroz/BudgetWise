/*
 * Budgetwise's arithmetic, kept apart from the pages so Node's tests can check it (tests/model.test.js). It is the
 * workbook's formulas, written once:
 *
 *   Pay periods   A month runs from its payday to the next one: "January" is the money paid on 25 January, spent
 *                 until the payday in February. A payday that falls on a weekend moves to the Friday before (or the
 *                 Monday after, or stays, as set).
 *   Weeks         A month's weeks are the Sundays from its payday to the next, both days counted
 *                 (the workbook's NETWORKDAYS.INTL(start, end, "1111110")).
 *   Lines         Every line of a planner is one of:
 *                   fixed   an amount for each month, typed or worked out from a formula (1200000+350000)
 *                   weekly  so much each time, so many times a week, times the month's weeks, rounded up to the
 *                           thousand if asked (=ROUNDUP(($B$3*2)*B5,-3))
 *                   link    the same as another line, month by month (an allowance, spent as it comes in)
 *   Totals        income, expenses, savings and debt a month, each as a share of income; what is left over
 *                 (income less the other three); and how much debt the salary could still carry: what is left of it
 *                 after expenses, times 35%.
 *   Spending      a pay period's budgets (the plan's amounts, or your own) less what has been spent from them.
 *   Balance       what you have (accounts less what you owe on cards), less what is set aside (savings and what is
 *                 still to spend or pay this period, and the next one's too when its pay came early), is what is
 *                 free; each savings pot's year-end estimate adds the savings the plan still has to come this year.
 */
(function (root) {
  const GROUPS = ['income', 'expense', 'saving', 'debt'];
  const MONTHS = 12;

  // ---------------------------------------------------------------- formulas
  /*
   * Works out what is typed in an amount: a number (1,250,000 or 1250000.5) or a little sum, as a spreadsheet would
   * take it: + - * / (also x, ×, ÷), brackets, a % after a number, and ROUNDUP, ROUNDDOWN, ROUND, SUM, MIN and MAX.
   * NaN when it isn't one.
   */
  function calc(input) {
    if (typeof input === 'number') return input;
    // × and ÷ for * and /; an x between numbers too (3 x 4), but not the x of MAX
    let s = String(input == null ? '' : input).trim().replace(/^=/, '').replace(/×/g, '*').replace(/(\d|\))\s*[xX]\s*(?=[\d(.])/g, '$1*').replace(/÷/g, '/')
      .replace(/−/g, '-').replace(/\s+/g, '');
    if (!s) return NaN;
    // thousands' commas inside a number (1,894,000); other commas separate a function's arguments
    s = s.replace(/(\d),(?=\d{3}(?!\d))/g, '$1');
    let i = 0;
    const peek = () => s[i];
    const fail = () => { throw new Error('bad'); };
    function expr() {
      let v = term();
      while (peek() === '+' || peek() === '-') { const op = s[i++]; const w = term(); v = op === '+' ? v + w : v - w; }
      return v;
    }
    function term() {
      let v = factor();
      while (peek() === '*' || peek() === '/') { const op = s[i++]; const w = factor(); v = op === '*' ? v * w : v / w; }
      return v;
    }
    function factor() {
      if (peek() === '+') { i++; return factor(); }
      if (peek() === '-') { i++; return -factor(); }
      let v;
      if (peek() === '(') { i++; v = expr(); if (s[i++] !== ')') fail(); }
      else if (/[A-Za-z]/.test(peek() || '')) {
        const m = /^[A-Za-z]+/.exec(s.slice(i)); i += m[0].length;
        const name = m[0].toUpperCase();
        if (s[i++] !== '(') fail();
        const args = [];
        if (peek() !== ')') { args.push(expr()); while (peek() === ',' || peek() === ';') { i++; args.push(expr()); } }
        if (s[i++] !== ')') fail();
        v = fn(name, args);
      } else {
        const m = /^(\d+\.?\d*|\.\d+)/.exec(s.slice(i));
        if (!m) fail();
        i += m[0].length;
        v = parseFloat(m[0]);
      }
      while (peek() === '%') { i++; v /= 100; }
      return v;
    }
    function fn(name, a) {
      const n = (k) => (a[k] == null ? 0 : a[k]);
      switch (name) {
        case 'ROUNDUP': return roundAway(n(0), n(1), 'up');
        case 'ROUNDDOWN': return roundAway(n(0), n(1), 'down');
        case 'ROUND': return roundAway(n(0), n(1), 'half');
        case 'SUM': return a.reduce((x, y) => x + y, 0);
        case 'MIN': return a.length ? Math.min(...a) : 0;
        case 'MAX': return a.length ? Math.max(...a) : 0;
      }
      return fail();
    }
    try {
      const v = expr();
      return i === s.length && isFinite(v) ? v : NaN;
    } catch (e) { return NaN; }
  }
  /** Rounds as a spreadsheet does, away from zero: ROUNDUP(656660, -3) is 657000. */
  function roundAway(v, digits, how) {
    const f = Math.pow(10, -Math.trunc(digits || 0)), sign = v < 0 ? -1 : 1, x = Math.abs(v) / f;
    const eps = 1e-9 * Math.max(1, x);
    const r = how === 'up' ? Math.ceil(x - eps) : how === 'down' ? Math.floor(x + eps) : Math.floor(x + 0.5 + eps);
    return sign * r * f;
  }
  /** Is it a formula, rather than a plain number? */
  const isFormula = (s) => typeof s === 'string' && /[+*/×÷()%A-Za-z]|\d\s*-/.test(s.replace(/^\s*-/, ''));

  // ---------------------------------------------------------------- pay periods
  const day = (y, m, d) => new Date(y, m, d); // local midnight; m may run past 11 into the next year
  const DAY = 86400000;
  const dayNo = (d) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);

  /** The payday of a month: the set day (or the month's last), moved off a weekend as set. */
  function payday(year, month, settings) {
    const s = settings || {};
    const first = day(year, month, 1);
    const last = day(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const d = day(first.getFullYear(), first.getMonth(), Math.min(Math.max(1, s.payday || 25), last));
    const wd = d.getDay(), shift = s.shift || 'before';
    if (shift === 'before') { if (wd === 6) d.setDate(d.getDate() - 1); else if (wd === 0) d.setDate(d.getDate() - 2); }
    else if (shift === 'after') { if (wd === 6) d.setDate(d.getDate() + 2); else if (wd === 0) d.setDate(d.getDate() + 1); }
    return d;
  }
  /** A month's pay period: from its payday to the day before the next one. */
  function period(year, month, settings) {
    const start = payday(year, month, settings), next = payday(year, month + 1, settings);
    return { year, month, start, next, end: new Date(next.getFullYear(), next.getMonth(), next.getDate() - 1) };
  }
  /** The Sundays from a month's payday to the next payday, both counted. */
  function weeks(year, month, settings) {
    const a = dayNo(payday(year, month, settings)), b = dayNo(payday(year, month + 1, settings));
    // day number 3 was a Sunday (4 Jan 1970)
    const firstSun = a + ((3 - a) % 7 + 7) % 7;
    return firstSun > b ? 0 : Math.floor((b - firstSun) / 7) + 1;
  }
  /** The pay period a day falls in: { year, month } of the payday that opened it. */
  function periodOf(date, settings) {
    const d = day(date.getFullYear(), date.getMonth(), date.getDate());
    let y = d.getFullYear(), m = d.getMonth();
    if (d < payday(y, m, settings)) { m -= 1; if (m < 0) { m = 11; y -= 1; } }
    return { year: y, month: m };
  }
  const periodKey = (year, month) => `${year}-${String(month + 1).padStart(2, '0')}`;
  function keyPeriod(key) { const m = /^(\d{4})-(\d{2})$/.exec(key || ''); return m ? { year: +m[1], month: +m[2] - 1 } : null; }

  // ---------------------------------------------------------------- a planner
  const num = (v) => (typeof v === 'number' && isFinite(v) ? v : 0);
  const sameName = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

  /** A line's amount in each of the 12 months. */
  function lineValues(plan, line, weeksOf, seen) {
    if (line.kind === 'weekly') {
      return weeksOf.map((w) => {
        const raw = num(line.price) * num(line.times) * w;
        return line.round ? roundAway(raw, -3, 'up') : raw;
      });
    }
    if (line.kind === 'link') {
      const src = plan.lines.find((l) => l.id === line.link);
      seen = seen || new Set();
      if (!src || seen.has(line.id)) return new Array(MONTHS).fill(0);
      seen.add(line.id);
      return lineValues(plan, src, weeksOf, seen);
    }
    return Array.from({ length: MONTHS }, (_, m) => num((line.v || [])[m]));
  }

  const share = (part, whole) => (whole > 0 ? part / whole : null);
  const sum = (a) => a.reduce((x, y) => x + y, 0);

  /*
   * Everything a planner shows: each month's weeks and pay period, each line's amounts, each group's totals and
   * share of income, what is left over, and the debt the salary could carry. `year` sums the twelve months.
   */
  function computePlan(plan, settings) {
    const s = settings || {};
    const y = plan.year;
    const weeksOf = Array.from({ length: MONTHS }, (_, m) => weeks(y, m, s));
    const periods = Array.from({ length: MONTHS }, (_, m) => period(y, m, s));
    const values = {};
    for (const l of plan.lines) values[l.id] = lineValues(plan, l, weeksOf);
    const groups = {};
    for (const g of GROUPS) {
      const lines = plan.lines.filter((l) => l.group === g);
      const total = Array.from({ length: MONTHS }, (_, m) => sum(lines.map((l) => values[l.id][m])));
      groups[g] = { lines, total, year: sum(total) };
    }
    const inc = groups.income.total;
    const salaryLines = groups.income.lines.filter((l) => l.salary);
    const salaryOf = salaryLines.length ? salaryLines : groups.income.lines.slice(0, 1);
    const salary = Array.from({ length: MONTHS }, (_, m) => sum(salaryOf.map((l) => values[l.id][m])));
    const capacityRate = typeof s.capacity === 'number' ? s.capacity : 0.35;
    const months = Array.from({ length: MONTHS }, (_, m) => {
      const income = inc[m], expense = groups.expense.total[m], saving = groups.saving.total[m], debt = groups.debt.total[m];
      const capacity = (salary[m] - expense) * capacityRate;
      return {
        month: m, weeks: weeksOf[m], period: periods[m], income, expense, saving, debt,
        expensePct: share(expense, income), savingPct: share(saving, income), debtPct: share(debt, income),
        surplus: income - (expense + saving + debt),
        salary: salary[m], capacity, capacityPct: share(capacity, salary[m]),
      };
    });
    const total = (k) => sum(months.map((x) => x[k]));
    const yearIncome = total('income');
    const year = {
      income: yearIncome, expense: total('expense'), saving: total('saving'), debt: total('debt'), surplus: total('surplus'),
      weeks: sum(weeksOf), salary: total('salary'), capacity: total('capacity'),
    };
    year.expensePct = share(year.expense, yearIncome); year.savingPct = share(year.saving, yearIncome); year.debtPct = share(year.debt, yearIncome);
    return { plan, year: y, weeks: weeksOf, periods, values, groups, months, total: year };
  }

  /** The planner for a year, if there is one. */
  const planFor = (state, year) => state.plans.find((p) => p.year === year) || null;
  /** A line of a planner by its name, in a group (or any). */
  const lineNamed = (plan, name, group) => plan && plan.lines.find((l) => (!group || l.group === group) && sameName(l.name, name));

  // ---------------------------------------------------------------- spending
  const mod = (a, n) => ((a % n) + n) % n;
  /** How often a bill is paid: every month, or every 2 or 3; and which months (those that leave `due` over `every`). */
  const billEvery = (l) => (l.every === 2 || l.every === 3 ? l.every : 1);
  const billDue = (l) => mod(Math.round(num(l.due)), billEvery(l));
  /*
   * A pay period's envelopes: each tracked expense, its budget (yours for this period, or the plan's for its month),
   * what has been spent from it and what is left; and the period's other expenses as bills to tick off as paid.
   */
  function computeSpending(state, key) {
    const p = keyPeriod(key);
    const settings = state.settings;
    const plan = p && planFor(state, p.year);
    const c = plan ? computePlan(plan, settings) : null;
    const rec = (state.spending.periods || {})[key] || {};
    const budgets = rec.budgets || {}, entries = rec.entries || [], paid = rec.paid || {};
    const planned = (name) => { const l = lineNamed(plan, name, 'expense'); return l ? c.values[l.id][p.month] : null; };
    const tracked = state.spending.tracked || [];
    const envelopes = tracked.map((name) => {
      const own = budgets[name];
      const plan_ = planned(name);
      const budget = typeof own === 'number' ? own : num(plan_);
      const list = entries.filter((e) => sameName(e.envelope, name));
      const spent = sum(list.map((e) => num(e.amount)));
      return { name, budget, planned: plan_, own: typeof own === 'number', spent, left: budget - spent, entries: list,
        share: budget > 0 ? spent / budget : spent > 0 ? 1 : 0 };
    });
    // A bill paid every few months (a bimonthly water bill): in the months between payments its monthly share is set
    // aside for the next one, with nothing to tick; in the month it is paid, the months since the last payment come
    // together as one bill to tick off. A month before January comes from the year before's planner, if there is one.
    let before;
    const valueAt = (l, m) => {
      if (m >= 0) return c.values[l.id][m];
      if (before === undefined) { const bp = planFor(state, p.year - 1); before = bp ? { plan: bp, c: computePlan(bp, settings) } : null; }
      const bl = before && lineNamed(before.plan, l.name, 'expense');
      return bl ? before.c.values[bl.id][m + MONTHS] : c.values[l.id][p.month];
    };
    const bills = plan ? plan.lines.filter((l) => l.group === 'expense' && !tracked.some((t) => sameName(t, l.name)))
      .map((l) => {
        const every = billEvery(l), here = c.values[l.id][p.month];
        if (every === 1) return { name: l.name, id: l.id, amount: here, paid: !!paid[l.name], due: true, every };
        const since = mod(p.month - billDue(l), every); // months since the last month it was paid in
        if (since) return { name: l.name, id: l.id, amount: here, paid: false, due: false, every, next: mod(p.month + every - since, MONTHS) };
        let amount = 0;
        for (let k = 0; k < every; k++) amount += valueAt(l, p.month - k);
        return { name: l.name, id: l.id, amount, paid: !!paid[l.name], due: true, every,
          months: Array.from({ length: every }, (_, k) => mod(p.month - every + 1 + k, MONTHS)) };
      })
      .filter((b) => b.amount !== 0) : [];
    const budget = sum(envelopes.map((e) => e.budget)), spent = sum(envelopes.map((e) => e.spent));
    // an envelope spent past its budget has nothing more to take from what you have
    const left = sum(envelopes.map((e) => Math.max(0, e.left)));
    const unpaid = sum(bills.filter((b) => !b.paid).map((b) => b.amount));
    const aside = sum(bills.filter((b) => !b.due).map((b) => b.amount));
    return { key, period: p ? period(p.year, p.month, settings) : null, plan, envelopes, bills, budget, spent, left, unpaid, aside,
      over: envelopes.filter((e) => e.left < 0).length };
  }

  // ---------------------------------------------------------------- net pay (Colombia)
  /*
   * What an employee in Colombia takes home from a monthly salary, under one of two sets of rules:
   *
   *   2026     the law in force: minimum wage 1,750,905 and transport allowance 249,095; UVT 52,374 (DIAN Resolución
   *            000238 de 2025); health and pension 4% each; the solidarity fund as Ley 797 de 2003 has it (1% from
   *            4 minimum wages, up to 2% above 20); withholding on the article 383 table, the 25% exempt income capped
   *            at 790 UVT a year, exempt income and deductions at 40% and 1,340 UVT a year.
   *   2027     the Ley de Rescate Económico as Congress passed it on 21 December 2026 (awaiting the President's
   *            signature), from 1 January 2027: minimum wage 1,927,746 and transport allowance 294,254; UVT 55,673 (DIAN's
   *            draft resolution of 25 November 2026); health by income as the Senate approved it (4% up to 3 minimum
   *            wages, then 4.5%, 5.5%, 6% and 6.5%), on the whole contribution base; withholding from 65 UVT, a 9% bracket
   *            to 95 and 39% above 640 (the fixed amounts carried on from the brackets below); the 25% capped at 630
   *            UVT a year, exempt income and deductions at 40% and 1,180 UVT a year; and the solidarity fund at the
   *            pension reform's rates (Ley 2381 de 2024, in force from 1 April 2027 after sentencia C-264 de 2026).
   *
   * Brackets are [from, rate], in minimum wages (or UVT for the table); `gt` brackets start just above `from`.
   */
  const PAY_RULES = {
    2026: {
      year: 2026, smmlv: 1750905, transport: 249095, uvt: 52374,
      health: [[0, 0.04]],
      fsp: [[4, 0.01], [16, 0.012], [17, 0.014], [18, 0.016], [19, 0.018], [20, 0.02, 'gt']],
      table: [[95, 0.19, 0], [150, 0.28, 10], [360, 0.33, 69], [640, 0.35, 162], [945, 0.37, 268], [2300, 0.39, 770]],
      exempt: 790, cap: 1340,
    },
    2027: {
      year: 2027, smmlv: 1927746, transport: 294254, uvt: 55673, rescate: true,
      health: [[0, 0.04], [3, 0.045, 'gt'], [4, 0.055, 'gt'], [10, 0.06, 'gt'], [20, 0.065, 'gt']],
      fsp: [[4, 0.015], [7, 0.018], [11, 0.025], [19, 0.028], [20, 0.03, 'gt']],
      table: [[65, 0.09, 0], [95, 0.19, 2.7], [150, 0.28, 13.15], [360, 0.33, 71.95], [640, 0.39, 164.35]],
      exempt: 630, cap: 1180,
    },
  };
  /** The rate of the bracket a figure falls in: the last whose start it has reached (or passed, for a `gt` one). */
  const bracket = (list, x) => list.reduce((r, b) => (b[2] === 'gt' ? x > b[0] : x >= b[0]) ? b : r, null);
  /** Article 383's table: the tax on a monthly base, both in UVT. */
  function tax383(table, base) {
    const b = table.reduce((r, x) => (base > x[0] ? x : r), null);
    return b ? (base - b[0]) * b[1] + b[2] : 0;
  }
  /*
   * Net monthly pay from the gross: o.year (2026 or 2027), o.integral (an integral salary: contributions on 70% of it),
   * o.dependents (10% of the income off the withholding base, up to 32 UVT), o.method 2 with o.rate (procedure 2: the
   * employer's fixed percentage, set twice a year, on the same base), o.benefits (paid for you in kind and taxed, such as
   * a life insurance: in the withholding base, not in the pay) and o.allowance (paid in cash and not income, such as a
   * telework allowance: in the pay only). Contributions are on the salary (no less than one minimum wage, no more than
   * 25), the solidarity fund rounded up to the hundred as the contribution return (PILA) pays it; withholding takes the
   * contributions out, then deductions and the 25% exempt within their limits, and is rounded to the thousand. An ordinary
   * salary up to two minimum wages also brings the transport allowance, free of both.
   */
  function netPay(gross, o) {
    o = o || {};
    const r = PAY_RULES[o.year] || PAY_RULES[2026], g = Math.max(0, num(gross)), w = r.smmlv, u = r.uvt;
    const benefits = Math.max(0, num(o.benefits)), allowance = Math.max(0, num(o.allowance));
    const two = o.method === 2, fixed = Math.max(0, Math.min(1, num(o.rate)));
    if (!g) return { rules: r, gross: 0, ibc: 0, health: 0, pension: 0, fsp: 0, tax: 0, transport: 0, allowance: 0, benefits: 0, net: 0, base: 0,
      method: two ? 2 : 1, rates: { health: 0, fsp: 0, tax: two ? fixed : null } };
    const ibc = Math.min(25 * w, Math.max(w, o.integral ? g * 0.7 : g)), n = ibc / w;
    const hr = bracket(r.health, n)[1], fb = bracket(r.fsp, n), fr = fb ? fb[1] : 0;
    const health = Math.round(ibc * hr), pension = Math.round(ibc * 0.04), fsp = Math.ceil((ibc * fr) / 100) * 100;
    const income = g + benefits;
    const net0 = income - health - pension - fsp; // what is left once the contributions, not income for tax, are out
    const deps = o.dependents ? Math.min(0.1 * income, 32 * u) : 0;
    const exempt = Math.min(0.25 * Math.max(0, net0 - deps), (r.exempt / 12) * u);
    const off = Math.min(deps + exempt, 0.4 * net0, (r.cap / 12) * u);
    const base = Math.max(0, net0 - off);
    const tax = Math.round((two ? base * fixed : tax383(r.table, base / u) * u) / 1000) * 1000;
    const transport = !o.integral && g <= 2 * w ? r.transport : 0;
    return { rules: r, gross: g, ibc, health, pension, fsp, tax, transport, allowance, benefits, deps, exempt, off, base, method: two ? 2 : 1,
      net: g - health - pension - fsp - tax + transport + allowance, rates: { health: hr, fsp: fr, tax: two ? fixed : null } };
  }

  // ---------------------------------------------------------------- balance
  const ACCOUNT_KINDS = ['spending', 'savings', 'credit', 'investment'];

  /** Salaries in order, each estimate worked out from the one before it (a growth of 15% on the last). */
  function salaryHistory(list) {
    const rows = (list || []).slice().sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
    let prev = null;
    return rows.map((r) => {
      const amount = r.est && prev != null ? prev * (1 + num(r.growth)) : num(r.amount);
      const out = { ...r, amount, rise: prev > 0 ? amount / prev - 1 : null };
      prev = amount;
      return out;
    });
  }

  /** A date's month, counted from year 0: January 2026 is 2026 × 12. */
  const monthNo = (iso) => { const m = /^(\d{4})-(\d{2})/.exec(iso || ''); return m ? +m[1] * 12 + (+m[2] - 1) : null; };

  /*
   * Where the money stands today: what you have, what is set aside (savings, and what is still to spend or pay in
   * this pay period, and in the next one when you count it: its pay came early, so its budgets and bills are needs
   * now; that holds until its payday, when it is the period running now), what is free; the funds; and each pot's estimate at the end of the year: what is in it, what it
   * counts on (an account, a fund, the latest salary or an amount), and the plan's savings for it still to come this
   * year (the months whose payday is still ahead).
   */
  function computeBalance(state, today) {
    const s = state.settings, b = state.balance;
    const now = today || new Date();
    const cur = periodOf(now, s);
    const spending = computeSpending(state, periodKey(cur.year, cur.month));
    const nextKey = periodKey(cur.month === 11 ? cur.year + 1 : cur.year, (cur.month + 1) % MONTHS);
    const next = state.spending.withNext === nextKey ? computeSpending(state, nextKey) : null;
    const accounts = b.accounts.map((a) => ({ ...a, amount: num(a.amount) }));
    const of = (kind) => sum(accounts.filter((a) => a.kind === kind).map((a) => a.amount));
    const have = of('spending') + of('savings') - of('credit');
    const salaries = salaryHistory(b.salaries);
    const latestSalary = salaries.length ? salaries[salaries.length - 1].amount : 0;
    // the salary paid now: the latest that is not an estimate and has started (the first one, if none has yet)
    const started = salaries.filter((r) => !r.est && (monthNo(r.date) == null || monthNo(r.date) <= now.getFullYear() * 12 + now.getMonth()));
    const currentSalary = started.length ? started[started.length - 1] : salaries[0] || null;
    const funds = b.funds.map((f) => ({ ...f, amount: num(f.amount) }));
    const year = now.getFullYear();
    const plan = planFor(state, year);
    const c = plan ? computePlan(plan, s) : null;
    const nowNo = dayNo(now);
    const ahead = c ? c.periods.map((p) => dayNo(p.start) > nowNo) : [];
    const extraValue = (x) => {
      if (x.kind === 'account') { const a = accounts.find((y) => y.id === x.ref); return a ? a.amount : 0; }
      if (x.kind === 'fund') { const f = funds.find((y) => y.id === x.ref); return f ? f.amount : 0; }
      if (x.kind === 'salary') return latestSalary;
      return num(x.amount);
    };
    const pots = b.pots.map((p) => {
      const line = lineNamed(plan, p.line, 'saving');
      const values = line ? c.values[line.id] : null;
      const toCome = values ? sum(values.filter((_, m) => ahead[m])) : 0;
      const extras = (p.extras || []).map((x) => ({ ...x, value: extraValue(x) }));
      const saved = num(p.saved);
      return { ...p, saved, toCome, extras, estimate: saved + sum(extras.map((x) => x.value)) + toCome, linked: !!line };
    });
    const potsSaved = sum(pots.map((p) => p.saved));
    const saved = potsSaved + of('savings');
    const needs = spending.left + spending.unpaid + (next ? next.left + next.unpaid : 0);
    const setAside = saved + needs;
    // the same free, as it reads best: a savings account counts in what you have and in what is set aside, so it drops
    // out; what is left is the money in the everyday accounts, less the pots, less what the pay period still needs
    const everyday = of('spending') - of('credit');
    return {
      today: now, period: spending.period, spending, next, nextKey, until: (next || spending).period.next, needs, accounts, have, owed: of('credit'), invested: of('investment'),
      everyday, potsSaved, spendable: everyday - potsSaved,
      saved, setAside, free: have - setAside, pots, funds, fundsTotal: sum(funds.map((f) => f.amount)), salaries, latestSalary, currentSalary,
      planYear: plan ? year : null,
    };
  }

  root.MonthModel = {
    GROUPS, MONTHS, ACCOUNT_KINDS, calc, isFormula, roundAway, payday, period, weeks, periodOf, periodKey, keyPeriod,
    lineValues, computePlan, computeSpending, computeBalance, PAY_RULES, netPay, tax383, billEvery, billDue, salaryHistory, planFor, lineNamed, sameName, dayNo,
  };
})(typeof window !== 'undefined' ? window : globalThis);
