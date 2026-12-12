import { useState } from "react";
import { Landmark, Search, X } from "lucide-react";
import { matchingCrew, maskedUpi, type Crew } from "../lib/payroll";

export function SavedCrewSearch({ crew, selected, onChange }: { crew: Crew[]; selected: string[]; onChange: (ids: string[]) => void }) {
  const [query, setQuery] = useState("");
  const matches = matchingCrew(crew, query);
  return <div className="space-y-3">
    <label className="block text-xs font-semibold text-slate-300">Search saved crew
      <div className="mt-1 flex items-center gap-2 rounded-xl border border-teal-300/25 bg-[#132038] px-3 focus-within:ring-2 focus-within:ring-teal-300"><Search size={16} className="shrink-0 text-teal-200" /><input type="search" value={query} onChange={event => setQuery(event.target.value)} autoComplete="off" placeholder="Type any part of a crew name…" className="min-w-0 flex-1 bg-transparent py-3 text-sm text-white outline-none placeholder:text-slate-400" />{query && <button type="button" aria-label="Clear crew search" onClick={() => setQuery("")} className="p-1 text-slate-300"><X size={14} /></button>}</div>
    </label>
    <p aria-live="polite" className="text-[11px] text-slate-300">{matches.length} saved {matches.length === 1 ? "match" : "matches"} · {selected.length} selected for this trip</p>
    {matches.map(member => <label key={member.id} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${selected.includes(member.id) ? "border-teal-300/30 bg-teal-300/5" : "border-white/10 bg-white/5"}`}>
      <input type="checkbox" checked={selected.includes(member.id)} onChange={event => onChange(event.target.checked ? [...selected, member.id] : selected.filter(id => id !== member.id))} className="mt-1 h-4 w-4 shrink-0 accent-teal-300" />
      <span className="min-w-0 flex-1"><span className="flex items-start justify-between gap-2"><span className="text-sm font-bold text-white">{member.name}</span><span className="shrink-0 text-[10px] text-teal-200">{selected.includes(member.id) ? "Selected" : "On leave"}</span></span><span className="block text-xs text-slate-300">{member.role}</span>
        {member.bank ? <span className="mt-2 block border-t border-white/10 pt-2 text-[11px] leading-relaxed text-slate-300"><span className="flex items-center gap-1.5 text-teal-200"><Landmark size={12} />{member.bank} · •••• {member.last4 || "----"}</span><span className="block">Holder: {member.holder || member.name}</span><span className="block">IFSC: {member.ifsc || "Not added"}</span>{member.upi && <span className="block">UPI: {maskedUpi(member.upi)}</span>}<span className="block">{member.verified ? "Demo verified" : "Unverified"}</span></span> : <span className="mt-2 block text-[11px] text-amber-200">Bank details not saved yet. Add them in Payroll → Set salary.</span>}
      </span>
    </label>)}
    {query && !matches.length && <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-xs leading-relaxed text-slate-300">No saved crew matches “{query}”. Try another spelling or add a new crew member below.</div>}
    <p className="text-[10px] leading-relaxed text-slate-400">Searching does not remove selected crew. Selecting a saved name reuses their existing details; no duplicate record is created.</p>
  </div>;
}
