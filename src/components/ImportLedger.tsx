import { useState } from "react";
import { Platform } from "react-native";
import { getDocumentAsync } from "expo-document-picker";
import { File } from "expo-file-system";
import { useStore } from "../hooks/store";
import {
  maxTransferBytes,
  parseLedgerTransfer,
  type LedgerTransfer,
} from "../services/transfer";
import { Button, T } from "./ui";

export default function ImportLedger() {
  const { importTransactions, colors } = useStore();
  const [transfer, setTransfer] = useState<LedgerTransfer | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function chooseFile() {
    if (busy) return;
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const result = await getDocumentAsync({
        type: [
          "text/csv",
          "text/plain",
          "application/vnd.ms-excel",
          "application/octet-stream",
        ],
        copyToCacheDirectory: true,
        base64: false,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (Platform.OS === "web" && asset.file) {
        if (asset.file.size > maxTransferBytes)
          throw new Error("The CSV is larger than 16 MB.");
        setTransfer(parseLedgerTransfer(await asset.file.text()));
      } else {
        const file = new File(asset.uri);
        try {
          if (file.size > maxTransferBytes)
            throw new Error("The CSV is larger than 16 MB.");
          setTransfer(parseLedgerTransfer(await file.text()));
        } finally {
          // The picker copied the contents into the app's cache. Remove that copy after reading.
          try {
            file.delete();
          } catch {
            /* A cache file may have already been removed. */
          }
        }
      }
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to read that CSV.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function confirm() {
    if (!transfer || busy) return;
    setBusy(true);
    setError("");
    try {
      const { imported, skipped } = await importTransactions(transfer);
      setNotice(`Imported ${imported} · Already present ${skipped}`);
      setTransfer(null);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to import the CSV.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {transfer ? (
        <>
          <T>
            {transfer.entries.length} transactions in {transfer.currency}.
            Matching rows already present will be skipped.
          </T>
          <Button
            small
            text={busy ? "Importing…" : "Confirm import"}
            action={confirm}
          />
          <Button
            small
            text="Cancel import"
            action={() => {
              if (!busy) {
                setTransfer(null);
                setError("");
              }
            }}
          />
        </>
      ) : (
        <Button
          small
          icon="cloud-upload-outline"
          text="Import SpendSense CSV"
          action={chooseFile}
        />
      )}
      {!!notice && <T color={colors.accent}>{notice}</T>}
      {!!error && <T color={colors.red}>{error}</T>}
    </>
  );
}
