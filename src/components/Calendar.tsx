import { Field } from "./ui";
export default function Calendar({
  date,
  change,
}: {
  date: string;
  change: (d: string) => void;
}) {
  return (
    <Field
      title="Date"
      placeholder="YYYY-MM-DD"
      value={date}
      onChangeText={change}
    />
  );
}
