import { Platform } from "react-native";
import { csv, iso } from "./finance";
import type { Entry } from "../types/model";
export async function exportLedger(rows: Entry[], currency: string) {
  const name = "SpendSense-" + iso() + ".csv",
    data = csv(rows, currency);
  if (Platform.OS === "web") {
    const anchor = document.createElement("a");
    anchor.href = URL.createObjectURL(
      new Blob([data], { type: "text/csv;charset=utf-8" }),
    );
    anchor.download = name;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(anchor.href), 3000);
    return;
  }
  const sharing = await import("expo-sharing");
  const { File, Paths } = await import("expo-file-system");
  if (!(await sharing.isAvailableAsync())) throw new Error("No share sheet");
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  file.write(data);
  await sharing.shareAsync(file.uri, {
    mimeType: "text/csv",
    UTI: "public.comma-separated-values-text",
    dialogTitle: "Save your SpendSense CSV",
  });
}
