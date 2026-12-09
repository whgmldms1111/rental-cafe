import { WEEKDAYS } from "@/lib/logic.ts";

// Plain month layout (Sunday first). Works in server and client trees; caller renders each day.
export default function MonthGrid({ month, renderDay }: { month: string; renderDay: (date: string, day: number) => React.ReactNode }) {
  const [y, m] = month.split("-").map(Number);
  const lead = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return (
    <div className="grid grid-cols-7 gap-1 text-center">
      {WEEKDAYS.map((w, i) => (
        <div key={w} className={`pb-2 text-xs font-semibold ${i === 0 ? "text-brand-600" : "text-muted"}`}>{w}</div>
      ))}
      {Array.from({ length: lead }, (_, i) => <div key={"b" + i} />)}
      {Array.from({ length: days }, (_, i) => {
        const date = `${month}-${String(i + 1).padStart(2, "0")}`;
        return <div key={date}>{renderDay(date, i + 1)}</div>;
      })}
    </div>
  );
}
