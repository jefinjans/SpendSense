import { currencies } from "../constants/options";
import type { Currency, Entry } from "../types/model";
import { parseAmount, validDate } from "./finance";

export type LedgerTransfer = {
  currency: Currency;
  entries: Omit<Entry, "id">[];
};

const columns = [
  "Date",
  "Type",
  "Category",
  "Description",
  "Amount",
  "Currency",
  "Notes",
];
export const maxTransferBytes = 16 * 1024 * 1024;

// SpendSense exports quoted fields. Quotes, commas and line breaks inside a
// field must survive the round trip, including the original note text.
function* records(text: string) {
  let offset = text.charCodeAt(0) === 0xfeff ? 1 : 0;
  while (offset < text.length) {
    const record: string[] = [];
    for (;;) {
      let value = "";
      if (text[offset] === '"') {
        offset++;
        for (;;) {
          const end = text.indexOf('"', offset);
          if (end === -1)
            throw new Error("The CSV contains an unclosed quoted field.");
          value += text.slice(offset, end);
          offset = end + 1;
          if (text[offset] !== '"') break;
          value += '"';
          offset++;
        }
      } else {
        const start = offset;
        while (offset < text.length && !",\r\n".includes(text[offset]))
          offset++;
        value = text.slice(start, offset);
        if (value.includes('"'))
          throw new Error("The CSV contains an invalid quote.");
      }
      record.push(value);
      const separator = text[offset];
      if (separator === ",") {
        offset++;
        continue;
      }
      if (separator === "\r" || separator === "\n") {
        offset++;
        if (separator === "\r" && text[offset] === "\n") offset++;
      } else if (offset < text.length) {
        throw new Error("The CSV contains an invalid field separator.");
      }
      break;
    }
    if (record.length > 1 || record[0] !== "") yield record;
  }
}

function undoFormulaEscape(value: string) {
  return /^'[\s\u0000-\u001f]*[=+@-]/.test(value) ? value.slice(1) : value;
}

export function parseLedgerTransfer(text: string): LedgerTransfer {
  if (text.length > maxTransferBytes)
    throw new Error("The CSV is larger than 16 MB.");
  const input = records(text);
  const first = input.next().value;
  if (
    !first ||
    first.length !== columns.length ||
    !first.every((name, i) => name === columns[i])
  ) {
    throw new Error("Choose a CSV from Settings → Export CSV in SpendSense.");
  }
  const entries: LedgerTransfer["entries"] = [];
  let currency: Currency | undefined;
  for (const record of input) {
    const [date, kind, category, description, rawAmount, code, notes] =
      record.map(undoFormulaEscape);
    const amount = parseAmount(rawAmount ?? "");
    if (
      record.length !== columns.length ||
      !validDate(date) ||
      !amount ||
      (kind !== "Income" && kind !== "Expense") ||
      !category.trim() ||
      !description.trim() ||
      !Object.hasOwn(currencies, code)
    ) {
      throw new Error(
        `Transaction ${entries.length + 1} has invalid fields. Use the original CSV from SpendSense.`,
      );
    }
    if (currency && currency !== code)
      throw new Error("The CSV contains more than one currency.");
    currency = code as Currency;
    entries.push({ date, kind, category, description, amount, notes });
  }
  if (!currency || !entries.length)
    throw new Error("There are no transactions in this CSV.");
  return { currency, entries };
}

export function transactionFingerprint(entry: Omit<Entry, "id">) {
  return JSON.stringify([
    entry.date,
    entry.kind,
    entry.category,
    entry.description,
    entry.amount,
    entry.notes,
  ]);
}

export function missingTransactions(
  existing: Entry[],
  transfer: LedgerTransfer,
) {
  const matched = new Map<string, number>();
  for (const entry of existing) {
    const key = transactionFingerprint(entry);
    matched.set(key, (matched.get(key) ?? 0) + 1);
  }
  return transfer.entries.filter((entry) => {
    const key = transactionFingerprint(entry);
    const count = matched.get(key) ?? 0;
    if (!count) return true;
    matched.set(key, count - 1);
    return false;
  });
}
