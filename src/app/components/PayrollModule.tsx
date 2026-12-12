import { BrandLogo } from "./BrandLogo";
import { DatePickerInput } from "./DatePicker";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, ChevronRight, Clock3, Download, Landmark, Plus, ShieldCheck, Users, Wallet, X } from "lucide-react";
import type { Trip, Vessel } from "./types";
import { Payroll as LegacyPayroll } from "./Payroll";
import { getSession } from "../lib/db";
import { readCrewStore } from "../lib/crew";
import { withSampleBankDetails, withSampleCrewNames } from "../lib/crewSamples";
import { Button } from "./ui/button";
import { SalaryMultipliers } from "./SalaryMultipliers";
import { BETA_DAILY_RATE, betaTripsForSalary, breakdown, currency, currentMonth, downloadReceipt, emptyStore, logAction, matchingCrew, maskedUpi, payable, remaining, round, type Crew, type PayrollStore, type Salary, type Transfer } from "../lib/payroll";

const field = "w-full rounded-xl border border-white/15 bg-[#13263e] px-3 py-3 text-sm text-white outline-none focus:ring-2 focus:ring-teal-300";
const primary = "flex items-center justify-center gap-2 rounded-xl bg-[#FF6B35] px-4 py-3 text-sm font-extrabold text-[#081525] transition hover:bg-orange-300 disabled:cursor-not-allowed disabled:opacity-40";
const secondary = "rounded-xl border border-white/15 px-3 py-2 text-sm font-bold text-slate-200 hover:bg-white/5 disabled:opacity-40";
const panel = "rounded-2xl border border-white/10 bg-[#0D1E35] p-4";
const blankCrew = (): Crew => ({ id: crypto.randomUUID(), name: "", role: "Fisherman", holder: "", bank: "", last4: "", ifsc: "", upi: "", verified: false });
const blankSalary = (crewId: string, month: string, trips: Trip[] = []): Salary => {
  const attended = trips.filter(trip => trip.endDate.slice(0, 7) === month && trip.crewMembers?.some(member => member.id === crewId)).map(trip => trip.id);
  return { id: crypto.randomUUID(), crewId, month, mode: "share", rate: 0, days: 1, percentage: 0, tripIds: attended, extra: 0, bonus: 0, advance: 0, deduction: 0, demoTrip: 0, salaryMultiplier: 1, betaAmount: 0, betaMultiplier: 1, betaMode: "per-day", betaTripIds: attended };
};
function Badge({ status }: { status: string }) { return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-bold ${status === "Success" || status === "Paid" ? "bg-teal-300/10 text-teal-200" : status === "Failed" ? "bg-red-400/10 text-red-200" : "bg-amber-300/10 text-amber-200"}`}>{status === "Success" || status === "Paid" ? <Check size={11} /> : <Clock3 size={11} />}{status}</span>; }

export function PayrollModule({ vessel, trips, onClose }: { vessel: Vessel; trips: Trip[]; onClose: () => void }) {
  const storageKey = `kanaku_payroll_v2:${getSession()?.user_id ?? "local"}:${vessel.id}`;
  const [store, setStore] = useState<PayrollStore>(() => { try { return readCrewStore(vessel.id); } catch { return emptyStore(); } });
  const latest = useRef(store);
  const busy = useRef(false);
  const [month, setMonth] = useState(currentMonth());
  const [tab, setTab] = useState<"crew" | "history" | "audit">("crew");
  const [selected, setSelected] = useState<string[]>([]);
  const [crewSearch, setCrewSearch] = useState("");
  const [error, setError] = useState("");
  const [bankNotice, setBankNotice] = useState("");
  const [editor, setEditor] = useState<{ crew: Crew; salary: Salary } | null>(null);
  const [review, setReview] = useState<string[] | null>(null);
  const [step, setStep] = useState<"review" | "confirm" | "status">("review");
  const [method, setMethod] = useState<"Bank" | "UPI">("Bank");
  const [outcome, setOutcome] = useState<"Success" | "Failed" | "Pending">("Success");
  const [confirmed, setConfirmed] = useState(false);
  const [batch, setBatch] = useState<string[]>([]);
  const [receipt, setReceipt] = useState<Transfer | null>(null);
  const [downloadingReceipt, setDownloadingReceipt] = useState(false);
  const [historyCrew, setHistoryCrew] = useState("");
  const [historyStatus, setHistoryStatus] = useState("");
  const [historyMonth, setHistoryMonth] = useState("");
  const [historyBoat, setHistoryBoat] = useState("");
  const [legacy, setLegacy] = useState(false);
  const commit = (next: PayrollStore) => { try { localStorage.setItem(storageKey, JSON.stringify(next)); latest.current = next; setStore(next); setError(""); return true; } catch { setError("Device storage is unavailable. Changes were not saved; no payment initiated."); return false; } };
  useEffect(() => {
    const reload = () => {
      try {
        const next = readCrewStore(vessel.id);
        latest.current = next;
        setStore(next);
      } catch { setError("Saved crew could not be read. Existing data was not overwritten; do not clear browser data."); }
    };
    const changed = (event: StorageEvent) => { if (event.key === storageKey || event.key === null) reload(); };
    reload();
    window.addEventListener("focus", reload);
    window.addEventListener("storage", changed);
    return () => {
      window.removeEventListener("focus", reload);
      window.removeEventListener("storage", changed);
    };
  }, [vessel.id, storageKey]);
  useEffect(() => {
    const timer = setInterval(() => {
      const current = latest.current;
      if (current.transfers.some(item => item.status === "Processing" && Date.now() - Date.parse(item.date) >= 1600)) {
        const transfers = current.transfers.map(item => item.status === "Processing" && Date.now() - Date.parse(item.date) >= 1600 ? { ...item, status: item.outcome } : item);
        commit(logAction({ ...current, transfers }, "Sandbox provider returned transfer results."));
      }
    }, 800);
    return () => clearInterval(timer);
  }, []);
  const salaries = store.salaries.filter(item => item.month === month);
  const monthTransfers = store.transfers.filter(item => item.month === month);
  const monthTotal = round(salaries.reduce((total, item) => total + breakdown(item, trips).net, 0));
  const monthPaid = round(salaries.reduce((total, item) => total + breakdown(item, trips).net - remaining(item, store, trips), 0));
  const pendingTotal = round(store.crew.reduce((total, crew) => total + payable(crew.id, month, store, trips, false), 0));
  const activeReview = (review ?? []).map(id => store.crew.find(item => item.id === id)!).filter(Boolean);
  const reviewTotal = round(activeReview.reduce((total, crew) => total + payable(crew.id, month, store, trips), 0));
  const canPay = (crew: Crew) => payable(crew.id, month, store, trips) > 0 && crew.verified;
  const openReview = (ids: string[]) => { setReview(ids); setStep("review"); setConfirmed(false); setError(""); setBatch([]); };
  const loadDemo = () => {
    const next = withSampleCrewNames(latest.current);
    if (next !== latest.current) commit(logAction(next, "Prepared 20 fictional sample crew names with sandbox bank profiles, preserving existing details. Demo verification only; no salaries or payments were added."));
  };
  const applySampleBanks = () => {
    try {
      const current = readCrewStore(vessel.id);
      const next = withSampleBankDetails(current, true);
      const ready = next.crew.filter(member => member.bank === "KANAKU Demo Bank (Sandbox)").length;
      const changed = next.crew.filter(member => current.crew.find(original => original.id === member.id) !== member).length;
      if (next === current) {
        latest.current = current; setStore(current); setError("");
      } else if (!commit(logAction(next, `Owner applied fictional sandbox bank details to ${changed} matching sample employees. Existing details preserved; demo verification only.`))) return;
      setBankNotice(`${ready} sample bank profiles ready. ${changed} updated by this action. Existing or partially edited bank details were left unchanged. No real bank verification or payment occurred.`);
    } catch {
      setError("Sample bank details could not be saved. Existing records were not overwritten; do not clear browser data.");
    }
  };
  const saveCrew = (event: React.FormEvent) => {
    event.preventDefault(); if (!editor) return;
    const { crew, salary } = editor;
    if (!crew.name.trim() || !crew.holder.trim() || !crew.bank.trim() || !/^\d{4}$/.test(crew.last4) || !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(crew.ifsc) || (crew.upi && !/^[\w.\-]+@[\w.\-]+$/.test(crew.upi))) { setError("Enter valid demo bank details, four account digits, IFSC, and optional UPI ID."); return; }
    if (store.crew.some(item => item.id !== crew.id && item.name.trim().toLowerCase() === crew.name.trim().toLowerCase())) { setError("A crew member with this name already exists."); return; }
    const savedSalary = latest.current.salaries.find(item => item.id === salary.id);
    if (savedSalary?.frozen !== undefined || latest.current.transfers.some(item => item.allocations.some(allocation => allocation.salaryId === salary.id))) { setError("This salary is locked by a payment attempt. Its amounts and multipliers cannot be changed."); return; }
    if ([salary.rate, salary.extra, salary.bonus, salary.advance, salary.deduction, salary.percentage, salary.days, salary.betaAmount ?? 0].some(value => !Number.isFinite(value) || value < 0) || salary.percentage > 100 || salary.days < 1 || !Number.isInteger(salary.days) || ![1, 2].includes(salary.salaryMultiplier ?? 1) || ![1, 2].includes(salary.betaMultiplier ?? 1)) { setError("Use non-negative amounts, 1× or 2× multipliers, a percentage up to 100, and positive whole days."); return; }
    if (salary.betaMode === "per-day") {
      const eligibleIds = new Set(betaTripsForSalary(salary, trips).map(trip => trip.id));
      if ((salary.betaTripIds ?? []).some(id => !eligibleIds.has(id))) {
        setError("A BETA trip is missing, outside this payroll month, has an invalid duration, or the employee was on leave. Uncheck it before saving."); return;
      }
    }
    for (const tripId of salary.tripIds) {
      const trip = trips.find(item => item.id === tripId); if (!trip) continue;
      if (trip.crewMembers && !trip.crewMembers.some(member => member.id === crew.id)) { setError("This crew member was on leave for a selected trip. Uncheck that trip in salary assignments."); return; }
      const others = store.salaries.filter(item => item.id !== salary.id && item.tripIds.includes(tripId));
      const assigned = others.reduce((total, item) => total + (item.percentage || 100 / Math.max(1, trip.workers)), 0) + (salary.percentage || 100 / Math.max(1, trip.workers));
      if (others.length >= trip.workers || (vessel.category === "BOAT" && assigned > 100.001)) { setError("Trip crew allocation exceeds the worker count or crew profit pool. Adjust assignments or share percentages."); return; }
    }
    const next = { ...store, crew: [...store.crew.filter(item => item.id !== crew.id), crew], salaries: [...store.salaries.filter(item => item.id !== salary.id), salary] };
    const betaRule = salary.betaMode === "per-day" ? `${breakdown(salary, trips).betaDays} sea days at ₹${BETA_DAILY_RATE}/day; trips ${(salary.betaTripIds ?? []).join(", ") || "none"}` : "Legacy manual allowance";
    if (commit(logAction(next, `Saved ${crew.name}'s ${month} salary and demo beneficiary details. Salary ${savedSalary?.salaryMultiplier ?? 1}× → ${salary.salaryMultiplier ?? 1}×; BETA ${savedSalary ? currency(breakdown(savedSalary, trips).beta) : currency(0)} → ${currency(breakdown(salary, trips).beta)} at ${salary.betaMultiplier ?? 1}×. ${betaRule}.`))) setEditor(null);
  };
  const initiate = () => {
    if (busy.current || !confirmed || !review || reviewTotal <= 0) return;
    busy.current = true;
    const current = latest.current;
    const beneficiaries = review.map(id => current.crew.find(item => item.id === id)).filter((item): item is Crew => Boolean(item));
    if (beneficiaries.some(crew => !crew.verified || (method === "UPI" && !crew.upi) || payable(crew.id, month, current, trips) <= 0)) { setError("A beneficiary is unverified, missing UPI details, or has no available balance."); busy.current = false; return; }
    const date = new Date().toISOString();
    const newTransfers: Transfer[] = beneficiaries.map(crew => {
      const allocations = current.salaries.filter(item => item.crewId === crew.id && item.month <= month).sort((left, right) => left.month.localeCompare(right.month)).map(item => ({ salaryId: item.id, amount: remaining(item, current, trips, true) })).filter(item => item.amount > 0);
      const salary = current.salaries.find(item => item.crewId === crew.id && item.month === month);
      const detail = salary ? breakdown(salary, trips) : { basic: 0, trip: 0, salaryTopUp: 0, beta: 0, betaDays: 0, net: 0 };
      return { id: `SBX-${crypto.randomUUID()}`, crewId: crew.id, name: crew.name, boat: vessel.displayName, month, date, method, destination: method === "Bank" ? `${crew.bank} · •••• ${crew.last4} · ${crew.ifsc}` : crew.upi.replace(/.(?=.*@)/g, "•"), amount: round(allocations.reduce((total, item) => total + item.amount, 0)), status: "Processing", outcome, allocations, breakdown: [{ label: "Basic salary", amount: detail.basic }, { label: "Trip earnings", amount: detail.trip }, { label: `Salary top-up (${salary?.salaryMultiplier ?? 1}× salary)`, amount: detail.salaryTopUp }, { label: salary?.betaMode === "per-day" ? `BETA: ${detail.betaDays} sea days × ₹${BETA_DAILY_RATE} × ${salary.betaMultiplier ?? 1}` : `Manual BETA (${salary?.betaMultiplier ?? 1}×)`, amount: detail.beta }, { label: "Overtime / extra", amount: salary?.extra ?? 0 }, { label: "Bonus", amount: salary?.bonus ?? 0 }, { label: "Advance", amount: -(salary?.advance ?? 0) }, { label: "Deductions", amount: -(salary?.deduction ?? 0) }, { label: "Previous pending", amount: payable(crew.id, month, current, trips) - (salary ? remaining(salary, current, trips, true) : 0) }, { label: "Current-period already paid / reserved", amount: salary ? -(detail.net - remaining(salary, current, trips, true)) : 0 }] };
    });
    const affected = new Set(newTransfers.flatMap(item => item.allocations.map(allocation => allocation.salaryId)));
    const next = logAction({ ...current, salaries: current.salaries.map(item => { const detail = breakdown(item, trips); return affected.has(item.id) ? { ...item, frozen: detail.net, frozenBasic: detail.basic, frozenTrip: detail.trip, frozenSalaryTopUp: detail.salaryTopUp, frozenBeta: detail.beta, frozenBetaDays: detail.betaDays } : item; }), transfers: [...newTransfers, ...current.transfers] }, `Owner confirmed ${method} sandbox batch: ${newTransfers.length} transfers, ${currency(newTransfers.reduce((total, item) => total + item.amount, 0))}.`);
    if (commit(next)) { setBatch(newTransfers.map(item => item.id)); setStep("status"); setSelected([]); }
    busy.current = false;
  };
  const resolvePending = (transfer: Transfer, status: "Success" | "Failed") => commit(logAction({ ...store, transfers: store.transfers.map(item => item.id === transfer.id && item.status === "Pending" ? { ...item, status } : item) }, `Sandbox reconciliation: ${transfer.id} → ${status}.`));
  if (legacy) return <LegacyPayroll vessel={vessel} trips={trips} onClose={() => setLegacy(false)} />;
  return <section className="dark flex h-full flex-col bg-background text-foreground">
    <header className="flex items-center gap-3 border-b border-white/10 bg-[#0D2545] px-5 py-4"><button onClick={onClose} className="rounded-full bg-white/5 p-2" aria-label="Close payroll"><ArrowLeft size={19} /></button><div className="flex-1"><p className="text-[10px] uppercase tracking-[0.2em] text-teal-200">KANAKU / CREW</p><h1 className="text-xl font-extrabold">Payroll</h1></div><span className="rounded-md border border-amber-200/30 px-2 py-1 text-[10px] font-bold text-amber-200">SANDBOX</span></header>
    <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
      <div className="flex items-center justify-between"><div><p className="text-xs text-slate-300">{vessel.category} · {vessel.displayName}</p><h2 className="text-lg font-extrabold">A fair day's earnings.</h2></div><Wallet className="text-teal-300" size={24} /></div>
      <label className="block text-xs text-slate-300">Payroll month<input type="month" value={month} onChange={event => { if (event.target.value) { setMonth(event.target.value); setSelected([]); } }} className={`${field} mt-1`} /></label>
      <div className="rounded-2xl bg-[#123b40] p-5"><p className="text-xs text-teal-100">Pending salary · includes previous balances</p><p className="mt-1 text-3xl font-extrabold tabular-nums">{currency(pendingTotal)}</p><div className="mt-4 flex justify-between border-t border-teal-100/15 pt-3 text-xs"><span className="text-teal-100">Current month payroll</span><strong>{currency(monthTotal)}</strong></div></div>
      <div className="grid grid-cols-2 gap-2">{[["Crew members", store.crew.length], ["Paid this month", currency(monthPaid)], ["Failed transfers", monthTransfers.filter(item => item.status === "Failed").length], ["Advances + deductions", currency(salaries.reduce((total, item) => total + item.advance + item.deduction, 0))]].map(([label, value]) => <div key={label} className={panel}><p className="text-[11px] text-slate-300">{label}</p><p className="mt-1 text-lg font-extrabold tabular-nums">{value}</p></div>)}</div>
      <DatePickerInput label="Upcoming payment date" value={store.payDate} onChange={value => commit(logAction({ ...store, payDate: value }, "Updated upcoming payroll date."))} />
      <p className="flex gap-2 text-[11px] leading-relaxed text-slate-300"><ShieldCheck size={16} className="shrink-0 text-teal-300" />No real money moves. Demo bank details only. Records and audit are stored on this browser, not cloud-backed or tamper-proof.</p>
      <div className="flex border-b border-white/10">{([['crew', 'Crew payroll'], ['history', 'History'], ['audit', 'Audit']] as const).map(([value, label]) => <button key={value} onClick={() => setTab(value)} className={`flex-1 border-b-2 py-3 text-xs font-bold ${tab === value ? "border-[#FF6B35] text-orange-300" : "border-transparent text-slate-300"}`}>{label}</button>)}</div>
      {error && <div role="alert" className="rounded-xl border border-red-300/30 bg-red-950/40 p-3 text-xs text-red-200">{error}</div>}
      {tab === "crew" && <>
        <div className="space-y-2 rounded-xl border border-teal-300/20 p-3"><Button type="button" variant="secondary" onClick={applySampleBanks}>Apply sample bank details</Button><p className="text-xs text-slate-300">Fills empty bank profiles for the 20 sample names only, including older sample records. Does not replace existing details or create salaries/payments.</p>{bankNotice && <p role="status" className="text-xs text-teal-200">{bankNotice}</p>}</div>
        <div className="flex items-center justify-between"><h2 className="flex items-center gap-2 text-base font-bold"><Users size={17} />Your crew</h2><button onClick={() => { const crew = blankCrew(); setEditor({ crew, salary: blankSalary(crew.id, month) }); }} className={secondary}><Plus size={14} className="mr-1 inline" />Add crew</button></div>
        {!store.crew.length && <div className={`${panel} space-y-3 py-7 text-center`}><Landmark className="mx-auto text-teal-300" size={30} /><h3 className="font-bold">Ready for payday?</h3><p className="text-xs leading-relaxed text-slate-300">Add your crew or explore with 20 fictional employees and sandbox bank details. No salaries or payments are generated; existing records are preserved.</p><button onClick={loadDemo} className={`${primary} mx-auto`}>Add 20 sample names<ArrowRight size={15} /></button></div>}
        {store.crew.length > 0 && <label className="block text-xs text-slate-300">Search saved crew<input type="search" autoComplete="off" value={crewSearch} onChange={event => setCrewSearch(event.target.value)} placeholder="Type any part of a saved name…" className={`${field} mt-1`} /></label>}
        {crewSearch && !matchingCrew(store.crew, crewSearch).length && <p role="status" className="text-xs text-slate-300">No matching saved crew. Clear the search or add a new member.</p>}
        {matchingCrew(store.crew, crewSearch).map(crew => {
          const salary = salaries.find(item => item.crewId === crew.id);
          const detail = salary ? breakdown(salary, trips) : { basic: 0, trip: 0, salaryTopUp: 0, beta: 0, betaDays: 0, net: 0 };
          const due = payable(crew.id, month, store, trips, false);
          const reserved = round(due - payable(crew.id, month, store, trips));
          const status = reserved > 0 ? "Pending" : due === 0 && salary ? "Paid" : store.transfers.some(item => item.crewId === crew.id && item.month === month && item.status === "Failed") ? "Failed" : "Unpaid";
          const locked = salary && (salary.frozen !== undefined || store.transfers.some(item => item.allocations.some(allocation => allocation.salaryId === salary.id)));
          return <article key={crew.id} className={`${panel} space-y-3`}><div className="flex items-start gap-3"><input aria-label={`Select ${crew.name}`} type="checkbox" checked={selected.includes(crew.id)} disabled={!canPay(crew)} onChange={event => setSelected(event.target.checked ? [...selected, crew.id] : selected.filter(id => id !== crew.id))} className="mt-1 h-4 w-4 accent-teal-300" /><div className="flex-1"><h3 className="font-extrabold">{crew.name}</h3><p className="text-[11px] text-slate-300">{crew.role} · {vessel.displayName}</p></div><Badge status={status} /></div>
            <div className="flex justify-between text-xs"><span className="text-slate-300">{salary ? ({ share: "Trip share", monthly: "Fixed monthly", daily: "Daily wage", hybrid: "Fixed + trip share" })[salary.mode] : "No salary set"}</span><span className="text-teal-200">{salary?.mode === "share" ? salary.percentage ? `${salary.percentage}% of crew pool` : "Equal worker share" : currency(salary?.rate ?? 0)}</span></div>
            <dl className="grid grid-cols-2 gap-y-2 text-xs">{[["Basic salary", detail.basic], ["Trip earnings", detail.trip], ["Salary 2× top-up", detail.salaryTopUp], [salary?.betaMode === "per-day" ? `BETA · ${detail.betaDays} days × ₹${BETA_DAILY_RATE} × ${salary.betaMultiplier ?? 1}` : "Manual employee BETA", detail.beta], ["Overtime / extra", salary?.extra ?? 0], ["Bonus", salary?.bonus ?? 0], ["Advance taken", -(salary?.advance ?? 0)], ["Other deductions", -(salary?.deduction ?? 0)], ["Previous pending", round(due - (salary ? remaining(salary, store, trips) : 0))]].map(([label, value]) => <div key={label} className="contents"><dt className="text-slate-300">{label}</dt><dd className="text-right tabular-nums">{currency(Number(value))}</dd></div>)}</dl>
            <div className="flex justify-between border-t border-white/10 pt-3"><span className="text-sm font-bold">Net payable</span><strong className="text-lg tabular-nums text-teal-200">{currency(due)}</strong></div>
            {reserved > 0 && <p className="text-xs text-amber-200">{currency(reserved)} reserved for a pending transfer.</p>}
            <p className="text-[11px] text-slate-300">{crew.bank || "Bank not added"} · •••• {crew.last4 || "----"} · {crew.verified ? "Demo verified" : "Unverified"}</p>
            {crew.bank && <p className="text-[11px] leading-relaxed text-slate-300">Holder: {crew.holder || crew.name}<br />IFSC: {crew.ifsc || "Not added"}{crew.upi && <><br />UPI: {maskedUpi(crew.upi)}</>}</p>}
            <div className="flex gap-2"><button disabled={!canPay(crew)} onClick={() => openReview([crew.id])} className={`${primary} flex-1`}>Pay Now<ChevronRight size={14} /></button><button disabled={Boolean(locked)} onClick={() => setEditor({ crew: { ...crew }, salary: salary ? { ...salary, tripIds: [...salary.tripIds] } : blankSalary(crew.id, month, trips) })} className={secondary}>{locked ? "Locked" : "Set salary"}</button></div>
          </article>;
        })}
        {store.crew.length > 0 && <div className="sticky bottom-0 space-y-2 rounded-2xl border border-teal-300/20 bg-[#0D2545] p-3 shadow-xl"><button disabled={!store.crew.some(canPay)} onClick={() => openReview(selected.length ? selected : store.crew.filter(canPay).map(item => item.id))} className={`${primary} w-full`}>{selected.length ? `Review ${selected.length} selected` : "Pay All eligible crew"}<ArrowRight size={16} /></button><p className="text-center text-[10px] text-slate-300">Review first. Nothing is transferred without confirmation.</p></div>}
        <button onClick={() => setLegacy(true)} className="text-xs text-slate-300 underline underline-offset-4">Open earlier payroll ledger</button>
      </>}
      {tab === "history" && <><h2 className="text-base font-bold">Payment history</h2><div className="grid grid-cols-2 gap-2"><select aria-label="Filter by boat" value={historyBoat} onChange={event => setHistoryBoat(event.target.value)} className={field}><option value="">All boats in this ledger</option><option>{vessel.displayName}</option></select><select aria-label="Filter by crew" value={historyCrew} onChange={event => setHistoryCrew(event.target.value)} className={field}><option value="">All crew</option>{store.crew.map(crew => <option key={crew.id} value={crew.id}>{crew.name}</option>)}</select><input aria-label="Filter payroll month" type="month" value={historyMonth} onChange={event => setHistoryMonth(event.target.value)} className={field} /><select aria-label="Filter payment status" value={historyStatus} onChange={event => setHistoryStatus(event.target.value)} className={field}><option value="">All statuses</option>{["Processing", "Success", "Failed", "Pending"].map(status => <option key={status}>{status}</option>)}</select></div><button onClick={() => { setHistoryMonth(""); setHistoryStatus(""); setHistoryCrew(""); setHistoryBoat(""); }} className="text-xs text-teal-200">Clear filters</button>{store.transfers.filter(item => (!historyCrew || item.crewId === historyCrew) && (!historyStatus || item.status === historyStatus) && (!historyMonth || item.month === historyMonth) && (!historyBoat || item.boat === historyBoat)).map(transfer => <div key={transfer.id} className={`${panel} space-y-2`}><div className="flex justify-between"><strong>{transfer.name}</strong><Badge status={transfer.status} /></div><p className="text-lg font-extrabold tabular-nums">{currency(transfer.amount)}</p><p className="text-[11px] text-slate-300">{transfer.boat} · {transfer.month} · {transfer.method}<br />{new Date(transfer.date).toLocaleString()}</p><p className="break-all text-[10px] text-slate-400">{transfer.id}</p><button onClick={() => setReceipt(transfer)} className="text-xs font-bold text-teal-200">View receipt / status →</button>{transfer.status === "Pending" && <div className="flex gap-2"><button onClick={() => resolvePending(transfer, "Success")} className={secondary}>Simulate success</button><button onClick={() => resolvePending(transfer, "Failed")} className={secondary}>Simulate failure</button></div>}</div>)}{!store.transfers.length && <p className="py-8 text-center text-sm text-slate-300">No sandbox transfers yet.</p>}</>}
      {tab === "audit" && <><h2 className="text-base font-bold">Owner activity trail</h2><p className="text-xs text-slate-300">Demo audit only. Production requires server-side, append-only records.</p>{store.audit.map(item => <div key={item.id} className="border-l border-teal-300/30 pl-3"><p className="text-xs">{item.action}</p><p className="mt-1 text-[10px] text-slate-400">{new Date(item.date).toLocaleString()}</p></div>)}</>}
    </div>
    {editor && <div className="absolute inset-0 z-20 flex flex-col bg-[#0A1628]"><header className="flex items-center justify-between border-b border-white/10 p-5"><h2 className="font-extrabold">Crew & salary · {month}</h2><button aria-label="Close editor" onClick={() => { setEditor(null); setError(""); }}><X size={20} /></button></header><form onSubmit={saveCrew} className="space-y-4 overflow-y-auto p-5"><p className="rounded-xl bg-amber-300/10 p-3 text-xs text-amber-100">Sandbox beneficiary. Do not enter real bank details. We keep only four demo account digits.</p>{([['name', 'Crew name'], ['role', 'Role'], ['holder', 'Account holder name'], ['bank', 'Bank name'], ['last4', 'Account number · last 4 demo digits'], ['ifsc', 'IFSC'], ['upi', 'UPI ID (optional)']] as const).map(([key, label]) => <label key={key} className="block text-xs text-slate-300">{label}<input required={key !== "upi"} maxLength={key === "last4" ? 4 : key === "ifsc" ? 11 : 80} value={editor.crew[key]} onChange={event => setEditor({ ...editor, crew: { ...editor.crew, [key]: key === "ifsc" ? event.target.value.toUpperCase() : event.target.value } })} className={`${field} mt-1`} /></label>)}<label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={editor.crew.verified} onChange={event => setEditor({ ...editor, crew: { ...editor.crew, verified: event.target.checked } })} />Mark demo bank details verified (not real verification)</label><label className="block text-xs text-slate-300">Salary type<select value={editor.salary.mode} onChange={event => setEditor({ ...editor, salary: { ...editor.salary, mode: event.target.value as Salary["mode"], tripIds: [], demoTrip: 0 } })} className={`${field} mt-1`}><option value="share">Trip share only</option><option value="monthly">Fixed monthly salary</option><option value="daily">Daily wage</option><option value="hybrid">Fixed salary + trip share</option></select></label>
      {editor.salary.mode !== "share" && <label className="block text-xs text-slate-300">{editor.salary.mode === "daily" ? "Daily rate (₹)" : "Monthly fixed salary (₹)"}<input type="number" min="0" step="0.01" value={editor.salary.rate} onChange={event => setEditor({ ...editor, salary: { ...editor.salary, rate: Number(event.target.value) } })} className={field} /></label>}
      {editor.salary.mode === "daily" && <label className="block text-xs text-slate-300">Days worked<input type="number" min="1" step="1" value={editor.salary.days} onChange={event => setEditor({ ...editor, salary: { ...editor.salary, days: Number(event.target.value) } })} className={field} /></label>}
      {(editor.salary.mode === "share" || editor.salary.mode === "hybrid") && <div className="space-y-2">{vessel.category === "BOAT" && <label className="block text-xs text-slate-300">Percentage of crew pool (0 = equal worker share)<input type="number" min="0" max="100" step="0.01" value={editor.salary.percentage} onChange={event => setEditor({ ...editor, salary: { ...editor.salary, percentage: Number(event.target.value) } })} className={field} /></label>}<p className="text-xs text-slate-300">Assign trips for {month}. {vessel.category === "VALLAM" ? "One equal-value worker share, after vessel/engine/owner shares." : "Uses saved crew pool after owner percentage."}</p>{trips.filter(trip => trip.endDate.slice(0, 7) === month).map(trip => <label key={trip.id} className="flex gap-2 rounded-xl bg-white/5 p-3 text-xs"><input type="checkbox" checked={editor.salary.tripIds.includes(trip.id)} onChange={event => setEditor({ ...editor, salary: { ...editor.salary, tripIds: event.target.checked ? [...editor.salary.tripIds, trip.id] : editor.salary.tripIds.filter(id => id !== trip.id) } })} />Trip #{trip.tripNumber} · {trip.endDate} · {currency(trip.perWorkerShare)} / worker</label>)}{!trips.some(trip => trip.endDate.slice(0, 7) === month) && <p className="text-xs text-amber-200">No saved trips this month. Trip earnings will be zero.</p>}{editor.salary.demoTrip > 0 && <p className="text-xs text-amber-200">Includes fictional demo trip earnings: {currency(editor.salary.demoTrip)}</p>}</div>}
      <SalaryMultipliers salary={editor.salary} trips={trips} name={editor.crew.name} onChange={salary => setEditor({ ...editor, salary })} />
      <div className="grid grid-cols-2 gap-3">{([['extra', 'Overtime / extra'], ['bonus', 'Bonus'], ['advance', 'Advance taken'], ['deduction', 'Other deductions']] as const).map(([key, label]) => <label key={key} className="text-xs text-slate-300">{label} (₹)<input type="number" min="0" step="0.01" value={editor.salary[key]} onChange={event => setEditor({ ...editor, salary: { ...editor.salary, [key]: Number(event.target.value) } })} className={`${field} mt-1`} /></label>)}</div><p className="text-xs leading-relaxed text-slate-300">Previous unpaid salary carries forward automatically. Fuel, ice and agent expenses stay in trip accounting; equipment capital stays outside payroll. Payroll does not deduct crew trip shares again.</p><div className="flex justify-between rounded-xl bg-teal-300/10 p-4 text-sm"><span>Calculated current salary</span><strong>{currency(breakdown(editor.salary, trips).net)}</strong></div>{error && <p role="alert" className="text-xs text-red-200">{error}</p>}<button className={`${primary} w-full`}>Save crew & salary</button></form></div>}
    {review && <div className="absolute inset-0 z-30 flex flex-col bg-[#0A1628]"><header className="flex items-center justify-between border-b border-white/10 p-5"><div><p className="text-[10px] uppercase tracking-widest text-teal-200">Sandbox payroll</p><h2 className="text-lg font-extrabold">{step === "review" ? "Review salary" : step === "confirm" ? "Confirm & pay" : "Payment status"}</h2></div><button aria-label="Close payment review" onClick={() => { setReview(null); setError(""); }}><X size={20} /></button></header><div className="flex-1 space-y-4 overflow-y-auto p-5"><div className="flex justify-between text-[10px] text-slate-300"><span className="text-teal-200">01 Review</span><span className={step !== "review" ? "text-teal-200" : ""}>02 Confirm</span><span className={step === "status" ? "text-teal-200" : ""}>03 Status & receipt</span></div>
      {step !== "status" ? <><div className="rounded-2xl bg-[#123b40] p-5"><p className="text-xs text-teal-100">{activeReview.length} crew · {month} · {vessel.displayName}</p><p className="mt-2 text-3xl font-extrabold tabular-nums">{currency(reviewTotal)}</p><p className="mt-2 text-xs text-teal-100">No transfer fees in this sandbox.</p></div>{activeReview.map(crew => { const salary = salaries.find(item => item.crewId === crew.id); const detail = salary ? breakdown(salary, trips) : { basic: 0, trip: 0, salaryTopUp: 0, beta: 0, betaDays: 0, net: 0 }; return <div key={crew.id} className={`${panel} space-y-2`}><h3 className="font-bold">{crew.name}</h3><p className="text-xs text-slate-300">{crew.holder} · {crew.bank} · •••• {crew.last4}<br />IFSC {crew.ifsc} · {crew.verified ? "Demo verified" : "Unverified"}</p><dl className="grid grid-cols-2 gap-y-2 text-xs">{[["Basic", detail.basic], ["Trip earnings", detail.trip], ["Salary 2× top-up", detail.salaryTopUp], [salary?.betaMode === "per-day" ? `BETA · ${detail.betaDays} days × ₹${BETA_DAILY_RATE} × ${salary.betaMultiplier ?? 1}` : "Manual employee BETA", detail.beta], ["Extra + bonus", (salary?.extra ?? 0) + (salary?.bonus ?? 0)], ["Advance + deductions", -((salary?.advance ?? 0) + (salary?.deduction ?? 0))], ["Previously paid / reserved", salary ? -(detail.net - remaining(salary, store, trips, true)) : 0], ["Previous pending", payable(crew.id, month, store, trips) - (salary ? remaining(salary, store, trips, true) : 0)]].map(([label, value]) => <div className="contents" key={label}><dt className="text-slate-300">{label}</dt><dd className="text-right tabular-nums">{currency(Number(value))}</dd></div>)}</dl><div className="flex justify-between border-t border-white/10 pt-2 text-sm font-bold"><span>Transfer amount</span><span className="text-teal-200">{currency(payable(crew.id, month, store, trips))}</span></div></div>; })}
      {step === "review" ? <button onClick={() => setStep("confirm")} className={`${primary} w-full`}>Continue to confirmation<ArrowRight size={16} /></button> : <><label className="block text-xs text-slate-300">Payment method<select value={method} onChange={event => { setMethod(event.target.value as "Bank" | "UPI"); setConfirmed(false); }} className={`${field} mt-1`}><option>Bank</option><option>UPI</option></select></label><label className="block text-xs text-slate-300">Sandbox result for this batch<select value={outcome} onChange={event => setOutcome(event.target.value as typeof outcome)} className={`${field} mt-1`}><option>Success</option><option>Failed</option><option>Pending</option></select></label><p className="text-xs text-slate-300">Processing appears first. Pending funds stay reserved until you simulate reconciliation in History. Failed transfers can be retried.</p><label className="flex items-start gap-3 rounded-xl border border-white/15 p-4 text-sm"><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} className="mt-1 accent-teal-300" /><span>I confirm {currency(reviewTotal)} for {activeReview.length} crew via {method}. This is a demonstration, not a real transfer.</span></label><button disabled={!confirmed || reviewTotal <= 0 || activeReview.some(crew => !crew.verified || (method === "UPI" && !crew.upi))} onClick={initiate} className={`${primary} w-full`}><ShieldCheck size={16} />Pay {currency(reviewTotal)} · sandbox</button><button onClick={() => { setStep("review"); setConfirmed(false); }} className={`${secondary} w-full`}>Back to salary review</button></>}
      </> : <><div className="py-4 text-center"><CheckCircle2 className="mx-auto text-teal-300" size={40} /><h3 className="mt-3 text-xl font-extrabold">Batch submitted</h3><p className="mt-2 text-xs text-slate-300">Individual sandbox results below. No money has moved.</p></div>{store.transfers.filter(item => batch.includes(item.id)).map(transfer => <div key={transfer.id} className={`${panel} space-y-3`}><div className="flex justify-between"><strong>{transfer.name}</strong><Badge status={transfer.status} /></div><p className="text-xl font-extrabold">{currency(transfer.amount)}</p>{transfer.status === "Failed" && <p className="text-xs text-red-200">Simulated provider failure. Balance remains unpaid; close and retry Pay Now.</p>}<button onClick={() => setReceipt(transfer)} className="flex items-center gap-2 text-xs font-bold text-teal-200"><Download size={14} />View digital receipt</button></div>)}<button onClick={() => { setReview(null); setTab("history"); }} className={`${primary} w-full`}>Open payment history</button></>}{error && <p role="alert" className="text-xs text-red-200">{error}</p>}</div></div>}
    {receipt && <div className="absolute inset-0 z-40 flex flex-col bg-[#0A1628] p-5"><header className="flex justify-between"><h2 className="font-bold">Digital payment receipt</h2><button onClick={() => setReceipt(null)} aria-label="Close receipt"><X size={20} /></button></header><div className="mt-5 flex-1 space-y-4 overflow-y-auto rounded-2xl border border-teal-200/20 bg-[#0D1E35] p-5"><BrandLogo variant="compact" /><p className="text-xs text-teal-200">Sandbox payroll receipt</p>{error && <p role="alert" className="text-sm text-red-300">{error}</p>}<Badge status={store.transfers.find(item => item.id === receipt.id)?.status ?? receipt.status} /><h3 className="text-3xl font-extrabold">{currency(receipt.amount)}</h3><p className="text-sm">{receipt.name} · {receipt.boat}</p><p className="text-xs leading-relaxed text-slate-300">{receipt.destination}<br />{receipt.method} · Payroll {receipt.month}<br />{new Date(receipt.date).toLocaleString()}</p><p className="break-all text-xs text-slate-400">{receipt.id}</p>{receipt.breakdown.map(item => <div key={item.label} className="flex justify-between gap-3 text-xs"><span className="text-slate-300">{item.label}</span><span className="tabular-nums">{currency(item.amount)}</span></div>)}<p className="border-t border-white/10 pt-4 text-xs text-amber-200">Demonstration only. Not proof of a real bank payment. Failed or pending receipts do not indicate settled salary.</p></div><button disabled={downloadingReceipt} onClick={async () => { if (downloadingReceipt) return; setDownloadingReceipt(true); setError(""); try { const current = store.transfers.find(item => item.id === receipt.id) ?? receipt; await downloadReceipt(current); commit(logAction(latest.current, `Downloaded sandbox receipt ${receipt.id}.`)); } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not create receipt PDF."); } finally { setDownloadingReceipt(false); } }} className={`${primary} mt-4`}><Download size={16} />{downloadingReceipt ? "Preparing receipt…" : "Download receipt (PDF)"}</button></div>}
  </section>;
}
