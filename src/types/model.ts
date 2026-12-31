import { currencies, expense, income } from "../constants/options";
export type Kind = "Income" | "Expense";
export type Entry = {
  id: number;
  kind: Kind;
  amount: number;
  category: string;
  description: string;
  date: string;
  notes: string;
};
export type Currency = keyof typeof currencies;
export type Goal = { id: number; name: string; target: number; saved: number };
export type Rule = Pick<
  Entry,
  "id" | "category" | "description" | "amount" | "notes"
> & { due: string; day: number };
export type Data = {
  rows: Entry[];
  goals: Goal[];
  categories: Record<Kind, string[]>;
  rules: Rule[];
  locked: boolean;
  limits: Record<string, number>;
  currency: Currency;
  dark: boolean;
};
export const defaults: Data = {
  rows: [],
  goals: [],
  categories: { Income: income, Expense: expense },
  rules: [],
  locked: false,
  limits: {},
  currency: "INR",
  dark: false,
};
