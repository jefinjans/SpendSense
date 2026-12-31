import { missingTransactions, type LedgerTransfer } from "../services/transfer";
import { expense, income } from "../constants/options";
import { iso, nextDue } from "../services/finance";
import { openDatabaseAsync, type SQLiteDatabase } from "expo-sqlite";
import type { Entry, Data, Currency, Rule, Goal, Kind } from "../types/model";
let connection: Promise<SQLiteDatabase> | undefined;
async function initialize() {
  const db = await openDatabaseAsync("spendsense.db");
  const version = await db.getFirstAsync<{ user_version: number }>(
    "PRAGMA user_version",
  );
  if (!version || version.user_version > 3)
    throw new Error("Unsupported schema");
  if (version.user_version === 0) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(`
 CREATE TABLE transactions(
 id INTEGER PRIMARY KEY,kind TEXT NOT NULL CHECK(kind IN ('Expense','Income')),
 amount INTEGER NOT NULL CHECK(typeof(amount)='integer' AND amount>0),
 category TEXT NOT NULL, description TEXT NOT NULL,date TEXT NOT NULL,notes TEXT NOT NULL DEFAULT '');
 CREATE INDEX by_date ON transactions(date DESC,id DESC);
 CREATE TABLE budgets(month TEXT PRIMARY KEY,amount INTEGER NOT NULL CHECK(typeof(amount)='integer' AND amount>0));
 CREATE TABLE preferences(id INTEGER PRIMARY KEY CHECK(id=1),currency TEXT NOT NULL,dark INTEGER NOT NULL);
 PRAGMA user_version=1;`);
    });
  }
  if (version.user_version < 2)
    await db.withTransactionAsync(() =>
      db.execAsync(`
 CREATE TABLE goals(id INTEGER PRIMARY KEY,name TEXT NOT NULL,target INTEGER NOT NULL CHECK(target>0),saved INTEGER NOT NULL CHECK(saved>=0));
 CREATE TABLE custom(name TEXT PRIMARY KEY COLLATE NOCASE);
 CREATE TABLE rules(id INTEGER PRIMARY KEY,amount INTEGER NOT NULL,category TEXT NOT NULL,description TEXT NOT NULL,notes TEXT NOT NULL,day INTEGER NOT NULL,due TEXT NOT NULL);
 CREATE TABLE privacy(id INTEGER PRIMARY KEY CHECK(id=1));
 PRAGMA user_version=2;`),
    );
  if (version.user_version < 3) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(`
        CREATE TABLE category_lists (
          kind TEXT PRIMARY KEY CHECK(kind IN ('Income', 'Expense')),
          names TEXT NOT NULL
        );
      `);
      const legacy = await db.getAllAsync<{ name: string }>(
        "SELECT name FROM custom ORDER BY name",
      );
      if (legacy.length) {
        await db.runAsync(
          "INSERT INTO category_lists(kind, names) VALUES('Expense', ?)",
          JSON.stringify([...expense, ...legacy.map(({ name }) => name)]),
        );
      }
      await db.execAsync("DROP TABLE custom; PRAGMA user_version=3;");
    });
  }
  return db;
}
function open() {
  return (connection ??= initialize().catch((error) => {
    connection = undefined;
    throw error;
  }));
}
export async function read(): Promise<Data> {
  const db = await open();
  const today = iso();
  const rules = await db.getAllAsync<Rule>("SELECT * FROM rules ORDER BY due");
  if (rules.some((r) => r.due <= today))
    await db.withTransactionAsync(async () => {
      for (const r of rules) {
        if (r.due > today) continue;
        const initial = r.due;
        while (r.due <= today) {
          await db.runAsync(
            "INSERT INTO transactions(kind,amount,category,description,date,notes) VALUES('Expense',?,?,?,?,?)",
            r.amount,
            r.category,
            r.description,
            r.due,
            r.notes,
          );
          r.due = nextDue(r.due, r.day);
        }
        const result = await db.runAsync(
          "UPDATE rules SET due=? WHERE id=? AND due=?",
          r.due,
          r.id,
          initial,
        );
        if (!result.changes) throw new Error("Schedule changed");
      }
    });
  const rows = await db.getAllAsync<Entry>(
    "SELECT * FROM transactions ORDER BY date DESC,id DESC",
  );
  const budgets = await db.getAllAsync<{ month: string; amount: number }>(
    "SELECT * FROM budgets",
  );
  const pref = await db.getFirstAsync<{ currency: Currency; dark: number }>(
    "SELECT * FROM preferences WHERE id=1",
  );
  const categories = { Income: income, Expense: expense };
  const lists = await db.getAllAsync<{ kind: Kind; names: string }>(
    "SELECT kind, names FROM category_lists",
  );
  for (const { kind, names } of lists) categories[kind] = JSON.parse(names);
  return {
    rows,
    categories,
    rules,
    goals: await db.getAllAsync<Goal>("SELECT * FROM goals ORDER BY id"),
    locked: !!(await db.getFirstAsync("SELECT id FROM privacy")),
    limits: Object.fromEntries(budgets.map((b) => [b.month, b.amount])),
    currency: pref?.currency ?? "INR",
    dark: !!pref?.dark,
  };
}
export async function write(r: Entry, repeat = false) {
  const db = await open();
  const values = [r.kind, r.amount, r.category, r.description, r.date, r.notes];
  if (r.id)
    await db.runAsync(
      "UPDATE transactions SET kind=?,amount=?,category=?,description=?,date=?,notes=? WHERE id=?",
      ...values,
      r.id,
    );
  else
    await db.withTransactionAsync(async () => {
      await db.runAsync(
        "INSERT INTO transactions(kind,amount,category,description,date,notes) VALUES(?,?,?,?,?,?)",
        ...values,
      );
      if (repeat && r.kind === "Expense") {
        const day = Number(r.date.slice(-2));
        await db.runAsync(
          "INSERT INTO rules(amount,category,description,notes,day,due) VALUES(?,?,?,?,?,?)",
          r.amount,
          r.category,
          r.description,
          r.notes,
          day,
          nextDue(r.date, day),
        );
      }
    });
}
export async function erase(id: number) {
  await (await open()).runAsync("DELETE FROM transactions WHERE id=?", id);
}
export async function setLimit(month: string, amount: number) {
  const db = await open();
  if (amount)
    await db.runAsync(
      "INSERT OR REPLACE INTO budgets VALUES(?,?)",
      month,
      amount,
    );
  else await db.runAsync("DELETE FROM budgets WHERE month=?", month);
}
export async function preferences(currency: Currency, dark: boolean) {
  await (
    await open()
  ).runAsync(
    "INSERT OR REPLACE INTO preferences VALUES(1,?,?)",
    currency,
    Number(dark),
  );
}
export async function reset() {
  const db = await open();
  await db.withTransactionAsync(() =>
    db.execAsync(
      "DELETE FROM transactions; DELETE FROM budgets; DELETE FROM preferences; DELETE FROM rules; DELETE FROM goals; DELETE FROM category_lists; DELETE FROM privacy;",
    ),
  );
}
export async function goal(g: Goal) {
  const db = await open();
  if (g.id)
    await db.runAsync(
      "UPDATE goals SET name=?,target=?,saved=? WHERE id=?",
      g.name,
      g.target,
      g.saved,
      g.id,
    );
  else
    await db.runAsync(
      "INSERT INTO goals(name,target,saved) VALUES(?,?,?)",
      g.name,
      g.target,
      g.saved,
    );
}
export async function forget(table: "goals" | "rules", id: number) {
  await (await open()).runAsync("DELETE FROM " + table + " WHERE id=?", id);
}
export async function saveCategories(kind: Kind, names: string[]) {
  await (
    await open()
  ).runAsync(
    "INSERT OR REPLACE INTO category_lists(kind, names) VALUES(?, ?)",
    kind,
    JSON.stringify(names),
  );
}
export async function privacy(enable: boolean) {
  await (
    await open()
  ).execAsync(
    enable ? "INSERT OR IGNORE INTO privacy VALUES(1)" : "DELETE FROM privacy",
  );
}

