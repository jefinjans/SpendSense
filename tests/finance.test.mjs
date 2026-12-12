import test from "node:test";
import assert from "node:assert/strict";
import {
  parseAmount,
  iso,
  validDate,
  totals,
  trend,
  categories,
  budgetStatus,
  filterRows,
  nextDue,
  comparison,
  csv,
} from "../src/services/finance.ts";
const rows = [
  {
    id: 1,
    kind: "Income",
    category: "Salary",
    amount: 100000,
    date: "2026-01-01",
    description: "Work",
    notes: "",
  },
  {
    id: 2,
    kind: "Expense",
    category: "Food",
    amount: 15000,
    date: "2026-01-31",
    description: "Dinner",
    notes: "canteen",
  },
  {
    id: 3,
    kind: "Expense",
    category: "Bills",
    amount: 5000,
    date: "2026-01-02",
    description: "Power",
    notes: "",
  },
  {
    id: 4,
    kind: "Expense",
    category: "Food",
    amount: 101,
    date: "2025-12-31",
    description: "Tea",
    notes: "",
  },
];
const month = "2026-01";
test("decimal strings become exact integer units", () => {
  assert.equal(parseAmount("12.5"), 1250);
  assert.equal(parseAmount("0.01"), 1);
  assert.equal(parseAmount("0.29"), 29);
  for (const s of ["0", "-2", "", "1.234", "abc", "1e3", "12345678901", "0.00"])
    assert.equal(parseAmount(s), 0);
});
test("local date and leap years", () => {
  assert.equal(iso(new Date(2026, 0, 1, 0, 1)), "2026-01-01");
  assert.ok(validDate("2024-02-29"));
  assert.ok(!validDate("2025-02-29"));
  assert.ok(!validDate("2026-04-31"));
});
test("empty month", () => {
  assert.deepEqual(totals([], month), { income: 0, spent: 0, balance: 0 });
  assert.deepEqual(categories([], month), []);
});
test("all-time balance differs from month net", () => {
  assert.deepEqual(totals(rows, month), {
    income: 100000,
    spent: 20000,
    balance: 79899,
  });
});
test("editing and removing change summaries", () => {
  const edited = rows.map((r) => (r.id === 2 ? { ...r, amount: 1000 } : r));
  assert.equal(totals(edited, month).spent, 6000);
  assert.equal(
    totals(
      edited.filter((r) => r.id !== 2),
      month,
    ).spent,
    5000,
  );
});
test("warning only above an active limit", () => {
  assert.equal(budgetStatus(50, 0).over, false);
  assert.equal(budgetStatus(50, 50).over, false);
  assert.deepEqual(budgetStatus(51, 50), {
    over: true,
    remaining: -1,
    ratio: 1,
  });
});
test("category shares exclude income and other months", () => {
  assert.deepEqual(
    categories(rows, month).map((r) => r.percent),
    [75, 25],
  );
});
test("trend crosses year boundary", () => {
  assert.deepEqual(
    trend(rows, month).map((v) => v.spent),
    [0, 0, 0, 0, 101, 20000],
  );
});
test("notes, category, type and date filters combine", () => {
  assert.deepEqual(filterRows(rows, "CAN", "Expense", "Food", "2026-01-31"), [
    rows[1],
  ]);
  assert.deepEqual(filterRows(rows, "", "Income", "", "2025-12"), []);
});
test("a bill retains its day through short months and year boundaries", () => {
  assert.equal(nextDue("2024-01-31", 31), "2024-02-29");
  assert.equal(nextDue("2024-02-29", 31), "2024-03-31");
  assert.equal(nextDue("2025-12-31", 31), "2026-01-31");
  assert.equal(nextDue("2026-01-31", 31), "2026-02-28");
});
test("month comparison handles missing baseline", () => {
  assert.equal(comparison(300, 200), "50.0% more than last month");
  assert.equal(comparison(0, 200), "100.0% less than last month");
  assert.equal(comparison(300, 0), "No spending last month");
});
test("CSV escapes formulas, embedded quotes and newlines", () => {
  const data = csv(
    [{ ...rows[0], description: "=1+1", notes: 'Say "hi",\nthere' }],
    "INR",
  );
  assert.ok(data.includes("'=1+1"));
  assert.ok(data.includes('"Say ""hi"",\nthere"'));
  assert.ok(data.includes('"1000.00","INR"'));
});
