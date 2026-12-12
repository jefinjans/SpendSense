import { AppState, Alert, View, Platform } from "react-native";
import { useEffect, useRef, useState } from "react";
import { useStore } from "../hooks/store";
import { Button, T, Icon } from "./ui";
async function authenticate() {
  try {
    const auth = await import("expo-local-authentication");
    const result = await auth.authenticateAsync({
      promptMessage: "Unlock SpendSense",
      disableDeviceFallback: false,
    });
    if (result.success) return true;
  } catch {}
  Alert.alert(
    "Authentication incomplete",
    "Use your device screen lock or enrolled biometrics to continue.",
  );
  return false;
}
export function LockSetting() {
  const { locked, privacy } = useStore();
  if (Platform.OS === "web") return null;
  return (
    <Button
      small
      icon="finger-print"
      text={locked ? "Disable app lock" : "Enable app lock"}
      action={async () => {
        if (await authenticate()) await privacy(!locked);
      }}
    />
  );
}
export function Lock({ children }: { children: React.ReactNode }) {
  const { locked, colors: c } = useStore();
  const [verified, grant] = useState(false);
  const busy = useRef(false);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background") grant(false);
    });
    return () => sub.remove();
  }, []);
  if (!locked || verified) return children;
  return (
    <View
      style={{
        flex: 1,
        justifyContent: "center",
        padding: 32,
        gap: 24,
        alignItems: "center",
        backgroundColor: c.bg,
      }}
    >
      <Icon name="lock-closed-outline" size={52} color={c.accent} />
      <T size={24} bold>
        SpendSense is locked
      </T>
      <Button
        text="Unlock"
        action={async () => {
          if (busy.current) return;
          busy.current = true;
          grant(await authenticate());
          busy.current = false;
        }}
      />
    </View>
  );
}
