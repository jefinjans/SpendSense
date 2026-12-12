import { useState } from "react";
import { View } from "react-native";
import { useStore } from "../hooks/store";
import { expense, income } from "../constants/options";
import { exportLedger } from "../services/export";
import { T, Button, Panel, row, Field } from "./ui";
import { LockSetting } from "./Lock";
export function Tools() {
  const {
    custom,
    category,
    colors: c,
    rules,
    forget,
    money,
    rows,
    currency,
  } = useStore();
  const [name, set] = useState(""),
    [error, warn] = useState(""),
    [confirm, ask] = useState(0),
    [message, show] = useState("");
  return (
    <>
      <Panel>
        <T bold size={18}>
          Privacy & export
        </T>
        <LockSetting />
        <Button
          small
          icon="download-outline"
          text="Export CSV"
          action={async () => {
            if (!rows.length) return show("Add a transaction first.");
            try {
              show("");
              await exportLedger(rows, currency);
            } catch {
              show("Export failed. Check storage and sharing permissions.");
            }
          }}
        />
        <T size={13} color={c.sub}>
          {message ||
            "Includes every transaction and note. Keep the exported file private."}
        </T>
      </Panel>
      <Panel>
        <T bold size={18}>
          Expense categories
        </T>
        {!!custom.length && <T color={c.accent}>{custom.join(" · ")}</T>}
        <Field
          title="New category"
          placeholder="e.g. Hostel"
          value={name}
          maxLength={30}
          onChangeText={set}
        />
        {!!error && <T color={c.red}>{error}</T>}
        <Button
          small
          text="Add category"
          action={async () => {
            const value = name.trim();
            if (
              !value ||
              [
                ...expense,
                ...income,
                ...custom,
                "Any category",
                "All",
                "Income",
                "Expense",
              ].some((v) => v.toLowerCase() === value.toLowerCase())
            )
              return warn("Choose a unique category name.");
            if (await category(value)) {
              set("");
              warn("");
            }
          }}
        />
      </Panel>
      <Panel>
        <T bold size={18}>
          Monthly expenses
        </T>
        {!rules.length && (
          <T color={c.sub}>Turn on Repeat monthly when adding an expense.</T>
        )}
        {rules.map((r) => (
          <View key={r.id} style={row}>
            <View style={{ flex: 1 }}>
              <T bold>{r.description}</T>
              <T size={13} color={c.sub}>
                {money(r.amount)} · Next {r.due}
              </T>
            </View>
            <Button
              small
              text={confirm === r.id ? "Confirm stop" : "Stop"}
              action={() => {
                if (confirm === r.id) void forget("rules", r.id);
                else ask(r.id);
              }}
            />
          </View>
        ))}
        {!!rules.length && (
          <T color={c.sub} size={13}>
            Stopping a schedule keeps all recorded payments.
          </T>
        )}
      </Panel>
    </>
  );
}
