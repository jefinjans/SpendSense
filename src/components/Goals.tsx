import { useState } from "react";
import { View } from "react-native";
import { useStore } from "../hooks/store";
import { parseAmount } from "../services/finance";
import type { Goal } from "../types/model";
import { Panel, T, row, Button, Field, Sheet } from "./ui";
import { Meter } from "./Budget";
export function Goals() {
  const { goals, money, colors: c } = useStore();
  const [active, edit] = useState<Goal>();
  return (
    <Panel>
      <View style={row}>
        <T bold size={18}>
          Savings goals
        </T>
        <Button
          small
          text="New goal"
          action={() => edit({ id: 0, name: "", saved: 0, target: 0 })}
        />
      </View>
      {!goals.length && (
        <T color={c.sub}>Track money set aside for something you want.</T>
      )}
      {goals.map((g) => (
        <View key={g.id} style={{ gap: 8 }}>
          <View style={row}>
            <View style={{ flex: 1 }}>
              <T bold>{g.name}</T>
              <T color={c.sub} size={13}>
                {money(g.saved)} of {money(g.target)}
              </T>
            </View>
            <Button small text="Update" action={() => edit(g)} />
          </View>
          <Meter ratio={Math.min(1, g.saved / g.target)} color={c.accent} />
          <T color={c.accent}>
            {g.saved >= g.target
              ? "Goal reached"
              : money(g.target - g.saved) + " to go"}
          </T>
        </View>
      ))}
      {active && <GoalForm goal={active} close={() => edit(undefined)} />}
    </Panel>
  );
}
function GoalForm({ goal: g, close }: { goal: Goal; close: () => void }) {
  const { goal, forget, colors: c } = useStore();
  const [name, setName] = useState(g.name),
    [target, setTarget] = useState(g.id ? (g.target / 100).toFixed(2) : ""),
    [saved, setSaved] = useState((g.saved / 100).toFixed(2)),
    [error, warn] = useState(""),
    [confirm, ask] = useState(false);
  return (
    <Sheet title={g.id ? "Update goal" : "New goal"} close={close}>
      <Field
        title="Goal name"
        value={name}
        onChangeText={setName}
        maxLength={40}
      />
      <Field
        title="Target"
        value={target}
        onChangeText={setTarget}
        keyboardType="decimal-pad"
      />
      <Field
        title="Already saved"
        value={saved}
        onChangeText={setSaved}
        keyboardType="decimal-pad"
      />
      <T color={c.sub}>
        Enter your current savings total. Updating a goal leaves your ledger
        balance unchanged.
      </T>
      {!!error && <T color={c.red}>{error}</T>}
      <Button
        text="Save goal"
        action={async () => {
          if (
            !name.trim() ||
            !parseAmount(target) ||
            (!parseAmount(saved) && !/^0(\.0{1,2})?$/.test(saved))
          )
            return warn(
              "Enter a name, a positive target and a saved amount of zero or more.",
            );
          if (
            await goal({
              ...g,
              name: name.trim(),
              target: parseAmount(target),
              saved: parseAmount(saved),
            })
          )
            close();
        }}
      />
      {!!g.id && (
        <Button
          danger
          text={confirm ? "Confirm removal" : "Remove goal"}
          action={async () => {
            if (!confirm) return ask(true);
            if (await forget("goals", g.id)) close();
          }}
        />
      )}
    </Sheet>
  );
}
