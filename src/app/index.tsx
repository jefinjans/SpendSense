import { Goals } from "../components/Goals";
import { Budget } from "../components/Budget";
import { View, Pressable } from "react-native";
import { router } from "expo-router";
import { T, Icon, Page, Panel, Entries, Button, row } from "../components/ui";
import { useStore } from "../hooks/store";
export default function Home() {
  const { colors: c, summary: s, money, rows, edit, month } = useStore();
  const period = new Date(month + "-01T12:00:00").toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
  return (
    <Page
      title="SpendSense"
      right={
        <View style={{ ...row, gap: 5 }}>
          <Icon name="calendar-outline" size={16} color={c.sub} />
          <T size={13} color={c.sub}>
            {period}
          </T>
        </View>
      }
    >
      <Panel
        style={{
          backgroundColor: "#093f41",
          overflow: "hidden",
          padding: 21,
          gap: 7,
          borderRadius: 25,
        }}
      >
        {[0, 1, 2, 3].map((i) => (
          <View
            pointerEvents="none"
            key={i}
            style={{
              position: "absolute",
              height: 210 + i * 32,
              width: 210 + i * 32,
              borderRadius: 200,
              borderWidth: 1.5,
              borderColor: "#235556",
              right: -105 - i * 16,
              top: -117 - i * 16,
            }}
          />
        ))}
        <T color="#c6e8e3">Total balance</T>
        <T fit size={36} bold color="white">
          {money(s.balance)}
        </T>
        <View
          style={{
            ...row,
            marginTop: 14,
            borderTopWidth: 1,
            borderColor: "#396566",
            paddingTop: 16,
          }}
        >
          {["Income", "Expenses"].map((name, i) => (
            <View key={name} style={{ flex: 1, gap: 6 }}>
              <View style={{ ...row, justifyContent: "flex-start", gap: 6 }}>
                <Icon
                  name={i ? "arrow-up-circle" : "arrow-down-circle"}
                  size={19}
                  color={i ? "#ffae93" : "#6ce6c2"}
                />
                <T color="#e0f1ef" size={14}>
                  {name}
                </T>
              </View>
              <T fit bold color="white" size={18}>
                {money(i ? s.spent : s.income)}
              </T>
            </View>
          ))}
        </View>
      </Panel>
      <Button
        icon="add-circle-outline"
        text="Add transaction"
        action={() => edit(null)}
      />
      <Budget />
      <View style={row}>
        <T bold size={19}>
          Recent transactions
        </T>
        <Pressable hitSlop={10} onPress={() => router.push("/transactions")}>
          <T color={c.accent} bold>
            View all
          </T>
        </Pressable>
      </View>
      <Entries rows={rows.slice(0, 5)} />
      <Goals />
    </Page>
  );
}