export async function importTransactions(transfer: LedgerTransfer) {
  const db = await open();
  let imported = 0;
  await db.withTransactionAsync(async () => {
    const existing = await db.getAllAsync<Entry>("SELECT * FROM transactions");
    const pref = await db.getFirstAsync<{ currency: Currency; dark: number }>(
      "SELECT currency, dark FROM preferences WHERE id=1",
    );
    const savedLimits = await db.getFirstAsync("SELECT 1 FROM budgets LIMIT 1");
    const savedGoals = await db.getFirstAsync("SELECT 1 FROM goals LIMIT 1");
    const savedRules = await db.getFirstAsync("SELECT 1 FROM rules LIMIT 1");
    const hasFinancialData =
      existing.length || savedLimits || savedGoals || savedRules;
    if (hasFinancialData && transfer.currency !== (pref?.currency ?? "INR")) {
      throw new Error(
        "This CSV uses a different currency from your existing ledger.",
      );
    }

    const pending = missingTransactions(existing, transfer);
    const names = { Expense: [...expense], Income: [...income] };
    for (const list of await db.getAllAsync<{ kind: Kind; names: string }>(
      "SELECT kind, names FROM category_lists",
    )) {
      names[list.kind] = JSON.parse(list.names);
    }
    const updated = new Set<Kind>();
    for (const entry of pending) {
      await db.runAsync(
        "INSERT INTO transactions(kind,amount,category,description,date,notes) VALUES(?,?,?,?,?,?)",
        entry.kind,
        entry.amount,
        entry.category,
        entry.description,
        entry.date,
        entry.notes,
      );
      if (!names[entry.kind].includes(entry.category)) {
        names[entry.kind].push(entry.category);
        updated.add(entry.kind);
      }
    }
    for (const kind of updated) {
      await db.runAsync(
        "INSERT OR REPLACE INTO category_lists(kind,names) VALUES(?,?)",
        kind,
        JSON.stringify(names[kind]),
      );
    }
    if (!hasFinancialData) {
      await db.runAsync(
        "INSERT OR REPLACE INTO preferences(id,currency,dark) VALUES(1,?,?)",
        transfer.currency,
        pref?.dark ?? 0,
      );
    }
    imported = pending.length;
  });
  return { imported, skipped: transfer.entries.length - imported };
}
