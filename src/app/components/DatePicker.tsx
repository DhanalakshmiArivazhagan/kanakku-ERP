import { useEffect, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";
import { parseCalendarDate } from "../lib/dates";
import { Button } from "./ui/button";

interface Props {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  min?: string;
  max?: string;
}

const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function DatePickerInput({ value, onChange, placeholder, label, min, max }: Props) {
  const today = new Date();
  const parsed = parseCalendarDate(value);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const validDraft = Boolean(parseCalendarDate(draft) && (!min || draft >= min) && (!max || draft <= max));
  const [viewYear, setViewYear] = useState(parsed?.getFullYear() ?? today.getFullYear());
  const [viewMonth, setViewMonth] = useState(parsed?.getMonth() ?? today.getMonth());
  const trigger = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open) dialog.current?.focus();
  }, [open]);
  const close = () => { setOpen(false); trigger.current?.focus(); };
  const first = parseCalendarDate(`${String(viewYear).padStart(4, "0")}-${String(viewMonth + 1).padStart(2, "0")}-01`)!;
  const next = new Date(first);
  next.setMonth(next.getMonth() + 1, 0);
  const daysInMonth = next.getDate();
  const firstWeekday = first.getDay();
  const moveMonth = (offset: number) => {
    const date = new Date(first);
    date.setMonth(date.getMonth() + offset);
    if (date.getFullYear() < 1 || date.getFullYear() > 9999) return;
    setViewYear(date.getFullYear()); setViewMonth(date.getMonth());
  };
  return <div className="min-w-0">
    {label && <div className="mb-1.5 text-xs font-semibold text-slate-300">{label}</div>}
    <button ref={trigger} type="button" aria-label={label ?? "Select date"} aria-haspopup="dialog" aria-expanded={open} onClick={() => {
      const focusDate = parsed ?? parseCalendarDate(min ?? "") ?? today;
      setDraft(value);
      setViewYear(focusDate.getFullYear()); setViewMonth(focusDate.getMonth()); setOpen(true);
    }} className={`flex w-full min-w-0 items-center gap-2 rounded-xl border bg-white/5 p-3 text-left text-sm ${parsed ? "border-orange-400/50 font-bold text-white" : "border-white/15 text-slate-300"}`}>
      <CalendarDays size={16} className="shrink-0 text-orange-300" /><span className="truncate">{parsed ? `${parsed.getDate()} ${months[parsed.getMonth()].slice(0, 3)} ${parsed.getFullYear()}` : placeholder ?? "Select date"}</span>
    </button>
    {open && <div className="fixed inset-0 z-[500] flex items-center justify-center bg-[#060d19]/85 p-4" onClick={close}>
      <div ref={dialog} role="dialog" aria-modal="true" aria-label={label ? `Choose ${label.toLowerCase()}` : "Choose date"} tabIndex={-1} onClick={event => event.stopPropagation()} onKeyDown={event => {
        if (event.key === "Escape") { event.stopPropagation(); close(); }
        if (event.key === "Tab") {
          const controls = [...event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), select')];
          const firstControl = controls[0]; const lastControl = controls[controls.length - 1];
          if (event.shiftKey && (document.activeElement === firstControl || document.activeElement === dialog.current)) { event.preventDefault(); lastControl?.focus(); }
          else if (!event.shiftKey && document.activeElement === lastControl) { event.preventDefault(); firstControl?.focus(); }
        }
      }} className="w-full max-w-sm rounded-2xl border border-white/15 bg-[#0D2545] p-4 text-white shadow-2xl outline-none">
        <div className="mb-4 flex items-center justify-between"><h2 className="text-sm font-bold">{label ?? "Select date"}</h2><button type="button" aria-label="Close calendar" onClick={close} className="rounded-lg p-2 text-slate-300"><X size={18} /></button></div>
        <div className="mb-4 flex items-center justify-between gap-2">
          <button type="button" aria-label="Previous month" onClick={() => moveMonth(-1)} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-400/10 text-teal-200"><ChevronLeft size={19} /></button>
          <div className="flex min-w-0 items-center gap-2"><select aria-label="Calendar month" value={viewMonth} onChange={event => setViewMonth(Number(event.target.value))} className="min-w-0 rounded-lg bg-[#132b49] p-2 text-sm font-bold">{months.map((month, index) => <option key={month} value={index}>{month}</option>)}</select><select aria-label="Calendar year" value={viewYear} onChange={event => setViewYear(Number(event.target.value))} className="rounded-lg bg-[#132b49] p-2 text-sm font-bold text-amber-200">{Array.from({ length: 101 }, (_, index) => Math.max(1, Math.min(viewYear, today.getFullYear()) - 50) + index).concat(viewYear).filter((year, index, values) => year <= 9999 && values.indexOf(year) === index).sort((left, right) => left - right).map(year => <option key={year}>{year}</option>)}</select></div>
          <button type="button" aria-label="Next month" onClick={() => moveMonth(1)} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-400/10 text-teal-200"><ChevronRight size={19} /></button>
        </div>
        <div className="grid grid-cols-7 gap-1" dir="ltr">
          {weekdays.map(day => <div key={day} className="flex h-8 min-w-0 items-center justify-center text-[11px] font-bold text-slate-300">{day}</div>)}
          {Array.from({ length: 42 }, (_, index) => {
            const day = index - firstWeekday + 1;
            if (day < 1 || day > daysInMonth) return <div key={`blank-${index}`} aria-hidden="true" className="h-10 min-w-0" />;
            const date = `${String(viewYear).padStart(4, "0")}-${String(viewMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
            const selected = date === draft;
            const isToday = day === today.getDate() && viewMonth === today.getMonth() && viewYear === today.getFullYear();
            return <button key={date} type="button" disabled={Boolean((min && date < min) || (max && date > max))} aria-label={`${day} ${months[viewMonth]} ${viewYear}`} aria-pressed={selected} aria-current={isToday ? "date" : undefined} onClick={() => setDraft(date)} className={`flex h-10 w-full min-w-0 items-center justify-center rounded-lg text-sm tabular-nums transition focus-visible:outline-2 focus-visible:outline-teal-300 disabled:cursor-not-allowed disabled:opacity-25 ${selected ? "bg-[#FF6B35] font-extrabold text-[#0A1628]" : isToday ? "border border-teal-300/60 bg-teal-300/10 font-bold text-teal-200" : "text-white hover:bg-white/10"}`}>{day}</button>;
          })}
        </div>
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/10 pt-3">
          <Button type="button" variant="ghost" onClick={() => setDraft("")}>Clear date</Button>
          <div className="flex gap-2">
            <Button type="button" variant="ghost" onClick={close}>Cancel</Button>
            <Button type="button" disabled={draft !== "" && !validDraft} onClick={() => { onChange(draft); close(); }}>OK</Button>
          </div>
        </div>
      </div>
    </div>}
  </div>;
}
