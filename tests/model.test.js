// The workbook's arithmetic, checked on made-up figures (the real ones never leave your phone).
const test = require('node:test');
const assert = require('node:assert');
require('../js/model.js');
const M = globalThis.MonthModel;

const S = { payday: 25, shift: 'before', capacity: 0.35 };
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

test('sums work as in a spreadsheet', () => {
  assert.strictEqual(M.calc('1200000+350000'), 1550000);
  assert.strictEqual(M.calc('=ROUNDUP(480000+(95000*1.19),-3)'), 594000);
  assert.strictEqual(M.calc('ROUNDUP((8450+12000)*3*4,-3)'), 246000);
  assert.strictEqual(M.calc('1,894,000 + 6000'), 1900000);
  assert.strictEqual(M.calc('100 × 3 ÷ 4'), 75);
  assert.strictEqual(M.calc('3 x 4'), 12);
  assert.strictEqual(M.calc('10%*200'), 20);
  assert.strictEqual(M.calc('MAX(1,5,3)+MIN(2,4)+SUM(1,1)'), 9);
  assert.ok(Number.isNaN(M.calc('5+')));
  assert.ok(Number.isNaN(M.calc('NOPE(1)')));
  assert.strictEqual(M.isFormula('1200000+350000'), true);
  assert.strictEqual(M.isFormula('1,250,000'), false);
  assert.strictEqual(M.isFormula('-500'), false);
});

test('rounding goes away from zero, as ROUNDUP does', () => {
  assert.strictEqual(M.roundAway(656660, -3, 'up'), 657000);
  assert.strictEqual(M.roundAway(656000, -3, 'up'), 656000);
  assert.strictEqual(M.roundAway(-1200, -3, 'up'), -2000);
  assert.strictEqual(M.roundAway(1500, -3, 'half'), 2000);
  assert.strictEqual(M.roundAway(1999, -3, 'down'), 1000);
});

test('a payday on a weekend moves to the Friday before', () => {
  assert.strictEqual(ymd(M.payday(2026, 3, S)), '2026-04-24'); // 25 April 2026 is a Saturday
  assert.strictEqual(ymd(M.payday(2026, 9, S)), '2026-10-23'); // 25 October 2026 is a Sunday
  assert.strictEqual(ymd(M.payday(2026, 9, { ...S, shift: 'after' })), '2026-10-26');
  assert.strictEqual(ymd(M.payday(2026, 9, { ...S, shift: 'none' })), '2026-10-25');
  assert.strictEqual(ymd(M.payday(2026, 1, { ...S, payday: 31 })), '2026-02-27'); // the month's last day, a Saturday
});

test("a month's weeks are the Sundays from its payday to the next, as the workbook counts them", () => {
  assert.deepStrictEqual(Array.from({ length: 12 }, (_, m) => M.weeks(2026, m, S)), [5, 4, 4, 5, 4, 4, 5, 4, 4, 5, 4, 5]);
  assert.deepStrictEqual(Array.from({ length: 12 }, (_, m) => M.weeks(2027, m, S)), [4, 4, 4, 5, 4, 4, 5, 4, 5, 4, 4, 5]);
  const p = M.period(2026, 10, S);
  assert.strictEqual(ymd(p.start), '2026-11-25');
  assert.strictEqual(ymd(p.end), '2026-12-24');
});

test('a day belongs to the pay period of the payday before it', () => {
  assert.deepStrictEqual(M.periodOf(new Date(2026, 11, 9), S), { year: 2026, month: 10 });
  assert.deepStrictEqual(M.periodOf(new Date(2026, 11, 24), S), { year: 2026, month: 10 });
  assert.deepStrictEqual(M.periodOf(new Date(2026, 11, 25), S), { year: 2026, month: 11 });
  assert.deepStrictEqual(M.periodOf(new Date(2026, 9, 23), S), { year: 2026, month: 9 }); // October's payday, moved off Sunday the 25th
  assert.deepStrictEqual(M.periodOf(new Date(2027, 0, 10), S), { year: 2026, month: 11 });
  assert.strictEqual(M.periodKey(2026, 10), '2026-11');
  assert.deepStrictEqual(M.keyPeriod('2026-11'), { year: 2026, month: 10 });
});

