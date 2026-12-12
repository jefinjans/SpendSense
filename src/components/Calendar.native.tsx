import { useState } from "react";
import { Platform } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Button } from "./ui";
import { iso, label } from "../services/finance";
export default function Calendar({
  date,
  change,
}: {
  date: string;
  change: (d: string) => void;
}) {
  const [open, toggle] = useState(false);
  return (
    <>
      <Button
        small
        icon="calendar-outline"
        text={label(date)}
        action={() => toggle(!open)}
      />
      {open && (
        <DateTimePicker
          mode="date"
          value={new Date(date + "T12:00:00")}
          display={Platform.OS === "ios" ? "spinner" : "default"}
          onChange={(_, d) => {
            if (Platform.OS === "android") toggle(false);
            if (d) change(iso(d));
          }}
        />
      )}
    </>
  );
}
