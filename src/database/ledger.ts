import { iso, nextDue } from "../services/finance";
import { openDatabaseAsync, type SQLiteDatabase } from "expo-sqlite";
import type { Entry, Data, Currency, Rule, Goal } from "../types/model";
let connection: Promise<SQLiteDatabase> | undefined;
async function initialize() {
  const db = await openDatabaseAsync("spendsense.db");
  const version = await db.getFirstAsync<{ user_version: number }>(
    "PRAGMA user_version",
  );
  if (!version || version.user_version > 2)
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
  return {
    rows,
    rules,
    goals: await db.getAllAsync<Goal>("SELECT * FROM goals ORDER BY id"),
    custom: (
      await db.getAllAsync<{ name: string }>(
        "SELECT name FROM custom ORDER BY name",
      )
    ).map((r) => r.name),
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
      "DELETE FROM transactions; DELETE FROM budgets; DELETE FROM preferences; DELETE FROM rules; DELETE FROM goals; DELETE FROM custom; DELETE FROM privacy;",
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
export async function category(name: string) {
  await (await open()).runAsync("INSERT INTO custom VALUES(?)", name);
}
export async function privacy(enable: boolean) {
  await (
    await open()
  ).execAsync(
    enable ? "INSERT OR IGNORE INTO privacy VALUES(1)" : "DELETE FROM privacy",
  );
}