const plan = () => ({
  id: 'p', year: 2026,
  lines: [
    { id: 'sal', group: 'income', name: 'Salary', kind: 'fixed', v: new Array(12).fill(10000000), salary: true },
    { id: 'pass', group: 'income', name: 'Pass', kind: 'fixed', v: new Array(12).fill(500000) },
    { id: 'rent', group: 'expense', name: 'Rent', kind: 'fixed', v: new Array(12).fill(2000000) },
    { id: 'bus', group: 'expense', name: 'Bus', kind: 'weekly', price: 8450 + 12000, times: 3, round: true, v: [] },
    { id: 'lunch', group: 'expense', name: 'Lunch', kind: 'weekly', price: 45000, times: 2, round: false, v: [] },
    { id: 'passx', group: 'expense', name: 'Pass spent', kind: 'link', link: 'pass', v: [] },
    { id: 'home', group: 'saving', name: 'Home', kind: 'fixed', v: new Array(12).fill(3000000) },
    { id: 'card', group: 'debt', name: 'Card', kind: 'fixed', v: new Array(12).fill(1000000) },
  ],
});

test('weekly lines multiply by the weeks and round up to the thousand when asked', () => {
  const c = M.computePlan(plan(), S);
  assert.strictEqual(c.values.bus[0], 307000); // 20,450 × 3 × 5 = 306,750, rounded up
  assert.strictEqual(c.values.bus[1], 246000); // × 4 weeks = 245,400
  assert.strictEqual(c.values.lunch[0], 450000);
  assert.strictEqual(c.values.lunch[1], 360000);
  assert.deepStrictEqual(c.values.passx, c.values.pass);
});

test('totals, shares, what is left over and the debt capacity', () => {
  const c = M.computePlan(plan(), S), m = c.months[1]; // February: 4 weeks
  assert.strictEqual(m.income, 10500000);
  assert.strictEqual(m.expense, 2000000 + 246000 + 360000 + 500000);
  assert.strictEqual(m.saving, 3000000);
  assert.strictEqual(m.debt, 1000000);
  assert.strictEqual(m.surplus, 10500000 - (3106000 + 3000000 + 1000000));
  assert.ok(Math.abs(m.expensePct - 3106000 / 10500000) < 1e-12);
  assert.strictEqual(m.salary, 10000000);
  assert.ok(Math.abs(m.capacity - (10000000 - 3106000) * 0.35) < 1e-6);
  assert.ok(Math.abs(m.capacityPct - m.capacity / 10000000) < 1e-12);
  assert.strictEqual(c.total.income, 12 * 10500000);
  assert.strictEqual(c.total.surplus, c.months.reduce((a, x) => a + x.surplus, 0));
});

test('a line the same as another that points back at it is nothing, not a loop', () => {
  const p = plan();
  p.lines.push({ id: 'a', group: 'expense', name: 'A', kind: 'link', link: 'b' }, { id: 'b', group: 'expense', name: 'B', kind: 'link', link: 'a' });
  const c = M.computePlan(p, S);
  assert.deepStrictEqual(c.values.a, new Array(12).fill(0));
});

