// Run the production SQL against Node SQLite with a small Expo-compatible adapter.
import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import ts from "typescript";
import * as options from "../src/constants/options.ts";
import * as finance from "../src/services/finance.ts";
const transferSource = readFileSync(
  new URL("../src/services/transfer.ts", import.meta.url),
  "utf8",
);
const transferServices = loadModule(transferSource, {
  "../services/finance": finance,
  "./finance": finance,
  "../constants/options": options,
});
function loadModule(source, imports) {
  const output = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const api = {};
  new Function("require", "exports", output)((name) => imports[name], api);
  return api;
}
const source = readFileSync(
  new URL("../src/database/ledger.ts", import.meta.url),
  "utf8",
);
function repository(db, today) {
  const adapter = {
    execAsync: async (sql) => db.exec(sql),
    getAllAsync: async (sql) => db.prepare(sql).all(),
    getFirstAsync: async (sql) => db.prepare(sql).get(),
    runAsync: async (sql, ...args) => db.prepare(sql).run(...args),
    withTransactionAsync: async (fn) => {
      db.exec("BEGIN");
      try {
        await fn();
        db.exec("COMMIT");
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
  };
  return loadModule(source, {
    "expo-sqlite": { openDatabaseAsync: async () => adapter },
    "../constants/options": options,
    "../services/finance": { ...finance, iso: () => today },
    "../services/transfer": transferServices,
  });
}
test("v1 upgrade retains recorded payments, preferences and limit", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(
    source.match(/CREATE TABLE transactions[^]*?PRAGMA user_version=1;/)[0],
  );
  db.exec(
    "INSERT INTO transactions VALUES(1,'Income',12345,'Salary','Work','2025-02-01',''); INSERT INTO preferences VALUES(1,'GBP',1); INSERT INTO budgets VALUES('2025-02',5500)",
  );
  const ledger = repository(db, "2025-02-02");
  const data = await ledger.read();
  assert.equal(data.rows[0].amount, 12345);
  assert.equal(data.dark, true);
  assert.equal(data.currency, "GBP");
  assert.equal(data.limits["2025-02"], 5500);
  assert.equal(db.prepare("PRAGMA user_version").get().user_version, 3);
  db.close();
});
test("missed month catch-up is idempotent and stopping preserves entries", async () => {
  const db = new DatabaseSync(":memory:");
  const ledger = repository(db, "2024-04-30");
  await ledger.write(
    {
      id: 0,
      kind: "Expense",
      category: "Bills",
      description: "Rent",
      date: "2024-01-31",
      amount: 5000,
      notes: "",
    },
    true,
  );
  const first = await ledger.read();
  assert.deepEqual(
    first.rows.map((r) => r.date),
    ["2024-04-30", "2024-03-31", "2024-02-29", "2024-01-31"],
  );
  assert.equal(first.rules[0].due, "2024-05-31");
  assert.equal((await ledger.read()).rows.length, 4);
  await ledger.forget("rules", first.rules[0].id);
  assert.equal((await repository(db, "2025-12-31").read()).rows.length, 4);
  db.close();
});
test("an interrupted catch-up rolls back payments and next due date", async () => {
  const db = new DatabaseSync(":memory:");
  const ledger = repository(db, "2026-04-10");
  await ledger.write(
    {
      id: 0,
      kind: "Expense",
      category: "Food",
      description: "Lunch",
      date: "2026-01-01",
      amount: 750,
      notes: "",
    },
    true,
  );
  db.exec(
    "CREATE TRIGGER fail BEFORE INSERT ON transactions WHEN NEW.date='2026-03-01' BEGIN SELECT RAISE(ABORT,'test'); END",
  );
  await assert.rejects(ledger.read());
  assert.equal(db.prepare("SELECT count(*) AS n FROM transactions").get().n, 1);
  assert.equal(db.prepare("SELECT due FROM rules").get().due, "2026-02-01");
  db.exec("DROP TRIGGER fail");
  assert.equal((await ledger.read()).rows.length, 4);
  db.close();
});

test("v2 migration preserves expense categories and supports independent category orders", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(
    source.match(/CREATE TABLE transactions[^]*?PRAGMA user_version=1;/)[0],
  );
  db.exec(source.match(/CREATE TABLE goals[^]*?PRAGMA user_version=2;/)[0]);
  db.exec(
    "INSERT INTO custom VALUES('Hostel'); INSERT INTO transactions VALUES(1,'Expense',1200,'Hostel','Laundry','2025-02-01','')",
  );
  const ledger = repository(db, "2025-02-02");
  const before = await ledger.read();
  assert.deepEqual(before.categories.Expense, [...options.expense, "Hostel"]);
  assert.deepEqual(before.categories.Income, options.income);
  const expenseOrder = ["Hostel", ...options.expense];
  const incomeOrder = ["Tutoring", ...options.income];
  await ledger.saveCategories("Expense", expenseOrder);
  await ledger.saveCategories("Income", incomeOrder);
  const reopened = await repository(db, "2025-02-02").read();
  assert.deepEqual(reopened.categories, {
    Expense: expenseOrder,
    Income: incomeOrder,
  });
  assert.equal(reopened.rows[0].category, "Hostel");
  await ledger.reset();
  assert.deepEqual((await ledger.read()).categories, {
    Expense: options.expense,
    Income: options.income,
  });
  db.close();
});
const transferEntry = {
  id: 1,
  kind: "Expense",
  category: "Hostel, laundry",
  description: '=Wash "two" shirts',
  amount: 12550,
  date: "2026-11-16",
  notes: "Drop off\r\nPick up",
};

