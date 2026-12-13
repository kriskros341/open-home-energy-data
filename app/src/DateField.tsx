import { useEffect, useRef, useState } from "react";
import { DayPicker } from "react-day-picker";
import "react-day-picker/style.css";
import { parseDay, shortDate } from "./lib/dates";

interface Props {
  label: string;
  value: string; // YYYY-MM-DD
  min: string;
  max: string;
  range: { start: string; end: string };
  onChange: (day: string) => void;
}

// The keyboard of a phone would cover the calendar.
const TOUCH = matchMedia("(pointer: coarse)").matches;

// The calendar works on local dates, the app on days without a time.
const toDate = (day: string) => {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date);
};
const toDay = (date: Date) =>
  [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");

/** A day can be typed, as 2024-06-01 or 1 Jun 2024, or chosen in the calendar. */
export function DateField({ label, value, min, max, range, onChange }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState<string | null>(null); // while typing
  const [month, setMonth] = useState(() => toDate(value));

  useEffect(() => {
    if (!open) return;
    const away = (event: PointerEvent) => { if (!box.current!.contains(event.target as Node)) setOpen(false); };
    addEventListener("pointerdown", away);
    return () => removeEventListener("pointerdown", away);
  }, [open]);

  function show() {
    setMonth(toDate(value));
    setOpen(true);
  }

  function finish() {
    const day = text === null ? null : parseDay(text);
    if (day) onChange(day);
    setText(null);
  }

  return (
    <div className="field date" ref={box}
      onBlur={(e) => { if (e.relatedTarget && !box.current!.contains(e.relatedTarget)) setOpen(false); }}
      onKeyDown={(e) => { if (e.key === "Escape") { setText(null); setOpen(false); } }}>
      <label>
        <span>{label}</span>
        <input type="text" inputMode={TOUCH ? "none" : undefined} autoComplete="off" spellCheck={false} value={text ?? shortDate(value)} aria-haspopup="dialog" aria-expanded={open}
          aria-invalid={text !== null && !parseDay(text)} onFocus={show} onClick={() => !open && show()}
          onChange={(e) => {
            setText(e.target.value);
            const day = parseDay(e.target.value);
            if (day) setMonth(toDate(day));
          }}
          onBlur={finish} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); finish(); setOpen(false); } }} />
      </label>
      {open && (
        <div className="calendar" role="dialog" aria-label={label}>
          <DayPicker mode="single" required captionLayout="dropdown" navLayout="around" weekStartsOn={1} fixedWeeks showOutsideDays
            month={month} onMonthChange={setMonth} startMonth={toDate(min)} endMonth={toDate(max)}
            disabled={{ before: toDate(min), after: toDate(max) }} selected={toDate(value)}
            modifiers={{ chosen: { from: toDate(range.start), to: toDate(range.end) } }} modifiersClassNames={{ chosen: "chosen" }}
            onSelect={(date) => { setText(null); onChange(toDay(date)); setOpen(false); }} />
        </div>
      )}
    </div>
  );
}