const state = () => ({
  settings: S,
  plans: [plan()],
  spending: {
    tracked: ['Bus', 'Lunch'],
    periods: {
      '2026-11': {
        budgets: { Lunch: 300000 },
        entries: [
          { id: 'e1', envelope: 'Bus', amount: 100000 }, { id: 'e2', envelope: 'bus', amount: 50000 },
          { id: 'e3', envelope: 'Lunch', amount: 350000 },
        ],
        paid: { Rent: true },
      },
    },
  },
  balance: {
    accounts: [
      { id: 'deb', name: 'Debit', kind: 'spending', amount: 9000000 },
      { id: 'sav', name: 'Savings', kind: 'savings', amount: 500000 },
      { id: 'cc', name: 'Card', kind: 'credit', amount: 1200000 },
      { id: 'dep', name: 'Deposit', kind: 'investment', amount: 30000000 },
    ],
    pots: [{ id: 'pot', name: 'Home', saved: 4000000, line: 'home', extras: [{ kind: 'account', ref: 'dep' }, { kind: 'salary' }, { kind: 'amount', amount: 250000 }] }],
    funds: [{ id: 'f', name: 'Pension', kind: 'pension', amount: 7000000 }],
    salaries: [
      { id: 's1', company: 'A', date: '2024-01-01', amount: 8000000 },
      { id: 's2', company: 'A', date: '2025-01-01', amount: 10000000 },
      { id: 's3', company: 'A', date: '2027-01-01', est: true, growth: 0.15 },
    ],
  },
});

test("a pay period's budgets: the plan's amount or your own, less what is spent; overspending takes nothing more", () => {
  const sp = M.computeSpending(state(), '2026-11');
  const bus = sp.envelopes.find((e) => e.name === 'Bus'), lunch = sp.envelopes.find((e) => e.name === 'Lunch');
  assert.strictEqual(bus.budget, 246000); // November has 4 weeks
  assert.strictEqual(bus.spent, 150000); // names match whatever their case
  assert.strictEqual(bus.left, 96000);
  assert.strictEqual(lunch.own, true);
  assert.strictEqual(lunch.budget, 300000);
  assert.strictEqual(lunch.left, -50000);
  assert.strictEqual(sp.left, 96000); // Lunch's overspend doesn't eat into Bus
  assert.strictEqual(sp.over, 1);
  // the untracked expenses are bills: Rent is paid, Pass spent is not
  assert.deepStrictEqual(sp.bills.map((b) => [b.name, b.paid]), [['Rent', true], ['Pass spent', false]]);
  assert.strictEqual(sp.unpaid, 500000);
});

test('the balance: what you have, what is set aside, what is free, and each pot by December', () => {
  const b = M.computeBalance(state(), new Date(2026, 11, 9));
  assert.strictEqual(b.have, 9000000 + 500000 - 1200000);
  assert.strictEqual(b.saved, 4000000 + 500000);
  assert.strictEqual(b.setAside, 4500000 + 96000 + 500000);
  assert.strictEqual(b.free, b.have - b.setAside);
  // read another way: the everyday accounts, less the pots, less what the pay period still needs
  assert.strictEqual(b.everyday, 9000000 - 1200000);
  assert.strictEqual(b.potsSaved, 4000000);
  assert.strictEqual(b.spendable, b.everyday - b.potsSaved);
  assert.strictEqual(b.free, b.spendable - b.spending.left - b.spending.unpaid);
  assert.strictEqual(b.fundsTotal, 7000000);
  assert.strictEqual(Math.round(b.latestSalary), 11500000); // the estimate: 15% on the one before
  const pot = b.pots[0];
  assert.strictEqual(pot.toCome, 3000000); // only December's payday is still ahead on 9 December
  assert.strictEqual(Math.round(pot.estimate), 4000000 + 30000000 + 11500000 + 250000 + 3000000);
});

