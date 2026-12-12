import { Tools } from "../components/Tools";
import { useState } from "react";
import { View, Switch } from "react-native";
import { currencies } from "../constants/options";
import type { Currency } from "../types/model";
import { useStore } from "../hooks/store";
import { T, Page, Panel, Button, Choices, Sheet, row } from "../components/ui";
export default function Settings() {
  const { colors: c, dark, currency, preferences, reset } = useStore();
  const [open, ask] = useState(false);
  return (
    <Page title="Settings">
      <Panel>
        <T bold size={18}>
          Display currency
        </T>
        <Choices
          items={Object.keys(currencies)}
          value={currency}
          choose={(code) => preferences(code as Currency, dark)}
        />
        <T color={c.sub} size={14}>
          Changes the currency symbol for every entry and budget. Amounts stay
          the same. No exchange rates are applied.
        </T>
      </Panel>
      <Panel>
        <View style={row}>
          <T bold size={18}>
            Dark mode
          </T>
          <Switch
            accessibilityLabel="Dark mode"
            value={dark}
            onValueChange={(v) => void preferences(currency, v)}
            trackColor={{ true: "#008475" }}
          />
        </View>
      </Panel>
      <Tools />
      <Panel>
        <T bold size={18}>
          SpendSense · 1.1.0
        </T>
        <T color={c.sub}>
          Personal income, expenses and monthly budgets. Records are kept on
          this device. There is no account or cloud backup.
        </T>
      </Panel>
      <Button
        danger
        text="Clear all data"
        icon="trash-outline"
        action={() => ask(true)}
      />
      {open && (
        <Sheet title="Clear all data?" close={() => ask(false)}>
          <T>
            All transactions, budgets goals, schedules, categories and
            preferences will be permanently removed. This cannot be undone.
          </T>
          <Button
            danger
            text="Delete everything"
            action={async () => {
              if (await reset()) ask(false);
            }}
          />
        </Sheet>
      )}
    </Page>
  );
}
