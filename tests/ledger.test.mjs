// Run the production SQL against Node SQLite with a small Expo-compatible adapter.
import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import ts from "typescript";
import * as finance from "../src/services/finance.ts";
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
  const output = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const api = {};
  const imports = {
    "expo-sqlite": { openDatabaseAsync: async () => adapter },
    "../services/finance": { ...finance, iso: () => today },
  };
  new Function("require", "exports", output)((name) => imports[name], api);
  return api;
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
  assert.equal(db.prepare("PRAGMA user_version").get().user_version, 2);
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
