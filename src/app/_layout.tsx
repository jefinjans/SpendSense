import { Lock } from "../components/Lock";
import { Tabs } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Store, useStore } from "../hooks/store";
import { Icon } from "../components/ui";
import Editor from "../components/Editor";
const pages = [
  ["index", "Home", "home"],
  ["transactions", "Transactions", "swap-horizontal"],
  ["analytics", "Analytics", "stats-chart"],
  ["settings", "Settings", "settings"],
];
function Navigation() {
  const { colors: c, dark, editing } = useStore();
  return (
    <>
      <StatusBar style={dark ? "light" : "dark"} />
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: c.accent,
          tabBarInactiveTintColor: c.sub,
          tabBarStyle: { backgroundColor: c.card, borderTopColor: c.line },
          tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
          tabBarLabelPosition: "below-icon",
        }}
      >
        {pages.map(([name, title, icon]) => (
          <Tabs.Screen
            key={name}
            name={name}
            options={{
              title,
              tabBarIcon: ({ focused }) => (
                <Icon
                  color={focused ? c.accent : c.sub}
                  size={22}
                  name={icon + (focused ? "" : "-outline")}
                />
              ),
            }}
          />
        ))}
      </Tabs>
      {editing !== undefined && <Editor />}
    </>
  );
}
export default function Root() {
  return (
    <Store>
      <Lock>
        <Navigation />
      </Lock>
    </Store>
  );
}
