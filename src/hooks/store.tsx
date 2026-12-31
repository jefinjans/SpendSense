import type { LedgerTransfer } from "../services/transfer";
import * as ledger from "../database/ledger";
import { View, Text, Pressable, Alert, Platform } from "react-native";
import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
} from "react";
import {
  defaults,
  type Goal,
  type Kind,
  type Entry,
  type Currency,
  type Data,
} from "../types/model";
import { currencies } from "../constants/options";
import { iso, totals } from "../services/finance";
function useModel() {
  const [data, set] = useState<Data>(defaults);
  const [editing, edit] = useState<Entry | null | undefined>();
  const [month, setMonth] = useState(() => iso().slice(0, 7));
  useEffect(() => {
    const id = setInterval(() => setMonth(iso().slice(0, 7)), 15000);
    return () => clearInterval(id);
  }, []);
  const dark = data.dark;
  const colors = dark
    ? {
        bg: "#101c20",
        card: "#192b30",
        text: "#f4faf9",
        sub: "#adc2c1",
        line: "#30474b",
        accent: "#69e0cd",
        red: "#ff9988",
        soft: "#214542",
      }
    : {
        bg: "#f4f7f7",
        card: "#fff",
        text: "#132e33",
        sub: "#55696e",
        line: "#e1e9ea",
        accent: "#007669",
        red: "#b63d31",
        soft: "#def5ee",
      };
  const money = (amount: number) =>
    (amount < 0 ? "−" : "") +
    currencies[data.currency] +
    (Math.abs(amount) / 100).toLocaleString(
      data.currency === "INR" ? "en-IN" : "en-US",
      { minimumFractionDigits: 2, maximumFractionDigits: 2 },
    );
  const [ready, markReady] = useState(false);
  const [failed, fail] = useState(false);
  const lock = useRef(false);
  async function load() {
    try {
      const snapshot = await ledger.read();
      set(snapshot);
      fail(false);
      markReady(true);
    } catch {
      fail(true);
    }
  }
  useEffect(() => {
    let active = true;
    ledger.read().then(
      (snapshot) => {
        if (active) {
          set(snapshot);
          markReady(true);
        }
      },
      () => {
        if (active) fail(true);
      },
    );
    return () => {
      active = false;
    };
  }, []);
  // Only one change at a time. A committed insert must never be retried on a read failure.
  async function commit(change: () => Promise<void>, closeEditor = true) {
    if (lock.current) return false;
    lock.current = true;
    try {
      await change();
      if (closeEditor) edit(undefined);
      await load();
      return true;
    } catch {
      const msg = "Could not save changes. Check free space and try again.";
      if (Platform.OS === "web") window.alert(msg);
      else Alert.alert("Storage error", msg);
      return false;
    } finally {
      lock.current = false;
    }
  }
  const save = (r: Entry, repeat = false) =>
    commit(() => ledger.write(r, repeat));
  const goal = (g: Goal) => commit(() => ledger.goal(g));
  const saveCategories = (kind: Kind, names: string[]) =>
    commit(() => ledger.saveCategories(kind, names), false);
  const forget = (table: "goals" | "rules", id: number) =>
    commit(() => ledger.forget(table, id));
  const privacy = (enable: boolean) => commit(() => ledger.privacy(enable));
  useEffect(() => {
    if (!data.rules.length) return;
    const timer = setInterval(() => {
      if (!lock.current && data.rules.some((r) => r.due <= iso())) {
        lock.current = true;
        void load().finally(() => {
          lock.current = false;
        });
      }
    }, 15000);
    return () => clearInterval(timer);
  }, [data.rules]);
  const remove = (id: number) => commit(() => ledger.erase(id));
  const budget = (n: number) => commit(() => ledger.setLimit(month, n));
  const preferences = (code: Currency, darkMode: boolean) =>
    commit(() => ledger.preferences(code, darkMode));
  async function importTransactions(transfer: LedgerTransfer) {
    if (lock.current)
      throw new Error("SpendSense is saving. Try again in a moment.");
    lock.current = true;
    try {
      const result = await ledger.importTransactions(transfer);
      await load();
      return result;
    } finally {
      lock.current = false;
    }
  }
  const reset = () => commit(ledger.reset);
  return {
    ...data,
    ready,
    failed,
    load,
    budget,
    preferences,
    reset,
    importTransactions,
    colors,
    money,
    month,
    summary: totals(data.rows, month),
    editing,
    edit,
    save,
    goal,
    saveCategories,
    forget,
    privacy,
    remove,
  };
}
const Context = createContext<ReturnType<typeof useModel> | null>(null);
export function Store({ children }: { children: React.ReactNode }) {
  const model = useModel();
  if (model.failed || !model.ready)
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          padding: 24,
          gap: 22,
          backgroundColor: "white",
        }}
      >
        <Text>
          {model.failed
            ? "Unable to read your local data. Check storage and try again."
            : "Opening SpendSense…"}
        </Text>
        {model.failed && (
          <Pressable accessibilityRole="button" onPress={model.load}>
            <Text style={{ color: "#006658", padding: 16 }}>Retry</Text>
          </Pressable>
        )}
      </View>
    );
  return <Context.Provider value={model}>{children}</Context.Provider>;
}
export function useStore() {
  return useContext(Context)!;
}