test("the next pay period counts in what is free while its pay has come early, until its payday", () => {
  const st = state(), day = new Date(2026, 11, 9);
  const off = M.computeBalance(st, day);
  assert.strictEqual(off.next, null);
  assert.strictEqual(off.nextKey, '2026-12');
  assert.strictEqual(M.dayNo(off.until), M.dayNo(off.spending.period.next));
  st.spending.withNext = '2026-12';
  st.spending.periods['2026-12'] = { budgets: {}, entries: [{ id: 'd1', envelope: 'Bus', amount: 40000 }], paid: { Rent: true } };
  const on = M.computeBalance(st, day), dec = M.computeSpending(st, '2026-12');
  assert.strictEqual(on.next.key, '2026-12');
  assert.ok(dec.left + dec.unpaid > 0);
  assert.strictEqual(on.free, off.free - dec.left - dec.unpaid);
  assert.strictEqual(on.setAside, off.setAside + dec.left + dec.unpaid);
  assert.strictEqual(M.dayNo(on.until), M.dayNo(dec.period.next)); // free until December's period ends
  // from its payday it is the period running now: counted once, as that, and January is not counted
  const later = M.computeBalance(st, new Date(2026, 11, 28));
  assert.strictEqual(later.spending.key, '2026-12');
  assert.strictEqual(later.next, null);
});

test('salaries in order, each estimate worked out from the one before', () => {
  const h = M.salaryHistory(state().balance.salaries.slice().reverse());
  assert.deepStrictEqual(h.map((r) => r.id), ['s1', 's2', 's3']);
  assert.strictEqual(h[0].rise, null);
  assert.ok(Math.abs(h[1].rise - 0.25) < 1e-12);
  assert.ok(Math.abs(h[2].amount - 11500000) < 1e-6);
});

test('the salary paid now: the latest that has started, not an estimate', () => {
  const st = { settings: S, plans: [], spending: { tracked: [], periods: {} },
    balance: { accounts: [], pots: [], funds: [], salaries: [
      { id: 'a', date: '2025-03-01', amount: 3000000 }, { id: 'b', date: '2026-03-01', amount: 3500000 },
      { id: 'c', date: '2026-09-01', amount: 4000000 }, { id: 'd', date: '2027-03-01', est: true, growth: 0.1 }] } };
  assert.strictEqual(M.computeBalance(st, new Date(2026, 6, 9)).currentSalary.id, 'b');
  assert.strictEqual(M.computeBalance(st, new Date(2026, 8, 2)).currentSalary.id, 'c');
});

test('a bill paid every 2 months: set aside between payments, ticked once for both months, across the new year too', () => {
  const water = (id, v) => ({ id, group: 'expense', name: 'Water', kind: 'fixed', v, every: 2, due: 0 }); // paid Jan, Mar … Nov
  const year = (y, v) => ({ id: 'p' + y, year: y, lines: [water('w' + y, v)] });
  const st = { settings: S, plans: [year(2026, [...new Array(11).fill(100000), 120000]), year(2027, new Array(12).fill(100000))],
    spending: { tracked: [], periods: { '2026-11': { paid: { Water: true } } } }, balance: {} };
  const bill = (key) => M.computeSpending(st, key).bills[0];
  // October, between payments: its share is set aside for November, with nothing to tick
  assert.deepStrictEqual([bill('2026-10').due, bill('2026-10').amount, bill('2026-10').next], [false, 100000, 10]);
  assert.strictEqual(M.computeSpending(st, '2026-10').unpaid, 100000);
  assert.strictEqual(M.computeSpending(st, '2026-10').aside, 100000);
  // November, paid: October's and November's shares as one bill, ticked off
  assert.deepStrictEqual([bill('2026-11').due, bill('2026-11').amount, bill('2026-11').months, bill('2026-11').paid], [true, 200000, [9, 10], true]);
  assert.strictEqual(M.computeSpending(st, '2026-11').unpaid, 0);
  // December is set aside for January, and January's bill takes December's share from the 2026 planner
  assert.strictEqual(bill('2026-12').next, 0);
  assert.deepStrictEqual([bill('2027-01').due, bill('2027-01').amount, bill('2027-01').months], [true, 220000, [11, 0]]);
});

