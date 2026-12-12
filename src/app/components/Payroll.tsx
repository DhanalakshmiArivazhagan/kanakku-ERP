import { useState } from "react";
import { ArrowLeft, Plus, Wallet } from "lucide-react";
import type { Trip, Vessel } from "./types";
import { getSession } from "../lib/db";

type Payment = { id: string; amount: number; date: string };
type Entry = { id: string; name: string; mode: "trip" | "daily" | "monthly"; tripId: string; period: string; gross: number; advance: number; payments: Payment[] };
const money = (amount: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(amount);
const today = () => new Date().toLocaleDateString("en-CA");
const inputClass = "w-full rounded-xl border border-white/15 bg-white/5 px-3 py-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-teal-400";
const paid = (entry: Entry) => entry.payments.reduce((total, payment) => total + payment.amount, 0);
const balance = (entry: Entry) => Math.max(0, Math.round((entry.gross - entry.advance - paid(entry)) * 100) / 100);

export function Payroll({ vessel, trips, onClose }: { vessel: Vessel; trips: Trip[]; onClose: () => void }) {
  const key = `kanaku_payroll_v1:${getSession()?.user_id ?? "local"}:${vessel.id}`;
  const [entries, setEntries] = useState<Entry[]>(() => {
    try { return JSON.parse(localStorage.getItem(key) ?? "[]"); } catch { return []; }
  });
  const [name, setName] = useState("");
  const [mode, setMode] = useState<Entry["mode"]>("trip");
  const [tripId, setTripId] = useState("");
  const [period, setPeriod] = useState(today());
  const [rate, setRate] = useState("");
  const [units, setUnits] = useState("1");
  const [advance, setAdvance] = useState("");
  const [error, setError] = useState("");
  const [paymentId, setPaymentId] = useState("");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentDate, setPaymentDate] = useState(today());
  const trip = trips.find(item => item.id === tripId);
  const gross = Math.round((mode === "trip" ? trip?.perWorkerShare ?? 0 : Number(rate) * Number(units)) * 100) / 100;
  const persist = (next: Entry[]) => {
    try { localStorage.setItem(key, JSON.stringify(next)); setEntries(next); setError(""); return true; }
    catch { setError("Storage failed. This change was not saved. Export or free device storage."); return false; }
  };
  const addEntry = (event: React.FormEvent) => {
    event.preventDefault();
    const deduction = Number(advance);
    if (!name.trim() || !period || !Number.isFinite(gross) || gross <= 0 || !Number.isFinite(deduction) || deduction < 0 || deduction > gross) { setError("Enter a name, valid period, positive earnings, and an advance no higher than earnings."); return; }
    if (mode !== "trip" && (!Number.isInteger(Number(units)) || Number(units) < 1)) { setError("Days or months must be a positive whole number."); return; }
    if (mode === "trip" && (!trip || entries.filter(item => item.tripId === tripId).length >= trip.workers)) { setError("Select a trip with an unallocated worker share."); return; }
    if (entries.some(item => item.name.trim().toLowerCase() === name.trim().toLowerCase() && (mode === "trip" ? item.tripId === tripId : item.mode === mode && item.period === period))) { setError("This worker already has an entry for this trip or wage period."); return; }
    if (persist([...entries, { id: crypto.randomUUID(), name: name.trim(), mode, tripId: mode === "trip" ? tripId : "", period: mode === "trip" ? trip!.endDate : period, gross, advance: deduction, payments: [] }])) { setName(""); setAdvance(""); }
  };
  const recordPayment = (event: React.FormEvent, entry: Entry) => {
    event.preventDefault();
    const amount = Math.round(Number(paymentAmount) * 100) / 100;
    if (!Number.isFinite(amount) || amount <= 0 || amount > balance(entry) || !paymentDate) { setError("Enter a payment date and an amount within the outstanding balance."); return; }
    if (persist(entries.map(item => item.id === entry.id ? { ...item, payments: [...item.payments, { id: crypto.randomUUID(), amount, date: paymentDate }] } : item))) { setPaymentId(""); setPaymentAmount(""); }
  };
  return <section className="flex h-full flex-col bg-[#0A1628] text-[#f0f5fa]">
    <header className="flex items-center gap-3 border-b border-white/10 px-5 py-4"><button onClick={onClose} aria-label="Back" className="rounded-full bg-white/5 p-2"><ArrowLeft size={20} /></button><div><p className="text-xs uppercase tracking-widest text-teal-300">Crew settlements</p><h1 className="text-xl font-extrabold">Payroll</h1></div><Wallet className="ml-auto text-[#FF6B35]" /></header>
    <div className="flex-1 space-y-5 overflow-y-auto p-5">
      <div className="rounded-2xl border border-teal-300/20 bg-teal-950/40 p-5"><p className="text-sm text-teal-100">Outstanding crew payments</p><p className="mt-2 text-3xl font-extrabold tabular-nums">{money(entries.reduce((total, entry) => total + balance(entry), 0))}</p><p className="mt-2 text-xs text-slate-300">{entries.length} earnings records · {vessel.displayName}</p></div>
      <p className="text-xs leading-relaxed text-amber-200">Saved on this browser only, not backed up to Supabase. Clearing browser data removes payroll records.</p>
      <form onSubmit={addEntry} className="space-y-3 rounded-2xl border border-white/10 bg-[#0D1E35] p-4">
        <h2 className="font-bold">Add crew earnings</h2>
        <label className="block text-sm">Worker name<input required value={name} onChange={event => setName(event.target.value)} className={inputClass} placeholder="Enter crew member's name" /></label>
        <label className="block text-sm">Earnings basis<select value={mode} onChange={event => setMode(event.target.value as Entry["mode"])} className={inputClass}><option className="bg-slate-900" value="trip">Trip share</option><option className="bg-slate-900" value="daily">Daily wage</option><option className="bg-slate-900" value="monthly">Monthly salary</option></select></label>
        {mode === "trip" ? <label className="block text-sm">Completed trip<select required value={tripId} onChange={event => setTripId(event.target.value)} className={inputClass}><option className="bg-slate-900" value="">Select a trip</option>{trips.map(item => <option className="bg-slate-900" key={item.id} value={item.id}>{item.startDate} — {money(item.perWorkerShare)} / worker</option>)}</select></label> : <><label className="block text-sm">Period starts<input required type="date" value={period} onChange={event => setPeriod(event.target.value)} className={inputClass} /></label><div className="grid grid-cols-2 gap-3"><label className="text-sm">Rate (₹)<input required type="number" min="0.01" step="0.01" value={rate} onChange={event => setRate(event.target.value)} className={inputClass} /></label><label className="text-sm">{mode === "daily" ? "Days" : "Months"}<input required type="number" min="1" step="1" value={units} onChange={event => setUnits(event.target.value)} className={inputClass} /></label></div></>}
        <label className="block text-sm">Advance already paid (₹)<input type="number" min="0" step="0.01" value={advance} onChange={event => setAdvance(event.target.value)} className={inputClass} placeholder="0" /></label>
        <div className="flex justify-between text-sm"><span className="text-slate-300">Gross earnings</span><strong className="tabular-nums text-teal-300">{money(Number.isFinite(gross) ? gross : 0)}</strong></div>
        <p className="text-xs leading-relaxed text-slate-300">Trip shares use the saved BOAT / VALLAM calculation and are not deducted again. Fixed wages are separate payroll records; they do not change trip profit. Choose one basis per worker for the same work.</p>
        <button className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF6B35] py-3 font-bold text-[#0A1628]"><Plus size={17} />Save earnings</button>
      </form>
      {error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-950/40 p-3 text-sm text-red-200">{error}</p>}
      <h2 className="font-bold">Payment ledger</h2>
      {!entries.length && <p className="py-6 text-center text-sm text-slate-300">No payroll yet. Add your first crew earnings above.</p>}
      {[...entries].reverse().map(entry => <article key={entry.id} className="space-y-3 rounded-2xl border border-white/10 bg-[#0D1E35] p-4"><div className="flex items-start justify-between gap-3"><div><h3 className="font-bold">{entry.name}</h3><p className="text-xs text-slate-300">{entry.mode === "trip" ? "Trip share" : entry.mode === "daily" ? "Daily wage" : "Monthly salary"} · {entry.period}</p></div><span className="rounded-full bg-white/10 px-2 py-1 text-xs text-teal-200">{balance(entry) === 0 ? "Paid" : paid(entry) + entry.advance > 0 ? "Partial" : "Unpaid"}</span></div><dl className="grid grid-cols-2 gap-2 text-sm"><dt className="text-slate-300">Gross / advance</dt><dd className="text-right tabular-nums">{money(entry.gross)} / {money(entry.advance)}</dd><dt className="text-slate-300">Payments recorded</dt><dd className="text-right tabular-nums">{money(paid(entry))}</dd><dt>Still payable</dt><dd className="text-right font-bold tabular-nums text-teal-300">{money(balance(entry))}</dd></dl>
        {entry.payments.map(payment => <p key={payment.id} className="border-t border-white/5 pt-2 text-xs text-slate-300">{payment.date} · Paid {money(payment.amount)}</p>)}
        {balance(entry) > 0 && (paymentId === entry.id ? <form onSubmit={event => recordPayment(event, entry)} className="space-y-2"><label className="block text-sm">Payment amount (₹)<input required type="number" min="0.01" max={balance(entry)} step="0.01" value={paymentAmount} onChange={event => setPaymentAmount(event.target.value)} className={inputClass} /></label><label className="block text-sm">Payment date<input required type="date" value={paymentDate} onChange={event => setPaymentDate(event.target.value)} className={inputClass} /></label><div className="flex gap-3"><button className="rounded-xl bg-teal-300 px-4 py-2 text-sm text-slate-950">Confirm payment</button><button type="button" onClick={() => setPaymentId("")} className="text-sm text-slate-300">Cancel</button></div></form> : <button onClick={() => { setPaymentId(entry.id); setPaymentAmount(String(balance(entry))); }} className="w-full rounded-xl border border-teal-300/30 py-2 text-sm text-teal-200">Record payment</button>)}
      </article>)}
    </div>
  </section>;
}
