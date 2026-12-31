import { useState } from "react";
import { Pressable, View } from "react-native";
import { useStore } from "../hooks/store";
import type { Kind } from "../types/model";
import { Button, Choices, Field, Icon, T, row } from "./ui";

export default function CategoryPicker({
  kind,
  selected,
  onSelect,
}: {
  kind: Kind;
  selected: string;
  onSelect: (name: string) => void;
}) {
  const { categories, saveCategories, colors } = useStore();
  const names = categories[kind];
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [order, setOrder] = useState<string[] | null>(null);
  const [saving, setSaving] = useState(false);

  async function persist(namesToSave: string[]) {
    if (saving) return false;
    setSaving(true);
    try {
      return await saveCategories(kind, namesToSave);
    } finally {
      setSaving(false);
    }
  }

  async function addCategory() {
    const value = name.trim();
    if (!value) return setError("Enter a category name.");
    if (
      [...names, "Any category"].some(
        (item) => item.toLowerCase() === value.toLowerCase(),
      )
    ) {
      return setError("That category name is already in use.");
    }
    if (await persist([...names, value])) {
      onSelect(value);
      setName("");
      setAdding(false);
    }
  }

  function move(index: number, direction: number) {
    if (!order) return;
    const target = index + direction;
    if (target < 0 || target >= order.length) return;
    const next = [...order];
    [next[index], next[target]] = [next[target], next[index]];
    setOrder(next);
  }

  return (
    <View style={{ gap: 8 }}>
      <View style={row}>
        <T bold size={14}>
          Category
        </T>
        {!order && !adding && (
          <Button small text="Reorder" action={() => setOrder([...names])} />
        )}
      </View>
      {order ? (
        <>
          {order.map((item, index) => (
            <View key={item} style={row}>
              <View style={{ flex: 1 }}>
                <T>{item}</T>
              </View>
              {[-1, 1].map((direction) => {
                const disabled =
                  saving ||
                  index + direction < 0 ||
                  index + direction >= order.length;
                return (
                  <Pressable
                    key={direction}
                    accessibilityRole="button"
                    accessibilityLabel={`Move ${item} ${direction < 0 ? "up" : "down"}`}
                    accessibilityState={{ disabled }}
                    disabled={disabled}
                    onPress={() => move(index, direction)}
                    style={{ padding: 12, opacity: disabled ? 0.35 : 1 }}
                  >
                    <Icon
                      name={direction < 0 ? "arrow-up" : "arrow-down"}
                      size={20}
                      color={colors.accent}
                    />
                  </Pressable>
                );
              })}
            </View>
          ))}
          <Button
            small
            text="Save order"
            action={async () => {
              if (await persist(order)) setOrder(null);
            }}
          />
          <Button
            small
            text="Cancel reorder"
            action={() => {
              if (!saving) setOrder(null);
            }}
          />
        </>
      ) : (
        <>
          <Choices
            items={names}
            value={selected}
            choose={onSelect}
            trailing={
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Add ${kind.toLowerCase()} category`}
                onPress={() => {
                  setAdding(true);
                  setError("");
                }}
                style={{
                  minHeight: 44,
                  minWidth: 44,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: colors.soft,
                  borderRadius: 14,
                }}
              >
                <Icon name="add" color={colors.accent} />
              </Pressable>
            }
          />
          {adding && (
            <>
              <Field
                title="New category"
                value={name}
                maxLength={30}
                onChangeText={(value) => {
                  setName(value);
                  setError("");
                }}
              />
              {!!error && <T color={colors.red}>{error}</T>}
              <Button small text="Create category" action={addCategory} />
              <Button
                small
                text="Cancel category"
                action={() => {
                  if (!saving) {
                    setName("");
                    setError("");
                    setAdding(false);
                  }
                }}
              />
            </>
          )}
        </>
      )}
    </View>
  );
}
