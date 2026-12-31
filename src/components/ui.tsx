import { Image } from "react-native";
import React from "react";
import {
  Text,
  View,
  Pressable,
  TextInput,
  ScrollView,
  Modal,
  KeyboardAvoidingView,
  Platform,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useStore } from "../hooks/store";
import { icons } from "../constants/options";
import type { Entry } from "../types/model";
import { label } from "../services/finance";
export function Icon({
  name,
  color,
  size = 21,
}: {
  name: string;
  color: string;
  size?: number;
}) {
  return (
    <Ionicons
      name={name as keyof typeof Ionicons.glyphMap}
      size={size}
      color={color}
    />
  );
}
export function T({
  children,
  size = 15,
  color,
  bold = false,
  fit = false,
}: {
  children: React.ReactNode;
  size?: number;
  color?: string;
  bold?: boolean;
  fit?: boolean;
}) {
  const { colors: c } = useStore();
  return (
    <Text
      numberOfLines={fit ? 1 : undefined}
      adjustsFontSizeToFit={fit}
      style={{
        color: color || c.text,
        fontSize: size,
        fontWeight: bold ? "700" : "400",
        letterSpacing: size >= 24 ? -0.8 : 0,
      }}
    >
      {children}
    </Text>
  );
}
export const row: ViewStyle = {
  flexDirection: "row",
  alignItems: "center",
  gap: 10,
  justifyContent: "space-between",
};
export function Panel({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  const { colors: c } = useStore();
  return (
    <View
      style={{
        backgroundColor: c.card,
        borderRadius: 21,
        padding: 18,
        gap: 14,
        boxShadow: "0 3px 12px rgba(12,55,57,0.05)",
        ...style,
      }}
    >
      {children}
    </View>
  );
}
export function Page({
  children,
  title,
  right,
}: {
  children: React.ReactNode;
  title: string;
  right?: React.ReactNode;
}) {
  const { colors: c } = useStore();
  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      style={{ flex: 1, backgroundColor: c.bg }}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          width: "100%",
          maxWidth: 630,
          alignSelf: "center",
          padding: 18,
          paddingBottom: 42,
          gap: 18,
        }}
      >
        <View style={row}>
          <View
            style={{
              ...row,
              justifyContent: "flex-start",
              flexShrink: 1,
              gap: 7,
            }}
          >
            {title === "SpendSense" && (
              <Image
                source={require("../../assets/icon.png")}
                style={{ width: 32, height: 32, borderRadius: 10 }}
              />
            )}
            <View style={{ flexShrink: 1 }}>
              <T fit bold size={title === "SpendSense" ? 23 : 26}>
                {title}
              </T>
            </View>
          </View>
          {right}
        </View>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}
export function Button({
  text,
  action,
  icon,
  small,
  danger,
}: {
  text: string;
  action: () => void;
  icon?: string;
  small?: boolean;
  danger?: boolean;
}) {
  const { colors: c } = useStore();
  const color = small ? c.accent : "#fff";
  return (
    <Pressable
      accessibilityRole="button"
      onPress={action}
      style={({ pressed }) => ({
        ...row,
        justifyContent: "center",
        backgroundColor: small ? c.soft : danger ? "#ac362b" : "#007568",
        borderRadius: 15,
        minHeight: small ? 44 : 51,
        paddingHorizontal: small ? 12 : 18,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      {icon && <Icon name={icon} color={color} />}
      <T bold color={color} size={small ? 14 : 16}>
        {text}
      </T>
    </Pressable>
  );
}
export function Field({ title, ...props }: TextInputProps & { title: string }) {
  const { colors: c } = useStore();
  return (
    <View style={{ gap: 7 }}>
      <T bold size={14}>
        {title}
      </T>
      <TextInput
        accessibilityLabel={title}
        placeholderTextColor={c.sub}
        maxLength={120}
        {...props}
        style={{
          fontSize: 16,
          color: c.text,
          borderWidth: 1,
          borderColor: c.line,
          borderRadius: 13,
          backgroundColor: c.card,
          padding: 13,
          minHeight: 48,
        }}
      />
    </View>
  );
}
export function Choices({
  items,
  value,
  choose,
  trailing,
}: {
  items: string[];
  trailing?: React.ReactNode;
  value: string;
  choose: (s: string) => void;
}) {
  const { colors: c } = useStore();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
      {items.map((s) => (
        <Pressable
          key={s}
          accessibilityRole="button"
          accessibilityState={{ selected: value === s }}
          onPress={() => choose(s)}
          style={{
            backgroundColor: value === s ? "#006e63" : c.card,
            borderWidth: 1,
            borderColor: value === s ? "#006e63" : c.line,
            paddingHorizontal: 13,
            minHeight: 44,
            justifyContent: "center",
            borderRadius: 14,
          }}
        >
          <T color={value === s ? "white" : c.text} bold size={14}>
            {s}
          </T>
        </Pressable>
      ))}
      {trailing}
    </View>
  );
}
export function Sheet({
  children,
  title,
  close,
}: {
  children: React.ReactNode;
  title: string;
  close: () => void;
}) {
  const { colors: c } = useStore();
  return (
    <Modal visible animationType="slide" onRequestClose={close}>
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              padding: 20,
              paddingBottom: 54,
              gap: 17,
              width: "100%",
              alignSelf: "center",
              maxWidth: 600,
            }}
          >
            <View style={row}>
              <T size={22} bold>
                {title}
              </T>
              <Button small text="Cancel" action={close} />
            </View>
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}
export function Entries({ rows }: { rows: Entry[] }) {
  const { colors: c, money, edit } = useStore();
  return (
    <Panel style={{ gap: 0, paddingVertical: 6 }}>
      {rows.length ? (
        rows.map((r, i) => {
          const plus = r.kind === "Income";
          return (
            <Pressable
              key={r.id}
              accessibilityRole="button"
              accessibilityLabel={"Edit " + r.description}
              onPress={() => edit(r)}
              style={{
                ...row,
                borderTopWidth: i ? 1 : 0,
                borderColor: c.line,
                paddingVertical: 14,
              }}
            >
              <View
                style={{
                  padding: 10,
                  borderRadius: 15,
                  backgroundColor: c.soft,
                }}
              >
                <Icon
                  name={icons[r.category] || "grid-outline"}
                  color={c.accent}
                />
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <T fit bold>
                  {r.description}
                </T>
                <T size={12} color={c.sub}>
                  {r.category} · {label(r.date)}
                </T>
              </View>
              <View style={{ maxWidth: "44%", alignItems: "flex-end", gap: 3 }}>
                <T fit bold color={plus ? c.accent : c.text}>
                  {plus ? "+" : "−"}
                  {money(r.amount)}
                </T>
                <T size={12} color={c.sub}>
                  {r.kind}
                </T>
              </View>
            </Pressable>
          );
        })
      ) : (
        <View style={{ paddingVertical: 18 }}>
          <T color={c.sub}>No transactions here yet.</T>
        </View>
      )}
    </Panel>
  );
}
