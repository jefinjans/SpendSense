import { useState } from "react";
import { View } from "react-native";
import { DonutChart } from "react-native-chart-kit/v2";
import {
  comparison,
  categories,
  totals,
  moveMonth,
  trend,
} from "../services/finance";
import { T, row, Panel, Button, Page } from "../components/ui";
import { Meter } from "../components/Budget";
import { useStore } from "../hooks/store";
const palette = [
  "#008477",
  "#e79546",
  "#7671d9",
  "#d35f79",
  "#3083c2",
  "#69a64d",
  "#bc6db4",
  "#788891",
];
function period(key: string) {
  return new Date(key + "-01T12:00:00").toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
  });
}
export default function Analytics() {
  const { rows, month, money, colors: c, dark } = useStore();
  const [offset, change] = useState(0);
  const key = moveMonth(month, offset);
  const data = categories(rows, key),
    s = totals(rows, key),
    months = trend(rows, key);
  const previous = totals(rows, moveMonth(key, -1)).spent;
  const peak = Math.max(1, s.income, s.spent),
    max = Math.max(1, ...months.map((m) => m.spent));
  return (
    <Page title="Analytics">
      <View style={row}>
        <Button text="Previous" small action={() => change(offset - 1)} />
        <T bold>{period(key)}</T>
        <Button text="Next" small action={() => change(offset + 1)} />
      </View>
      <Panel>
        <T bold size={18}>
          Spending by category
        </T>
        <T color={c.sub} size={14}>
          {comparison(s.spent, previous)} · {money(previous)} in{" "}
          {period(moveMonth(key, -1))}
        </T>
        {data.length ? (
          <>
            <View style={{ alignSelf: "center" }}>
              <DonutChart
                data={data}
                labelKey="name"
                valueKey="amount"
                width={190}
                height={190}
                innerRadiusRatio={0.73}
                colors={palette}
                theme={dark ? "dark" : "light"}
                legend={false}
                interaction="none"
                formatValue={money}
                centerLabel={
                  <View style={{ alignItems: "center", width: 110 }}>
                    <T color={c.sub} size={13}>
                      Expenses
                    </T>
                    <T fit size={16} bold>
                      {money(s.spent)}
                    </T>
                  </View>
                }
              />
            </View>
            {data.map((d, i) => (
              <View key={d.name} style={row}>
                <View
                  style={{
                    backgroundColor: palette[i % palette.length],
                    width: 11,
                    height: 11,
                    borderRadius: 6,
                  }}
                />
                <View style={{ flex: 1 }}>
                  <T size={14}>{d.name}</T>
                </View>
                <T color={c.sub} size={13}>
                  {d.percent.toFixed(1)}%
                </T>
                <View style={{ maxWidth: "42%" }}>
                  <T fit bold>
                    {money(d.amount)}
                  </T>
                </View>
              </View>
            ))}
          </>
        ) : (
          <T color={c.sub}>No expenses recorded for this month.</T>
        )}
      </Panel>
      <Panel>
        <T bold size={18}>
          Income vs expenses
        </T>
        <View style={row}>
          <T>Income</T>
          <T bold>{money(s.income)}</T>
        </View>
        <Meter ratio={s.income / peak} color={c.accent} />
        <View style={row}>
          <T>Expenses</T>
          <T bold>{money(s.spent)}</T>
        </View>
        <Meter ratio={s.spent / peak} color="#df8852" />
      </Panel>
      <Panel>
        <T bold size={18}>
          Six-month spending
        </T>
        {months.map((m) => (
          <View key={m.month} style={row}>
            <T size={13}>{period(m.month)}</T>
            <View style={{ flex: 1 }}>
              <Meter ratio={m.spent / max} color={c.accent} />
            </View>
            <T size={13} bold>
              {money(m.spent)}
            </T>
          </View>
        ))}
      </Panel>
    </Page>
  );
}