test('net pay under the law in force in 2026: contributions, the solidarity fund, withholding (procedure 1)', () => {
  // 10,000,000: health and pension 4% each, the fund 1% (5.7 minimum wages); base 9,100,000 less its 25% exempt,
  // 6,825,000 = 130.31 UVT: (130.31 − 95) × 19% = 6.709 UVT = 351,375, to the thousand
  const r = M.netPay(10000000, { year: 2026 });
  assert.deepStrictEqual([r.health, r.pension, r.fsp, r.tax, r.transport, r.net], [400000, 400000, 100000, 351000, 0, 8749000]);
  // up to two minimum wages: no tax, and the transport allowance on top
  assert.strictEqual(M.netPay(3000000, { year: 2026 }).net, 3000000 - 240000 + 249095);
  // the fund steps up from 16 minimum wages: 30,000,000 is 17.1 of them, 1.4%
  assert.strictEqual(M.netPay(30000000, { year: 2026 }).fsp, 420000);
  // contributions stop at 25 minimum wages
  assert.strictEqual(M.netPay(60000000, { year: 2026 }).health, Math.round(25 * 1750905 * 0.04));
  // an integral salary contributes on 70% of it; the 25% exempt is capped at 790 UVT a year
  const i = M.netPay(30000000, { year: 2026, integral: true });
  assert.deepStrictEqual([i.ibc, i.health, i.fsp, i.tax, i.net], [21000000, 840000, 210000, 5530000, 22580000]);
  // dependents take 10% of the gross off the base (up to 32 UVT)
  assert.strictEqual(M.netPay(10000000, { year: 2026, dependents: true }).tax, 209000);
});

test('net pay under the Ley de Rescate from 2027: health by income, withholding from 65 UVT, the reform\'s fund', () => {
  const r = M.netPay(10000000, { year: 2027 }); // 5.2 minimum wages of 1,927,746: health 5.5%, the fund 1.5%
  assert.deepStrictEqual([r.health, r.pension, r.fsp, r.tax, r.net], [550000, 400000, 150000, 414000, 8486000]);
  // health stays at 4% up to 3 minimum wages, and is 4.5% just above
  assert.strictEqual(M.netPay(3 * 1927746, { year: 2027 }).rates.health, 0.04);
  assert.strictEqual(M.netPay(3 * 1927746 + 1, { year: 2027 }).rates.health, 0.045);
  // the new 9% bracket: 5,500,000 leaves a base of 68.17 UVT, taxed (68.17 − 65) × 9%; nothing under the 2026 table
  assert.strictEqual(M.netPay(5500000, { year: 2027 }).tax, 16000);
  assert.strictEqual(M.netPay(5500000, { year: 2026 }).tax, 0);
  // above 640 UVT it is 39%, carried on from the brackets below
  assert.strictEqual(Math.round(M.tax383(M.PAY_RULES[2027].table, 700) * 100) / 100, Math.round((164.35 + 60 * 0.39) * 100) / 100);
  assert.strictEqual(M.netPay(0, { year: 2027 }).net, 0);
});

test("net pay as a payslip has it: procedure 2's fixed rate, allowances and taxed benefits, the fund to the hundred", () => {
  // made-up: 12,345,678 a month, the employer's rate 5.5%, a telework allowance of 40,000, a life insurance of 30,000
  const r = M.netPay(12345678, { year: 2026, method: 2, rate: 0.055, allowance: 40000, benefits: 30000 });
  assert.deepStrictEqual([r.health, r.pension, r.fsp], [493827, 493827, 123500]); // 1% is 123,456.78: rounded up to the hundred
  // base: (12,345,678 + 30,000 − 1,111,154) less its 25% = 8,448,393; 5.5% of it is 464,662, to the thousand
  assert.strictEqual(Math.round(r.base), 8448393);
  assert.strictEqual(r.tax, 465000);
  assert.strictEqual(r.net, 12345678 - 1111154 - 465000 + 40000); // the benefit is not paid in cash; the allowance is
  // procedure 1 on the same pay works the tax out on the table instead
  assert.strictEqual(M.netPay(12345678, { year: 2026, allowance: 40000, benefits: 30000 }).method, 1);
});
