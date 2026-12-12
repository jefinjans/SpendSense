import { useState } from "react";
import { useStore } from "../hooks/store";
import { expense, income } from "../constants/options";
import { filterRows, validDate } from "../services/finance";
import {
  Page,
  Entries,
  Button,
  Choices,
  Field,
  T,
  Panel,
  row,
} from "../components/ui";
import { View } from "react-native";
export default function Transactions() {
  const { rows, edit, colors: c, custom } = useStore();
  const [q, search] = useState(""),
    [kind, type] = useState(""),
    [category, select] = useState(""),
    [date, setDate] = useState(""),
    [open, toggle] = useState(false);
  const result = filterRows(rows, q, kind, category, date);
  return (
    <Page
      title="Transactions"
      right={<Button small text="Add" icon="add" action={() => edit(null)} />}
    >
      <Field
        title="Search"
        placeholder="Description, category or notes"
        value={q}
        onChangeText={search}
      />
      <View style={row}>
        <Button
          small
          icon="options-outline"
          text={
            open
              ? "Hide filters"
              : "Filters" + (kind || category || date ? " •" : "")
          }
          action={() => toggle(!open)}
        />
        <Button
          small
          text="Reset"
          action={() => {
            type("");
            select("");
            setDate("");
            search("");
          }}
        />
      </View>
      {open && (
        <Panel>
          <Choices
            items={["All", "Income", "Expense"]}
            value={kind || "All"}
            choose={(s) => {
              type(s === "All" ? "" : s);
              select("");
            }}
          />
          <Choices
            items={[
              "Any category",
              ...new Set(
                kind === "Income"
                  ? income
                  : kind === "Expense"
                    ? [...expense, ...custom]
                    : [...expense, ...income, ...custom],
              ),
            ]}
            value={category || "Any category"}
            choose={(s) => select(s === "Any category" ? "" : s)}
          />
          <Field
            title="Month or date"
            placeholder="YYYY-MM or YYYY-MM-DD"
            value={date}
            onChangeText={setDate}
          />
          {!!date && !validDate(date.length === 7 ? date + "-01" : date) && (
            <T color={c.red}>Use YYYY-MM or YYYY-MM-DD.</T>
          )}
        </Panel>
      )}
      <T color={c.sub}>
        {result.length} found · Tap a transaction to edit or delete
      </T>
      <Entries rows={result} />
    </Page>
  );
}
