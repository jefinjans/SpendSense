import ImportLedger from "./ImportLedger";
import { useState } from "react";
import { View } from "react-native";
import { useStore } from "../hooks/store";
import { exportLedger } from "../services/export";
import { T, Button, Panel, row } from "./ui";
import { LockSetting } from "./Lock";
export function Tools() {
  const { colors: c, rules, forget, money, rows, currency } = useStore();
  const [confirm, ask] = useState(0),
    [message, show] = useState("");
  return (
    <>
      <Panel>
        <T bold size={18}>
          Privacy & transfer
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
        <ImportLedger />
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
