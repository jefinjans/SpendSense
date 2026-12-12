import { useState } from "react";
import { View } from "react-native";
import { useStore } from "../hooks/store";
import { parseAmount, budgetStatus } from "../services/finance";
import { Sheet, T, Button, Panel, Field, row } from "./ui";
export function Meter({ ratio, color }: { ratio: number; color: string }) {
  const { colors: c } = useStore();
  return (
    <View style={{ backgroundColor: c.line, height: 9, borderRadius: 9 }}>
      <View
        style={{
          height: 9,
          borderRadius: 9,
          width: `${100 * ratio}%`,
          backgroundColor: color,
        }}
      />
    </View>
  );
}
export function Budget() {
  const {
    colors: c,
    money,
    summary: { spent },
    limits,
    month,
    budget,
    currency,
  } = useStore();
  const [open, toggle] = useState(false),
    [value, set] = useState(""),
    [error, warn] = useState(false);
  const limit = limits[month] || 0;
  const { remaining, ratio, over } = budgetStatus(spent, limit);
  async function submit(n: number) {
    if (await budget(n)) toggle(false);
  }
  return (
    <Panel>
      <View style={row}>
        <T bold size={18}>
          Monthly budget
        </T>
        <Button
          small
          text={limit ? "Edit" : "Set budget"}
          action={() => {
            warn(false);
            set(limit ? (limit / 100).toFixed(2) : "");
            toggle(true);
          }}
        />
      </View>
      {limit ? (
        <>
          <T bold size={21} color={over ? c.red : c.accent}>
            {money(Math.abs(remaining))}
            {over ? " over budget" : " left"}
          </T>
          <Meter ratio={ratio} color={over ? c.red : c.accent} />
          <T size={14} color={c.sub}>
            {money(spent)} spent of {money(limit)}
          </T>
        </>
      ) : (
        <T color={c.sub}>
          {money(spent)} spent this month. Set a limit to track what’s left.
        </T>
      )}
      {open && (
        <Sheet title="Monthly budget" close={() => toggle(false)}>
          <T color={c.sub}>Spending limit for {month}</T>
          <Field
            title={"Limit (" + currency + ")"}
            keyboardType="decimal-pad"
            value={value}
            onChangeText={set}
            placeholder="0.00"
          />
          {error && (
            <T color={c.red}>
              Enter a positive limit with up to two decimal places.
            </T>
          )}
          <Button
            text="Save budget"
            action={() =>
              parseAmount(value) ? submit(parseAmount(value)) : warn(true)
            }
          />
          {!!limit && (
            <Button small text="Remove limit" action={() => submit(0)} />
          )}
        </Sheet>
      )}
    </Panel>
  );
}
