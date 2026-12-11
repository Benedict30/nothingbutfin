// Checks the market page's figures: monthly averages, each daily line ending at its latest day's value.
// Run: node test/macro.test.js
const assert = require('assert');
const { assemble } = require('../lib/macro');

const days = (month, values) => values.map((v, i) => [`${month}-${String(i + 2).padStart(2, '0')}`, v]);
const at = (r, key, month) => r[key][r.months.indexOf(month)];
const feeds = {
  gs10: [['2026-09-01', 4.99], ['2026-10-01', 5.13]], // FRED's monthly 10-year yield: nothing for November yet
  dgs10: [...days('2026-09', [5, 5]), ...days('2026-10', [5, 5.2]), ...days('2026-11', [4.9, 4.98])],
  oilM: [['2026-09-01', 97.31]], // FRED's monthly oil price: October not published yet
  oilD: [...days('2026-09', [97, 98]), ...days('2026-10', [100, 104]), ...days('2026-11', [100.06, 89.62])],
  spD: [...days('2026-09', [7600, 7700]), ...days('2026-10', [7700, 7750]), ...days('2026-11', [7568.92, 7592.4])],
  fedD: [['2026-09-30', 4], ['2026-10-31', 4], ['2026-11-12', 4], ['2026-11-13', 4.25]],
  pce: [['2025-09-01', 100], ['2026-09-01', 103.12]],
};

// mid-November: the month under way is on the chart, and each daily line ends at its latest day's value
const r = assemble(feeds, new Date('2026-11-13T12:00:00Z'));
assert.strictEqual(r.months.at(-1), '2026-11');
assert.strictEqual(at(r, 'yield10', '2026-10'), 5.13); // FRED's monthly figure, not our average of the days (5.1)
assert.strictEqual(at(r, 'yield10', '2026-11'), 4.98);
assert.strictEqual(at(r, 'oil', '2026-09'), 97.31);
assert.strictEqual(at(r, 'oil', '2026-10'), 102); // no monthly figure yet: the average of October's days
assert.strictEqual(at(r, 'oil', '2026-11'), 89.62);
assert.strictEqual(at(r, 'sp500', '2026-10'), 7725);
assert.strictEqual(at(r, 'sp500', '2026-11'), 7592.4); // the latest close, not the month-to-date average (7580.66)
assert.strictEqual(at(r, 'fed', '2026-11'), 4.25); // a month's Fed rate is its last day's
assert.strictEqual(at(r, 'inflation', '2026-09'), 3.12);
assert.strictEqual(at(r, 'inflation', '2026-11'), null); // not reported yet
// consumer spending against prices: each a year-on-year %, null until a year before is there
const spend = assemble({ ...feeds, spendN: [['2025-09-01', 20000], ['2026-09-01', 21000]], spendR: [['2025-09-01', 17000], ['2026-09-01', 17170]], pceAll: [['2025-09-01', 125], ['2026-09-01', 128.75]] }, new Date('2026-11-13T12:00:00Z'));
assert.strictEqual(at(spend, 'spending', '2026-09'), 5);
assert.strictEqual(at(spend, 'volume', '2026-09'), 1);
assert.strictEqual(at(spend, 'prices', '2026-09'), 3);
assert.strictEqual(at(spend, 'prices', '2026-10'), null);
assert.deepStrictEqual(spend.latest.volume, { value: 1, date: '2026-09-01' });
assert.strictEqual(r.latest.spending, null); // without the feeds there's no line
for (const key of ['sp500', 'yield10', 'oil']) { // the end of each daily line is the figure in `latest`
  assert.strictEqual(r.latest[key].date.slice(0, 7), '2026-11');
  assert.strictEqual(at(r, key, '2026-11'), r.latest[key].value);
}

// a daily series that has fallen behind the monthly one doesn't overwrite a finished month
const stale = assemble({ ...feeds, oilM: [['2026-09-01', 97.31], ['2026-10-01', 102.07]], oilD: days('2026-09', [97, 98]) }, new Date('2026-11-13T12:00:00Z'));
assert.strictEqual(at(stale, 'oil', '2026-09'), 97.31);
assert.strictEqual(at(stale, 'oil', '2026-10'), 102.07);
assert.strictEqual(at(stale, 'oil', '2026-11'), null);

// FRED has only the S&P 500's last 12 months: Shiller's monthly prices fill the months before, FRED's win where both have one
const history = assemble({ ...feeds, spPrices: [['2016-11', 2160], ['2026-08', 7500], ['2026-10', 9999]] }, new Date('2026-11-13T12:00:00Z'));
assert.strictEqual(history.months[0], '2016-11');
assert.strictEqual(at(history, 'sp500', '2016-11'), 2160);
assert.strictEqual(at(history, 'sp500', '2026-08'), 7500);
assert.strictEqual(at(history, 'sp500', '2026-10'), 7725); // FRED's, not Shiller's
assert.strictEqual(at(history, 'sp500', '2026-11'), 7592.4);

console.log('macro: all assertions passed');
