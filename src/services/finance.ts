import type { Entry } from "../types/model";
export function parseAmount(raw: string) {
  const match = /^(\d{1,10})(?:\.(\d{1,2}))?$/.exec(raw.trim());
  if (!match) return 0;
  return Number(match[1]) * 100 + Number((match[2] || "").padEnd(2, "0"));
}
export function iso(d = new Date()) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function validDate(date: string) {
  return (
    /^[1-9]\d{3}-\d\d-\d\d$/.test(date) &&
    iso(new Date(date + "T12:00:00")) === date
  );
}
export function label(date: string) {
  return new Date(date + "T12:00:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
export function totals(rows: Entry[], month: string) {
  let balance = 0,
    income = 0,
    spent = 0;
  for (const r of rows) {
    const incoming = r.kind === "Income";
    balance += incoming ? r.amount : -r.amount;
    if (r.date.startsWith(month)) {
      if (incoming) income += r.amount;
      else spent += r.amount;
    }
  }
  return { balance, income, spent };
}
export function filterRows(
  rows: Entry[],
  q: string,
  kind: string,
  category: string,
  date: string,
) {
  return rows.filter(
    (r) =>
      (!kind || r.kind === kind) &&
      (!category || r.category === category) &&
      r.date.startsWith(date) &&
      [r.description, r.notes, r.category].some((v) =>
        v.toLowerCase().includes(q.trim().toLowerCase()),
      ),
  );
}
export function budgetStatus(spent: number, limit: number) {
  return {
    remaining: limit - spent,
    over: limit > 0 && spent > limit,
    ratio: limit ? Math.min(spent / limit, 1) : 0,
  };
}
export function categories(rows: Entry[], month: string) {
  const sums = new Map<string, number>();
  let total = 0;
  for (const r of rows)
    if (r.kind === "Expense" && r.date.startsWith(month)) {
      sums.set(r.category, (sums.get(r.category) || 0) + r.amount);
      total += r.amount;
    }
  return Array.from(sums, ([name, amount]) => ({
    name,
    amount,
    percent: (100 * amount) / total,
  })).sort((a, b) => b.amount - a.amount);
}
export function moveMonth(month: string, offset: number) {
  const date = new Date(month + "-01T12:00:00");
  date.setMonth(date.getMonth() + offset);
  return iso(date).slice(0, 7);
}
export function trend(rows: Entry[], month: string) {
  return Array.from({ length: 6 }, (_, i) => {
    const key = moveMonth(month, i - 5);
    return { month: key, spent: totals(rows, key).spent };
  });
}

// Keep the original day so a January 31 bill returns to March 31 after February.
export function nextDue(date: string, day: number) {
  const month = moveMonth(date.slice(0, 7), 1);
  const last = new Date(month + "-01T12:00:00");
  last.setMonth(last.getMonth() + 1, 0);
  return month + "-" + String(Math.min(day, last.getDate())).padStart(2, "0");
}
export function comparison(current: number, previous: number) {
  if (!previous)
    return current ? "No spending last month" : "No spending in either month";
  if (current === previous) return "Same spending as last month";
  return (
    ((Math.abs(current - previous) * 100) / previous).toFixed(1) +
    "% " +
    (current > previous ? "more" : "less") +
    " than last month"
  );
}
export function csv(rows: Entry[], currency: string) {
  function quote(s: string) {
    const safe = /^[\s\u0000-\u001f]*[=+@-]/.test(s) ? "'" + s : s;
    return '"' + safe.replace(/"/g, '""') + '"';
  }
  return (
    "\uFEFFDate,Type,Category,Description,Amount,Currency,Notes\r\n" +
    rows
      .map((r) =>
        [
          r.date,
          r.kind,
          r.category,
          r.description,
          (r.amount / 100).toFixed(2),
          currency,
          r.notes,
        ]
          .map(quote)
          .join(","),
      )
      .join("\r\n")
  );
}
