import { useState } from "react";
import { Switch, View } from "react-native";
import { useStore } from "../hooks/store";
import { expense, income } from "../constants/options";
import { parseAmount, validDate, iso } from "../services/finance";
import type { Kind } from "../types/model";
import { row, T, Field, Button, Choices, Sheet } from "./ui";
import Calendar from "./Calendar";
export default function Editor() {
  const {
    editing: r,
    edit,
    colors: c,
    currency,
    save,
    remove,
    custom,
  } = useStore();
  const [kind, type] = useState<Kind>(r?.kind || "Expense");
  const [category, select] = useState(r?.category || "");
  const [amount, setAmount] = useState(r ? (r.amount / 100).toFixed(2) : "");
  const [description, describe] = useState(r?.description || "");
  const [date, setDate] = useState(r?.date || iso());
  const [notes, note] = useState(r?.notes || "");
  const [error, warn] = useState("");
  const [repeat, toggle] = useState(false);
  const [confirm, ask] = useState(false);
  function submit() {
    const value = parseAmount(amount);
    if (!value)
      return warn(
        "Enter an amount above zero with up to 10 digits and two decimal places.",
      );
    if (!category) return warn("Choose a category.");
    if (!description.trim()) return warn("Enter a description, such as Lunch.");
    if (!validDate(date))
      return warn("Enter a valid date in YYYY-MM-DD format.");
    if (
      repeat &&
      kind === "Expense" &&
      (date < iso().slice(0, 7) + "-01" || date > iso())
    )
      return warn(
        "Start a repeating expense in the current month, today or earlier.",
      );
    save(
      {
        id: r?.id || 0,
        amount: value,
        kind,
        category,
        description: description.trim(),
        notes: notes.trim(),
        date,
      },
      repeat && kind === "Expense",
    );
  }
  return (
    <Sheet
      title={r ? "Edit transaction" : "Add transaction"}
      close={() => edit(undefined)}
    >
      <Choices
        items={["Expense", "Income"]}
        value={kind}
        choose={(s) => {
          if (kind !== s) {
            type(s as Kind);
            select("");
          }
        }}
      />
      <Field
        title={"Amount (" + currency + ")"}
        keyboardType="decimal-pad"
        placeholder="0.00"
        value={amount}
        onChangeText={setAmount}
      />
      <View style={{ gap: 8 }}>
        <T bold size={14}>
          Category
        </T>
        <Choices
          items={kind === "Expense" ? [...expense, ...custom] : income}
          value={category}
          choose={select}
        />
      </View>
      <Field
        title="Description"
        placeholder="What was this for?"
        value={description}
        onChangeText={describe}
      />
      <Calendar date={date} change={setDate} />
      <Field
        title="Notes (optional)"
        value={notes}
        onChangeText={note}
        multiline
        maxLength={500}
      />
      {!r && kind === "Expense" && (
        <>
          <View style={row}>
            <T bold>Repeat monthly</T>
            <Switch
              accessibilityLabel="Repeat monthly"
              value={repeat}
              onValueChange={toggle}
            />
          </View>
          {repeat && (
            <T size={13} color={c.sub}>
              Start this month. Future entries appear when you open the app on
              or after the due date. Stop in Settings.
            </T>
          )}
        </>
      )}
      {r && kind === "Expense" && (
        <T size={13} color={c.sub}>
          Changes affect only this entry. Manage repeating schedules in
          Settings.
        </T>
      )}
      {!!error && <T color={c.red}>{error}</T>}
      <Button text={r ? "Save changes" : "Save transaction"} action={submit} />
      {!!r &&
        (confirm ? (
          <>
            <T>Delete this transaction permanently?</T>
            <Button text="Confirm delete" danger action={() => remove(r.id)} />
            <Button small text="Keep transaction" action={() => ask(false)} />
          </>
        ) : (
          <Button small text="Delete transaction" action={() => ask(true)} />
        ))}
    </Sheet>
  );
}