test("the original export round-trips quoted and multiline fields", () => {
  const { id: _, ...entry } = transferEntry;
  assert.deepEqual(
    transferServices.parseLedgerTransfer(finance.csv([transferEntry], "INR")),
    {
      currency: "INR",
      entries: [entry],
    },
  );
});

test("invalid or mismatched exports are rejected", () => {
  const csv = finance.csv([transferEntry], "INR");
  for (const input of [
    "Name,Company\r\nTest,One",
    csv.slice(0, -1),
    csv.replace("2026-11-16", "2026-11-31"),
    csv.replace("125.50", "-125.50"),
    csv.replace('"INR"', '"ZZZ"'),
    csv + "\r\n" + csv.slice(csv.indexOf("\r\n") + 2).replace('"INR"', '"GBP"'),
  ]) {
    assert.throws(() => transferServices.parseLedgerTransfer(input));
  }
});

test("import preserves repeated identical payments, dates, currency and categories without duplicating on retry", async () => {
  const db = new DatabaseSync(":memory:");
  const ledger = repository(db, "2026-12-15");
  const income = {
    ...transferEntry,
    kind: "Income",
    category: "Tutoring",
    amount: 250000,
  };
  const transfer = transferServices.parseLedgerTransfer(
    finance.csv([transferEntry, transferEntry, income], "GBP"),
  );
  assert.deepEqual(await ledger.importTransactions(transfer), {
    imported: 3,
    skipped: 0,
  });
  const reopened = repository(db, "2026-12-15");
  assert.deepEqual(await reopened.importTransactions(transfer), {
    imported: 0,
    skipped: 3,
  });
  const data = await reopened.read();
  assert.equal(data.currency, "GBP");
  assert.equal(data.rows.length, 3);
  assert.equal(data.rows[2].date, "2026-11-16");
  assert.equal(data.rows[2].notes, transferEntry.notes);
  assert.ok(data.categories.Expense.includes(transferEntry.category));
  assert.ok(data.categories.Income.includes("Tutoring"));
  assert.equal(data.rules.length, 0);
  db.close();
});

test("an incomplete transfer rolls back and an existing different currency is protected", async () => {
  const db = new DatabaseSync(":memory:");
  const ledger = repository(db, "2026-12-15");
  await ledger.read();
  db.exec(
    "CREATE TRIGGER fail BEFORE INSERT ON transactions WHEN NEW.amount=78 BEGIN SELECT RAISE(ABORT,'test'); END",
  );
  const transfer = transferServices.parseLedgerTransfer(
    finance.csv([transferEntry, { ...transferEntry, amount: 78 }], "GBP"),
  );
  await assert.rejects(ledger.importTransactions(transfer));
  assert.equal((await ledger.read()).rows.length, 0);
  assert.equal((await ledger.read()).currency, "INR");
  await ledger.setLimit("2026-12", 10000);
  await assert.rejects(
    ledger.importTransactions(transfer),
    /different currency/,
  );
  assert.equal((await ledger.read()).rows.length, 0);
  db.close();
});
