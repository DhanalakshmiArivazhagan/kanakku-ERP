import { useState } from "react";
import { X, Plus, Trash2, ChevronDown, ChevronUp, Wrench, Zap, Battery, Package, Fish, Users } from "lucide-react";
import { DatePickerInput } from "./DatePicker";
import type { EquipmentPurchase } from "./types";

interface Props {
  onClose: () => void;
  equipmentPurchases: EquipmentPurchase[];
  onEquipmentChange: (items: EquipmentPurchase[]) => void;
}

const CORAL  = "#FF6B35";
const TEAL   = "#00B4A6";
const GOLD   = "#FFD166";
const NAVY   = "#0A1628";
const CARD   = "#0D1E35";
const PURPLE = "#a78bfa";
const GREEN  = "#22c55e";

function formatINR(n: number) {
  return "₹" + Math.round(n).toLocaleString("en-IN");
}
function formatDate(s: string) {
  if (!s) return "—";
  return new Date(s + "T12:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}
function daysUntil(d: string) {
  if (!d) return null;
  return Math.round((new Date(d + "T12:00:00").getTime() - Date.now()) / 86400000);
}

/* ──── Status Badge ──── */
function StatusBadge({ dateStr }: { dateStr: string }) {
  const days = daysUntil(dateStr);
  if (days === null) return <span style={{ color: "rgba(240,245,250,0.4)", fontSize: 12 }}>—</span>;
  const color = days < 0 ? "#d4183d" : days < 15 ? "#d4183d" : days < 30 ? GOLD : GREEN;
  const text  = days < 0 ? `${Math.abs(days)}d overdue` : days === 0 ? "Today!" : `${days}d left`;
  return (
    <span className="px-2 py-0.5 rounded-full text-xs font-bold"
      style={{ background: `${color}15`, color, border: `1px solid ${color}30` }}>{text}</span>
  );
}

/* ──────────────────────────────────────────
   MACHINE TYPES
────────────────────────────────────────── */
interface ServiceEntry {
  id: string; date: string; type: string; notes: string; cost: number;
}
interface MachineRecord {
  id: string; name: string; model: string; installedDate: string;
  lastServiceDate: string; nextServiceDate: string;
  lastOilChangeDate: string; nextOilChangeDue: string;
  notes: string; history: ServiceEntry[];
}

const defaultEngines: MachineRecord[] = [{
  id: "eng1", name: "Main Engine", model: "Yanmar 6CH-WTE", installedDate: "2022-03-15",
  lastServiceDate: "2025-12-10", nextServiceDate: "2026-06-10",
  lastOilChangeDate: "2026-03-01", nextOilChangeDue: "2026-06-01",
  notes: "Service every 6 months. Use SAE 15W-40.",
  history: [
    { id: "h1", date: "2025-12-10", type: "Major Service", notes: "Full engine overhaul, replaced injectors", cost: 28000 },
    { id: "h2", date: "2026-03-01", type: "Oil Change",    notes: "SAE 15W-40 oil, filters replaced", cost: 4500 },
  ],
}];
const defaultGenerators: MachineRecord[] = [{
  id: "gen1", name: "Power Generator", model: "Kirloskar 5 KVA", installedDate: "2023-06-20",
  lastServiceDate: "2026-01-15", nextServiceDate: "2026-07-15",
  lastOilChangeDate: "2026-01-15", nextOilChangeDue: "2026-07-15",
  notes: "Service every 6 months.",
  history: [{ id: "h1", date: "2026-01-15", type: "Service", notes: "Cleaned air filter, oil change", cost: 3200 }],
}];
const defaultBatteries: MachineRecord[] = [{
  id: "bat1", name: "Inverter Battery", model: "Exide 150Ah", installedDate: "2024-01-10",
  lastServiceDate: "2026-04-10", nextServiceDate: "2026-10-10",
  lastOilChangeDate: "", nextOilChangeDue: "",
  notes: "Check water level monthly.",
  history: [{ id: "h1", date: "2026-04-10", type: "Check", notes: "Water topping, terminal cleaning", cost: 800 }],
}];

/* ──── Machine Card ──── */
function MachineCard({ record, onUpdate, type }: {
  record: MachineRecord; onUpdate: (r: MachineRecord) => void;
  type: "engine" | "generator" | "battery";
}) {
  const [expanded, setExpanded]       = useState(false);
  const [addingHistory, setAddingHistory] = useState(false);
  const [newEntry, setNewEntry]       = useState<Partial<ServiceEntry>>({ date: "", type: "Service", notes: "", cost: 0 });

  const accent = type === "engine" ? CORAL : type === "generator" ? TEAL : GOLD;
  const set    = (field: keyof MachineRecord, val: string) => onUpdate({ ...record, [field]: val });

  const addHistory = () => {
    if (!newEntry.date) return;
    const e: ServiceEntry = { id: Date.now().toString(), date: newEntry.date!, type: newEntry.type || "Service", notes: newEntry.notes || "", cost: newEntry.cost || 0 };
    onUpdate({ ...record, history: [e, ...record.history], lastServiceDate: newEntry.date! });
    setNewEntry({ date: "", type: "Service", notes: "", cost: 0 });
    setAddingHistory(false);
  };

  return (
    <div className="rounded-3xl overflow-hidden mb-3" style={{ background: CARD, border: "1px solid rgba(255,255,255,0.07)" }}>
      <button className="w-full p-4 flex items-center justify-between" onClick={() => setExpanded(e => !e)}>
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl flex items-center justify-center flex-shrink-0"
            style={{ background: `${accent}18`, border: `1.5px solid ${accent}30` }}>
            {type === "engine" ? <Wrench size={20} color={accent} /> : type === "generator" ? <Zap size={20} color={accent} /> : <Battery size={20} color={accent} />}
          </div>
          <div className="text-left">
            <div style={{ color: "#f0f5fa", fontWeight: 800, fontSize: 15 }}>{record.name}</div>
            <div style={{ color: "rgba(240,245,250,0.45)", fontSize: 11 }}>{record.model}</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {record.nextServiceDate && <StatusBadge dateStr={record.nextServiceDate} />}
          {expanded ? <ChevronUp size={16} color="rgba(240,245,250,0.4)" /> : <ChevronDown size={16} color="rgba(240,245,250,0.4)" />}
        </div>
      </button>

      {expanded && (
        <div className="px-4 pb-4" style={{ borderTop: "1px solid rgba(255,255,255,0.05)" }}>
          <div className="grid grid-cols-2 gap-2 mt-4 mb-4">
            {[
              { label: "Installed",    val: formatDate(record.installedDate),  color: "rgba(240,245,250,0.6)" },
              { label: "Last Service", val: formatDate(record.lastServiceDate), color: TEAL },
              { label: "Next Service", val: formatDate(record.nextServiceDate), color: (daysUntil(record.nextServiceDate) ?? 99) < 30 ? CORAL : GREEN },
              type !== "battery"
                ? { label: "Next Oil Change", val: formatDate(record.nextOilChangeDue), color: (daysUntil(record.nextOilChangeDue) ?? 99) < 15 ? CORAL : GOLD }
                : { label: "Water Check", val: "Monthly", color: TEAL },
            ].map(item => (
              <div key={item.label} className="p-3 rounded-2xl" style={{ background: "rgba(255,255,255,0.04)" }}>
                <div style={{ color: "rgba(240,245,250,0.45)", fontSize: 10, marginBottom: 2 }}>{item.label}</div>
                <div style={{ color: item.color, fontWeight: 700, fontSize: 13 }}>{item.val}</div>
              </div>
            ))}
          </div>
          <div style={{ color: "rgba(240,245,250,0.45)", fontSize: 12, fontWeight: 700, marginBottom: 10 }}>EDIT DATES</div>
          <div className="mb-3"><DatePickerInput label="Installed Date"     value={record.installedDate}    onChange={v => set("installedDate", v)} /></div>
          <div className="grid grid-cols-2 gap-3 mb-3">
            <DatePickerInput label="Last Service"      value={record.lastServiceDate}  onChange={v => set("lastServiceDate", v)} />
            <DatePickerInput label="Next Service Due"  value={record.nextServiceDate}  onChange={v => set("nextServiceDate", v)} />
          </div>
          {type !== "battery" && (
            <div className="grid grid-cols-2 gap-3 mb-3">
              <DatePickerInput label="Last Oil Change"  value={record.lastOilChangeDate} onChange={v => set("lastOilChangeDate", v)} />
              <DatePickerInput label="Next Oil Change"  value={record.nextOilChangeDue}  onChange={v => set("nextOilChangeDue", v)} />
            </div>
          )}
          <div className="mb-4">
            <label style={{ color: "rgba(240,245,250,0.5)", fontSize: 12, display: "block", marginBottom: 6, fontWeight: 600 }}>Notes</label>
            <textarea value={record.notes} onChange={e => set("notes", e.target.value)}
              rows={2} className="w-full p-3 rounded-xl outline-none resize-none"
              style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "#f0f5fa", fontSize: 13 }} />
          </div>
          <div style={{ color: "rgba(240,245,250,0.45)", fontSize: 12, fontWeight: 700, marginBottom: 10 }}>SERVICE HISTORY</div>
          {record.history.map(entry => (
            <div key={entry.id} className="flex items-start gap-3 mb-3 p-3 rounded-2xl"
              style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.05)" }}>
              <div className="w-2 h-2 rounded-full mt-1.5 flex-shrink-0" style={{ background: accent }} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span style={{ color: accent, fontWeight: 700, fontSize: 13 }}>{entry.type}</span>
                  <span style={{ color: "rgba(240,245,250,0.45)", fontSize: 11 }}>{formatDate(entry.date)}</span>
                </div>
                <div style={{ color: "rgba(240,245,250,0.6)", fontSize: 12, marginTop: 2 }}>{entry.notes}</div>
                {entry.cost > 0 && <div style={{ color: GOLD, fontWeight: 700, fontSize: 12, marginTop: 2 }}>{formatINR(entry.cost)}</div>}
              </div>
            </div>
          ))}
          {addingHistory ? (
            <div className="p-4 rounded-2xl mb-3" style={{ background: `${accent}09`, border: `1px solid ${accent}25` }}>
              <div className="grid grid-cols-2 gap-3 mb-3">
                <DatePickerInput label="Date" value={newEntry.date ?? ""} onChange={v => setNewEntry(e => ({ ...e, date: v }))} />
                <div>
                  <label style={{ color: "rgba(240,245,250,0.5)", fontSize: 12, display: "block", marginBottom: 6, fontWeight: 600 }}>Type</label>
                  <select value={newEntry.type} onChange={e => setNewEntry(p => ({ ...p, type: e.target.value }))}
                    className="w-full p-3 rounded-xl outline-none"
                    style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.12)", color: "#fff", fontSize: 13 }}>
                    {["Service","Oil Change","Major Repair","Inspection","Part Replacement","Other"].map(o => <option key={o} value={o}>{o}</option>)}
                  </select>
                </div>
              </div>
              <textarea value={newEntry.notes} onChange={e => setNewEntry(p => ({ ...p, notes: e.target.value }))}
                rows={2} placeholder="Notes…" className="w-full p-3 rounded-xl outline-none resize-none mb-3"
                style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "#f0f5fa", fontSize: 13 }} />
              <div className="mb-3">
                <label style={{ color: "rgba(240,245,250,0.5)", fontSize: 12, display: "block", marginBottom: 4, fontWeight: 600 }}>Cost (₹)</label>
                <input type="number" value={newEntry.cost || ""} onChange={e => setNewEntry(p => ({ ...p, cost: parseFloat(e.target.value) || 0 }))}
                  placeholder="0" className="w-full p-3 rounded-xl outline-none"
                  style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "#fff", fontSize: 14 }} />
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={addHistory} className="flex-1 py-3 rounded-xl font-bold text-sm" style={{ background: TEAL, color: "#fff" }}>✓ Save</button>
                <button type="button" onClick={() => setAddingHistory(false)} className="px-4 py-3 rounded-xl text-sm" style={{ background: "rgba(255,255,255,0.06)", color: "rgba(240,245,250,0.5)" }}>Cancel</button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => setAddingHistory(true)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl w-full justify-center"
              style={{ background: `${accent}0F`, border: `1px dashed ${accent}50`, marginBottom: 4 }}>
              <Plus size={14} color={accent} />
              <span style={{ color: accent, fontSize: 13, fontWeight: 700 }}>Log Service / Repair</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/* ──────────────────────────────────────────
   FISHING NETS TAB
────────────────────────────────────────── */
const NET_TYPES = [
  "Seer Net (வஞ்சிரம் வலை)", "Tuna Net (சூரை வலை)", "Prawn Net (இறால் வலை)",
  "Mackerel Net (அயலை வலை)", "Sardine Net (மத்தி வலை)", "Catfish Net (கெழுத்தி வலை)",
  "Pomfret Net (வாவல் வலை)", "Crab Net (நண்டு வலை)", "Squid Net (கணவாய் வலை)",
  "Snapper Net (சுனை வலை)", "Barracuda Net (சொள்ளை வலை)", "Mullet Net (திருக்கை வலை)",
  "Custom / Other",
];

const SEASONS = [
  "Jan – Mar (சீசன் 1)", "Apr – May (சீசன் 2)", "Jun – Aug (சீசன் 3)",
  "Sep – Nov (சீசன் 4)", "Dec (சீசன் 5)", "Year-round",
];

interface FishingNet {
  id: string;
  netType: string;
  customName: string;
  season: string;
  quantity: number;
  lengthMeters: number;
  purchaseDate: string;
  cost: number;
  condition: "Good" | "Fair" | "Poor" | "Replaced";
  notes: string;
}

const defaultNets: FishingNet[] = [
  { id: "n1", netType: "Seer Net (வஞ்சிரம் வலை)", customName: "", season: "Jun – Aug (சீசன் 3)", quantity: 3, lengthMeters: 50, purchaseDate: "2026-05-20", cost: 18000, condition: "Good", notes: "" },
  { id: "n2", netType: "Prawn Net (இறால் வலை)",    customName: "", season: "Sep – Nov (சீசன் 4)", quantity: 2, lengthMeters: 40, purchaseDate: "2026-08-10", cost: 12500, condition: "Good", notes: "" },
];

function FishingNetsTab() {
  const [nets, setNets] = useState<FishingNet[]>(defaultNets);
  const [adding, setAdding]     = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [newNet, setNewNet]     = useState<Partial<FishingNet>>({
    netType: NET_TYPES[0], customName: "", season: SEASONS[2],
    quantity: 1, lengthMeters: 50, purchaseDate: "", cost: 0, condition: "Good", notes: "",
  });

  const addNet = () => {
    if (!newNet.purchaseDate) return;
    setNets(p => [...p, { ...newNet, id: Date.now().toString() } as FishingNet]);
    setNewNet({ netType: NET_TYPES[0], customName: "", season: SEASONS[2], quantity: 1, lengthMeters: 50, purchaseDate: "", cost: 0, condition: "Good", notes: "" });
    setAdding(false);
  };

  const removeNet = (id: string) => setNets(p => p.filter(n => n.id !== id));

  const totalCost = nets.reduce((s, n) => s + n.cost, 0);
  const conditionColor = { Good: GREEN, Fair: GOLD, Poor: CORAL, Replaced: "rgba(240,245,250,0.4)" };

  return (
    <div>
      {/* Summary */}
      <div className="grid grid-cols-3 gap-2 mb-4">
        <div className="p-3 rounded-2xl text-center" style={{ background: CARD, border: "1px solid rgba(255,255,255,0.07)" }}>
          <div style={{ color: TEAL, fontWeight: 900, fontSize: 18 }}>{nets.length}</div>
          <div style={{ color: "rgba(240,245,250,0.45)", fontSize: 10 }}>Net Types</div>
        </div>
        <div className="p-3 rounded-2xl text-center" style={{ background: CARD, border: "1px solid rgba(255,255,255,0.07)" }}>
          <div style={{ color: CORAL, fontWeight: 900, fontSize: 18 }}>{nets.reduce((s, n) => s + n.quantity, 0)}</div>
          <div style={{ color: "rgba(240,245,250,0.45)", fontSize: 10 }}>Total Nets</div>
        </div>
        <div className="p-3 rounded-2xl text-center" style={{ background: CARD, border: "1px solid rgba(255,255,255,0.07)" }}>
          <div style={{ color: GOLD, fontWeight: 900, fontSize: 14 }}>{formatINR(totalCost)}</div>
          <div style={{ color: "rgba(240,245,250,0.45)", fontSize: 10 }}>Total Cost</div>
        </div>
      </div>

      <div style={{ color: "rgba(240,245,250,0.4)", fontSize: 11, marginBottom: 12 }}>
        Track each net type used per season. Min 10 types can be recorded.
      </div>

      {/* Net list */}
      {nets.map(net => (
        <div key={net.id} className="rounded-3xl overflow-hidden mb-3"
          style={{ background: CARD, border: "1px solid rgba(255,255,255,0.07)" }}>
          <button className="w-full p-4 flex items-center justify-between"
            onClick={() => setExpandedId(expandedId === net.id ? null : net.id)}>
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl flex items-center justify-center text-2xl flex-shrink-0"
                style={{ background: "rgba(0,180,166,0.12)", border: "1.5px solid rgba(0,180,166,0.25)" }}>
                🎣
              </div>
              <div className="text-left">
                <div style={{ color: "#f0f5fa", fontWeight: 800, fontSize: 14 }}>
                  {net.netType === "Custom / Other" ? net.customName : net.netType}
                </div>
                <div style={{ color: "rgba(240,245,250,0.45)", fontSize: 11 }}>
                  {net.season} · ×{net.quantity} nets · {net.lengthMeters}m each
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <span className="px-2 py-0.5 rounded-full text-xs font-bold"
                style={{ background: `${conditionColor[net.condition]}18`, color: conditionColor[net.condition] }}>
                {net.condition}
              </span>
              {expandedId === net.id ? <ChevronUp size={15} color="rgba(240,245,250,0.4)" /> : <ChevronDown size={15} color="rgba(240,245,250,0.4)" />}
            </div>
          </button>

          {expandedId === net.id && (
            <div className="px-4 pb-4" style={{ borderTop: "1px solid rgba(255,255,255,0.05)" }}>
              <div className="grid grid-cols-2 gap-3 mt-4 mb-3">
                {[
                  { label: "Purchased",    val: formatDate(net.purchaseDate) },
                  { label: "Cost",         val: formatINR(net.cost) },
                  { label: "Quantity",     val: `${net.quantity} nets` },
                  { label: "Length",       val: `${net.lengthMeters} m each` },
                ].map(i => (
                  <div key={i.label} className="p-3 rounded-xl" style={{ background: "rgba(255,255,255,0.04)" }}>
                    <div style={{ color: "rgba(240,245,250,0.45)", fontSize: 10 }}>{i.label}</div>
                    <div style={{ color: "#f0f5fa", fontWeight: 700, fontSize: 13 }}>{i.val}</div>
                  </div>
                ))}
              </div>
              {net.notes && (
                <div className="mb-3 p-3 rounded-xl" style={{ background: "rgba(255,255,255,0.03)" }}>
                  <div style={{ color: "rgba(240,245,250,0.5)", fontSize: 12 }}>{net.notes}</div>
                </div>
              )}
              <div className="flex gap-2">
                {(["Good", "Fair", "Poor", "Replaced"] as FishingNet["condition"][]).map(c => (
                  <button key={c} onClick={() => setNets(p => p.map(n => n.id === net.id ? { ...n, condition: c } : n))}
                    className="flex-1 py-1.5 rounded-xl text-xs font-bold"
                    style={{
                      background: net.condition === c ? `${conditionColor[c]}20` : "rgba(255,255,255,0.04)",
                      border: `1px solid ${net.condition === c ? conditionColor[c] : "rgba(255,255,255,0.08)"}`,
                      color: net.condition === c ? conditionColor[c] : "rgba(240,245,250,0.4)",
                    }}>
                    {c}
                  </button>
                ))}
              </div>
              <button onClick={() => removeNet(net.id)}
                className="flex items-center gap-1 mt-3 px-3 py-1.5 rounded-xl text-xs font-bold"
                style={{ background: "rgba(212,24,61,0.1)", color: "#d4183d" }}>
                <Trash2 size={12} /> Remove
              </button>
            </div>
          )}
        </div>
      ))}

      {/* Add new net form */}
      {adding ? (
        <div className="p-4 rounded-2xl mb-4" style={{ background: "rgba(0,180,166,0.07)", border: "1px solid rgba(0,180,166,0.2)" }}>
          <div className="mb-3">
            <label style={{ color: "rgba(240,245,250,0.5)", fontSize: 12, display: "block", marginBottom: 6, fontWeight: 600 }}>Net Type *</label>
            <select value={newNet.netType} onChange={e => setNewNet(p => ({ ...p, netType: e.target.value }))}
              className="w-full p-3 rounded-xl outline-none"
              style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.12)", color: "#fff", fontSize: 13 }}>
              {NET_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          {newNet.netType === "Custom / Other" && (
            <div className="mb-3">
              <label style={{ color: "rgba(240,245,250,0.5)", fontSize: 12, display: "block", marginBottom: 6, fontWeight: 600 }}>Custom Name</label>
              <input value={newNet.customName} onChange={e => setNewNet(p => ({ ...p, customName: e.target.value }))}
                placeholder="e.g. Kingfish Net" className="w-full p-3 rounded-xl outline-none"
                style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.12)", color: "#fff", fontSize: 14 }} />
            </div>
          )}
          <div className="mb-3">
            <label style={{ color: "rgba(240,245,250,0.5)", fontSize: 12, display: "block", marginBottom: 6, fontWeight: 600 }}>Season</label>
            <select value={newNet.season} onChange={e => setNewNet(p => ({ ...p, season: e.target.value }))}
              className="w-full p-3 rounded-xl outline-none"
              style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.12)", color: "#fff", fontSize: 13 }}>
              {SEASONS.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3 mb-3">
            <div>
              <label style={{ color: "rgba(240,245,250,0.5)", fontSize: 12, display: "block", marginBottom: 4, fontWeight: 600 }}>Quantity</label>
              <input type="number" value={newNet.quantity || ""} onChange={e => setNewNet(p => ({ ...p, quantity: parseInt(e.target.value) || 1 }))}
                placeholder="1" className="w-full p-3 rounded-xl outline-none"
                style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "#fff", fontSize: 14 }} />
            </div>
            <div>
              <label style={{ color: "rgba(240,245,250,0.5)", fontSize: 12, display: "block", marginBottom: 4, fontWeight: 600 }}>Length (m each)</label>
              <input type="number" value={newNet.lengthMeters || ""} onChange={e => setNewNet(p => ({ ...p, lengthMeters: parseFloat(e.target.value) || 0 }))}
                placeholder="50" className="w-full p-3 rounded-xl outline-none"
                style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "#fff", fontSize: 14 }} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 mb-3">
            <div>
              <label style={{ color: "rgba(240,245,250,0.5)", fontSize: 12, display: "block", marginBottom: 4, fontWeight: 600 }}>Total Cost (₹)</label>
              <input type="number" value={newNet.cost || ""} onChange={e => setNewNet(p => ({ ...p, cost: parseFloat(e.target.value) || 0 }))}
                placeholder="0" className="w-full p-3 rounded-xl outline-none"
                style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "#fff", fontSize: 14 }} />
            </div>
            <div><DatePickerInput label="Purchase Date *" value={newNet.purchaseDate ?? ""} onChange={v => setNewNet(p => ({ ...p, purchaseDate: v }))} /></div>
          </div>
          <div className="mb-3">
            <label style={{ color: "rgba(240,245,250,0.5)", fontSize: 12, display: "block", marginBottom: 4, fontWeight: 600 }}>Notes (optional)</label>
            <input value={newNet.notes} onChange={e => setNewNet(p => ({ ...p, notes: e.target.value }))}
              placeholder="Any notes about this net..."
              className="w-full p-3 rounded-xl outline-none"
              style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "#fff", fontSize: 13 }} />
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={addNet} className="flex-1 py-3 rounded-xl font-bold text-sm" style={{ background: TEAL, color: "#fff" }}>✓ Add Net</button>
            <button type="button" onClick={() => setAdding(false)} className="px-4 py-3 rounded-xl text-sm" style={{ background: "rgba(255,255,255,0.06)", color: "rgba(240,245,250,0.5)" }}>Cancel</button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setAdding(true)}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl mt-2"
          style={{ background: "rgba(0,180,166,0.09)", border: "1px dashed rgba(0,180,166,0.4)" }}>
          <Plus size={16} color={TEAL} />
          <span style={{ color: TEAL, fontWeight: 700, fontSize: 14 }}>Add Fishing Net Type</span>
        </button>
      )}
    </div>
  );
}

/* ──────────────────────────────────────────
   CAPITAL INVESTMENT SPLIT TRACKER

   How it works:
   • Owner buys equipment (net, engine, paint…) for total ₹X
   • Cost split equally: each shareholder owes ₹X ÷ N
   • Each shareholder can be marked Paid / Partially Paid / Unpaid
   • If unpaid → amount auto-deducted from their trip profit share
────────────────────────────────────────── */
interface Shareholder {
  id: string;
  name: string;
  shareAmount: number;    // their portion = totalCost ÷ N
  amountPaid: number;     // how much they've actually paid so far
  paidDate: string;
}

interface CapitalPurchase {
  id: string;
  name: string;
  totalCost: number;
  shareholders: Shareholder[];
  date: string;
  category: string;
  notes: string;
}

const INVEST_CATEGORIES = ["Net", "Engine", "Gear", "Maintenance", "Other"];

function makeShareholders(n: number, totalCost: number, names?: string[]): Shareholder[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `s-${i}`,
    name: names?.[i] || `Owner ${i + 1}`,
    shareAmount: totalCost / n,
    amountPaid: 0,
    paidDate: "",
  }));
}

const defaultPurchases: CapitalPurchase[] = [
  {
    id: "c1", name: "Fishing Net — Seer Net (50m)", totalCost: 100000, date: "2026-05-20", category: "Net", notes: "Season Jun–Aug",
    shareholders: [
      { id: "s0", name: "Rajan",   shareAmount: 25000, amountPaid: 25000, paidDate: "2026-05-20" },
      { id: "s1", name: "Murugan", shareAmount: 25000, amountPaid: 25000, paidDate: "2026-05-20" },
      { id: "s2", name: "Selvam",  shareAmount: 25000, amountPaid: 0,     paidDate: "" },
      { id: "s3", name: "Kumar",   shareAmount: 25000, amountPaid: 10000, paidDate: "" },
    ],
  },
  {
    id: "c2", name: "Main Engine Overhaul", totalCost: 85000, date: "2025-12-10", category: "Engine", notes: "Yanmar, full overhaul",
    shareholders: [
      { id: "s0", name: "Rajan",   shareAmount: 21250, amountPaid: 21250, paidDate: "2025-12-10" },
      { id: "s1", name: "Murugan", shareAmount: 21250, amountPaid: 21250, paidDate: "2025-12-10" },
      { id: "s2", name: "Selvam",  shareAmount: 21250, amountPaid: 21250, paidDate: "2025-12-10" },
      { id: "s3", name: "Kumar",   shareAmount: 21250, amountPaid: 21250, paidDate: "2025-12-10" },
    ],
  },
];

const catColor: Record<string, string> = { Net: TEAL, Engine: CORAL, Gear: GOLD, Maintenance: "#a78bfa", Other: "rgba(240,245,250,0.5)" };
const catEmoji: Record<string, string> = { Net: "🎣", Engine: "⚙️", Gear: "🛠️", Maintenance: "🔧", Other: "📦" };

/* Individual shareholder row inside a purchase card */
function ShareholderRow({ sh, purchaseId, setPurchases }: {
  sh: Shareholder;
  purchaseId: string;
  setPurchases: React.Dispatch<React.SetStateAction<CapitalPurchase[]>>;
}) {
  const [showPartial, setShowPartial] = useState(false);
  const [partialInput, setPartialInput] = useState("");

  const outstanding = sh.shareAmount - sh.amountPaid;
  const fullyPaid   = sh.amountPaid >= sh.shareAmount;
  const partiallyPaid = sh.amountPaid > 0 && !fullyPaid;

  const update = (changes: Partial<Shareholder>) =>
    setPurchases(prev => prev.map(p =>
      p.id === purchaseId
        ? { ...p, shareholders: p.shareholders.map(s => s.id === sh.id ? { ...s, ...changes } : s) }
        : p
    ));

  const markFullyPaid = () => {
    update({ amountPaid: sh.shareAmount, paidDate: new Date().toISOString().split("T")[0] });
    setShowPartial(false);
  };

  const markUnpaid = () => update({ amountPaid: 0, paidDate: "" });

  const savePartial = () => {
    const amt = parseFloat(partialInput) || 0;
    if (amt > 0) update({ amountPaid: Math.min(amt, sh.shareAmount) });
    setShowPartial(false);
    setPartialInput("");
  };

  return (
    <div className="rounded-2xl p-3 mb-2 transition-all"
      style={{
        background: fullyPaid ? "rgba(34,197,94,0.08)" : partiallyPaid ? "rgba(255,209,102,0.08)" : "rgba(255,107,53,0.07)",
        border: `1px solid ${fullyPaid ? "rgba(34,197,94,0.25)" : partiallyPaid ? "rgba(255,209,102,0.25)" : "rgba(255,107,53,0.2)"}`,
      }}>
      {/* Name + status row */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full flex-shrink-0"
            style={{ background: fullyPaid ? GREEN : partiallyPaid ? GOLD : CORAL }} />
          <span style={{ color: "#f0f5fa", fontWeight: 700, fontSize: 14 }}>{sh.name}</span>
        </div>
        <div className="text-right">
          <div style={{ color: GOLD, fontWeight: 900, fontSize: 15 }}>{formatINR(sh.shareAmount)}</div>
          <div style={{ color: "rgba(240,245,250,0.4)", fontSize: 10 }}>their share</div>
        </div>
      </div>

      {/* Payment status line */}
      {fullyPaid ? (
        <div className="flex items-center justify-between">
          <div style={{ color: GREEN, fontSize: 12, fontWeight: 700 }}>
            ✓ Paid in full · {sh.paidDate ? formatDate(sh.paidDate) : ""}
          </div>
          <button onClick={markUnpaid}
            className="px-2 py-1 rounded-lg text-xs"
            style={{ background: "rgba(255,107,53,0.12)", color: CORAL }}>
            Undo
          </button>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between mb-2">
            <div>
              {partiallyPaid && (
                <div style={{ color: GOLD, fontSize: 12, fontWeight: 700 }}>
                  Paid {formatINR(sh.amountPaid)} · Balance {formatINR(outstanding)}
                </div>
              )}
              {!partiallyPaid && (
                <div style={{ color: CORAL, fontSize: 12, fontWeight: 700 }}>
                  ⚠️ Unpaid — {formatINR(outstanding)} outstanding
                </div>
              )}
              <div style={{ color: "rgba(240,245,250,0.4)", fontSize: 11, marginTop: 2 }}>
                ↳ {formatINR(outstanding)} will be deducted from their trip profits
              </div>
            </div>
          </div>

          {/* Action buttons */}
          {showPartial ? (
            <div className="flex gap-2 mt-2">
              <input
                type="number"
                value={partialInput}
                onChange={e => setPartialInput(e.target.value)}
                placeholder={`Max ₹${Math.round(outstanding).toLocaleString("en-IN")}`}
                autoFocus
                className="flex-1 p-2 rounded-xl outline-none text-sm"
                style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.15)", color: "#fff" }}
              />
              <button onClick={savePartial}
                className="px-3 py-2 rounded-xl text-xs font-bold"
                style={{ background: TEAL, color: "#fff" }}>Save</button>
              <button onClick={() => setShowPartial(false)}
                className="px-3 py-2 rounded-xl text-xs"
                style={{ background: "rgba(255,255,255,0.07)", color: "rgba(240,245,250,0.5)" }}>✕</button>
            </div>
          ) : (
            <div className="flex gap-2 mt-1">
              <button onClick={markFullyPaid}
                className="flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1"
                style={{ background: "rgba(34,197,94,0.15)", border: "1px solid rgba(34,197,94,0.35)", color: GREEN }}>
                ✓ Mark Paid
              </button>
              <button onClick={() => setShowPartial(true)}
                className="flex-1 py-2 rounded-xl text-xs font-bold"
                style={{ background: "rgba(255,209,102,0.12)", border: "1px solid rgba(255,209,102,0.3)", color: GOLD }}>
                Part Payment
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function InvestmentSplitTab() {
  const [purchases, setPurchases] = useState<CapitalPurchase[]>(defaultPurchases);
  const [adding, setAdding] = useState(false);

  /* New purchase form state */
  const [newName,         setNewName]         = useState("");
  const [newTotalCost,    setNewTotalCost]     = useState(0);
  const [newDate,         setNewDate]          = useState("");
  const [newCategory,     setNewCategory]      = useState("Net");
  const [newNotes,        setNewNotes]         = useState("");
  const [newShareholderNames, setNewShareholderNames] = useState<string[]>(["Owner 1", "Owner 2"]);

  const perPersonPreview = newTotalCost > 0 && newShareholderNames.length > 0
    ? newTotalCost / newShareholderNames.length : 0;

  const addShareholder = () => setNewShareholderNames(p => [...p, `Owner ${p.length + 1}`]);
  const removeShareholder = (i: number) => setNewShareholderNames(p => p.filter((_, idx) => idx !== i));
  const updateShareholderName = (i: number, name: string) =>
    setNewShareholderNames(p => p.map((n, idx) => idx === i ? name : n));

  const addPurchase = () => {
    if (!newName || !newDate || !newTotalCost || newShareholderNames.length === 0) return;
    const shareAmount = newTotalCost / newShareholderNames.length;
    const purchase: CapitalPurchase = {
      id: Date.now().toString(), name: newName, totalCost: newTotalCost,
      date: newDate, category: newCategory, notes: newNotes,
      shareholders: newShareholderNames.map((name, i) => ({
        id: `s${i}`, name, shareAmount, amountPaid: 0, paidDate: "",
      })),
    };
    setPurchases(p => [...p, purchase]);
    setNewName(""); setNewTotalCost(0); setNewDate(""); setNewNotes(""); setNewCategory("Net");
    setNewShareholderNames(["Owner 1", "Owner 2"]);
    setAdding(false);
  };

  const totalCapital   = purchases.reduce((s, p) => s + p.totalCost, 0);
  const totalPaid      = purchases.reduce((s, p) => s + p.shareholders.reduce((ss, sh) => ss + sh.amountPaid, 0), 0);
  const totalOutstanding = totalCapital - totalPaid;

  return (
    <div>
      {/* Header info */}
      <div className="p-4 rounded-2xl mb-4"
        style={{ background: "rgba(167,139,250,0.08)", border: "1px solid rgba(167,139,250,0.2)" }}>
        <div style={{ color: "#a78bfa", fontWeight: 800, fontSize: 13, marginBottom: 6 }}>💡 Capital Investment Split</div>
        <div style={{ color: "rgba(240,245,250,0.6)", fontSize: 12, lineHeight: 1.8 }}>
          Total cost ÷ shareholders = each person's share.<br />
          • <strong style={{ color: GREEN }}>Paid</strong> → settled, done.<br />
          • <strong style={{ color: GOLD }}>Part Payment</strong> → enter how much they paid so far.<br />
          • <strong style={{ color: CORAL }}>Unpaid</strong> → outstanding amount is <strong>deducted from their share of each trip's profit</strong> until cleared.
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-3 gap-2 mb-4">
        {[
          { label: "Total Capital", val: totalCapital,     color: GOLD  },
          { label: "Collected",     val: totalPaid,        color: GREEN },
          { label: "Outstanding",   val: totalOutstanding, color: totalOutstanding > 0 ? CORAL : GREEN },
        ].map(item => (
          <div key={item.label} className="p-3 rounded-2xl text-center"
            style={{ background: CARD, border: "1px solid rgba(255,255,255,0.07)" }}>
            <div style={{ color: item.color, fontWeight: 900, fontSize: 14 }}>{formatINR(item.val)}</div>
            <div style={{ color: "rgba(240,245,250,0.45)", fontSize: 10, marginTop: 2 }}>{item.label}</div>
          </div>
        ))}
      </div>

      {/* Purchase cards */}
      {purchases.map(p => {
        const n = p.shareholders.length;
        const paid   = p.shareholders.reduce((s, sh) => s + sh.amountPaid, 0);
        const owed   = p.totalCost - paid;
        const allPaid = owed === 0;
        return (
          <div key={p.id} className="rounded-3xl overflow-hidden mb-4"
            style={{ background: CARD, border: `1px solid ${allPaid ? "rgba(34,197,94,0.2)" : "rgba(255,255,255,0.07)"}` }}>
            {/* Card header */}
            <div className="p-4">
              <div className="flex items-start justify-between mb-1">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl flex items-center justify-center text-xl flex-shrink-0"
                    style={{ background: `${catColor[p.category] ?? GOLD}18` }}>
                    {catEmoji[p.category] ?? "📦"}
                  </div>
                  <div>
                    <div style={{ color: "#f0f5fa", fontWeight: 800, fontSize: 15 }}>{p.name}</div>
                    <div style={{ color: "rgba(240,245,250,0.45)", fontSize: 11 }}>
                      {formatDate(p.date)} · {p.category}
                    </div>
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  <div style={{ color: GOLD, fontWeight: 900, fontSize: 17 }}>{formatINR(p.totalCost)}</div>
                  <div style={{ color: "rgba(240,245,250,0.4)", fontSize: 10 }}>÷ {n} = {formatINR(p.totalCost / n)}/each</div>
                </div>
              </div>

              {/* Progress bar */}
              <div className="mt-3 mb-1">
                <div className="flex justify-between mb-1">
                  <span style={{ color: "rgba(240,245,250,0.45)", fontSize: 11 }}>
                    Collected {formatINR(paid)} of {formatINR(p.totalCost)}
                  </span>
                  <span style={{ color: allPaid ? GREEN : CORAL, fontSize: 11, fontWeight: 700 }}>
                    {allPaid ? "✓ Fully settled" : `${formatINR(owed)} pending`}
                  </span>
                </div>
                <div className="rounded-full overflow-hidden" style={{ height: 6, background: "rgba(255,255,255,0.08)" }}>
                  <div className="h-full rounded-full transition-all"
                    style={{ width: `${Math.min(100, (paid / p.totalCost) * 100)}%`, background: allPaid ? GREEN : TEAL }} />
                </div>
              </div>
            </div>

            {/* Per-shareholder rows */}
            <div className="px-4 pb-4 pt-1" style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}>
              <div style={{ color: "rgba(240,245,250,0.45)", fontSize: 11, fontWeight: 700, marginBottom: 8, marginTop: 4 }}>
                SHAREHOLDERS ({n})
              </div>
              {p.shareholders.map(sh => (
                <ShareholderRow key={sh.id} sh={sh} purchaseId={p.id} setPurchases={setPurchases} />
              ))}

              {/* Deduction note for any unpaid */}
              {p.shareholders.some(sh => sh.amountPaid < sh.shareAmount) && (
                <div className="mt-2 p-3 rounded-xl"
                  style={{ background: "rgba(255,107,53,0.07)", border: "1px solid rgba(255,107,53,0.15)" }}>
                  <div style={{ color: CORAL, fontSize: 12, fontWeight: 700 }}>⚠️ Auto-deduction active</div>
                  <div style={{ color: "rgba(240,245,250,0.5)", fontSize: 11, marginTop: 2 }}>
                    Outstanding amounts for unpaid shareholders will be deducted from their portion of each trip's profit until fully cleared.
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })}

      {/* Add new purchase form */}
      {adding ? (
        <div className="p-4 rounded-2xl mt-2 mb-4"
          style={{ background: "rgba(167,139,250,0.08)", border: "1px solid rgba(167,139,250,0.25)" }}>
          <div style={{ color: "#a78bfa", fontWeight: 800, fontSize: 14, marginBottom: 14 }}>
            New Capital Purchase
          </div>

          <div className="mb-3">
            <label style={{ color: "rgba(240,245,250,0.5)", fontSize: 12, display: "block", marginBottom: 4, fontWeight: 600 }}>
              Item Name *
            </label>
            <input value={newName} onChange={e => setNewName(e.target.value)}
              placeholder="e.g. Fishing Net — Seer Net (50m)"
              className="w-full p-3 rounded-xl outline-none"
              style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", color: "#fff", fontSize: 14 }} />
          </div>

          <div className="grid grid-cols-2 gap-3 mb-3">
            <div>
              <label style={{ color: "rgba(240,245,250,0.5)", fontSize: 12, display: "block", marginBottom: 4, fontWeight: 600 }}>
                Total Cost (₹) *
              </label>
              <input type="number" value={newTotalCost || ""}
                onChange={e => setNewTotalCost(parseFloat(e.target.value) || 0)}
                placeholder="e.g. 100000"
                className="w-full p-3 rounded-xl outline-none"
                style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "#fff", fontSize: 14 }} />
            </div>
            <div>
              <label style={{ color: "rgba(240,245,250,0.5)", fontSize: 12, display: "block", marginBottom: 4, fontWeight: 600 }}>Category</label>
              <select value={newCategory} onChange={e => setNewCategory(e.target.value)}
                className="w-full p-3 rounded-xl outline-none"
                style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.12)", color: "#fff", fontSize: 13 }}>
                {INVEST_CATEGORIES.map(c => <option key={c} value={c}>{catEmoji[c]} {c}</option>)}
              </select>
            </div>
          </div>

          <div className="mb-3">
            <DatePickerInput label="Purchase Date *" value={newDate} onChange={setNewDate} />
          </div>

          {/* Shareholders list */}
          <div style={{ color: "rgba(240,245,250,0.5)", fontSize: 12, fontWeight: 700, marginBottom: 8, marginTop: 4 }}>
            SHAREHOLDERS
          </div>
          {newShareholderNames.map((name, i) => (
            <div key={i} className="flex items-center gap-2 mb-2">
              <input value={name} onChange={e => updateShareholderName(i, e.target.value)}
                placeholder={`Owner ${i + 1} name`}
                className="flex-1 p-3 rounded-xl outline-none"
                style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "#fff", fontSize: 14 }} />
              {newTotalCost > 0 && (
                <span style={{ color: TEAL, fontWeight: 700, fontSize: 13, minWidth: 72, textAlign: "right" }}>
                  {formatINR(newTotalCost / newShareholderNames.length)}
                </span>
              )}
              {newShareholderNames.length > 1 && (
                <button type="button" onClick={() => removeShareholder(i)}
                  className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0"
                  style={{ background: "rgba(212,24,61,0.12)" }}>
                  <Trash2 size={13} color="#d4183d" />
                </button>
              )}
            </div>
          ))}
          <button type="button" onClick={addShareholder}
            className="flex items-center gap-2 px-3 py-2 rounded-xl mb-4"
            style={{ background: "rgba(0,180,166,0.1)", border: "1px dashed rgba(0,180,166,0.4)" }}>
            <Plus size={13} color={TEAL} />
            <span style={{ color: TEAL, fontSize: 12, fontWeight: 700 }}>Add Shareholder</span>
          </button>

          {/* Live split preview */}
          {perPersonPreview > 0 && (
            <div className="p-3 rounded-xl mb-3 flex items-center gap-2"
              style={{ background: "rgba(0,180,166,0.09)", border: "1px solid rgba(0,180,166,0.25)" }}>
              <span style={{ color: "rgba(240,245,250,0.6)", fontSize: 13 }}>Each person pays:</span>
              <span style={{ color: TEAL, fontWeight: 900, fontSize: 22 }}>{formatINR(perPersonPreview)}</span>
            </div>
          )}

          <div className="mb-3">
            <label style={{ color: "rgba(240,245,250,0.5)", fontSize: 12, display: "block", marginBottom: 4, fontWeight: 600 }}>Notes</label>
            <input value={newNotes} onChange={e => setNewNotes(e.target.value)}
              placeholder="e.g. Season Jun–Aug, 50m length"
              className="w-full p-3 rounded-xl outline-none"
              style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "#fff", fontSize: 13 }} />
          </div>

          <div className="flex gap-2">
            <button type="button" onClick={addPurchase}
              className="flex-1 py-3 rounded-xl font-bold text-sm"
              style={{ background: "#a78bfa", color: "#fff" }}>✓ Add Purchase</button>
            <button type="button" onClick={() => setAdding(false)}
              className="px-4 py-3 rounded-xl text-sm"
              style={{ background: "rgba(255,255,255,0.06)", color: "rgba(240,245,250,0.5)" }}>Cancel</button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setAdding(true)}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl mt-2 mb-6"
          style={{ background: "rgba(167,139,250,0.09)", border: "1px dashed rgba(167,139,250,0.4)" }}>
          <Plus size={16} color="#a78bfa" />
          <span style={{ color: "#a78bfa", fontWeight: 700, fontSize: 14 }}>Add Capital Purchase</span>
        </button>
      )}
    </div>
  );
}

/* ──────────────────────────────────────────
   EQUIPMENT LOG TAB
────────────────────────────────────────── */
function EquipmentLog({ items, setItems }: { items: EquipmentPurchase[]; setItems: (v: EquipmentPurchase[]) => void }) {
  const [filterFreq, setFilterFreq] = useState<"all" | "once" | "monthly" | "yearly">("all");
  const [adding,     setAdding]     = useState(false);
  const [newItem,    setNewItem]    = useState<Partial<EquipmentPurchase>>({ name: "", cost: 0, date: "", frequency: "yearly", category: "Gear" });

  const filtered   = filterFreq === "all" ? items : items.filter(i => i.frequency === filterFreq);
  const freqColor  = { once: GOLD, monthly: TEAL, yearly: CORAL } as Record<string, string>;
  const freqLabel  = { once: "One-time", monthly: "Monthly", yearly: "Yearly" };
  const totalByFreq = (freq: string) => items.filter(i => i.frequency === freq).reduce((s, i) => s + i.cost, 0);

  const addItem = () => {
    if (!newItem.name || !newItem.date) return;
    setItems([...items, { ...newItem, id: Date.now().toString() } as EquipmentPurchase]);
    setNewItem({ name: "", cost: 0, date: "", frequency: "yearly", category: "Gear" });
    setAdding(false);
  };

  return (
    <div>
      <div className="grid grid-cols-3 gap-2 mb-5">
        {(["once", "monthly", "yearly"] as const).map(freq => (
          <div key={freq} className="p-3 rounded-2xl text-center" style={{ background: CARD, border: "1px solid rgba(255,255,255,0.07)" }}>
            <div style={{ color: freqColor[freq], fontWeight: 900, fontSize: 14 }}>{formatINR(totalByFreq(freq))}</div>
            <div style={{ color: "rgba(240,245,250,0.45)", fontSize: 10, marginTop: 2 }}>{freqLabel[freq]}</div>
          </div>
        ))}
      </div>
      <div className="flex gap-2 mb-4 overflow-x-auto pb-1">
        {(["all", "once", "monthly", "yearly"] as const).map(f => (
          <button key={f} onClick={() => setFilterFreq(f)}
            className="px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap"
            style={{ background: filterFreq === f ? CORAL : "rgba(255,255,255,0.06)", color: filterFreq === f ? "#fff" : "rgba(240,245,250,0.5)" }}>
            {f === "all" ? "All" : freqLabel[f]}
          </button>
        ))}
      </div>
      {filtered.map(item => (
        <div key={item.id} className="flex items-center gap-3 p-4 rounded-2xl mb-2"
          style={{ background: CARD, border: "1px solid rgba(255,255,255,0.06)" }}>
          <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: `${freqColor[item.frequency]}18` }}>
            <Package size={18} color={freqColor[item.frequency]} />
          </div>
          <div className="flex-1 min-w-0">
            <div style={{ color: "#f0f5fa", fontWeight: 700, fontSize: 14 }}>{item.name}</div>
            <div style={{ color: "rgba(240,245,250,0.45)", fontSize: 11 }}>{formatDate(item.date)} · {item.category}</div>
          </div>
          <div className="text-right flex-shrink-0">
            <div style={{ color: freqColor[item.frequency], fontWeight: 900, fontSize: 15 }}>{formatINR(item.cost)}</div>
            <span className="text-xs px-2 py-0.5 rounded-full"
              style={{ background: `${freqColor[item.frequency]}18`, color: freqColor[item.frequency] }}>
              {freqLabel[item.frequency]}
            </span>
          </div>
        </div>
      ))}
      {adding ? (
        <div className="p-4 rounded-2xl mt-3" style={{ background: "rgba(0,180,166,0.07)", border: "1px solid rgba(0,180,166,0.2)" }}>
          <div className="mb-3">
            <label style={{ color: "rgba(240,245,250,0.5)", fontSize: 12, display: "block", marginBottom: 4, fontWeight: 600 }}>Item Name *</label>
            <input value={newItem.name} onChange={e => setNewItem(p => ({ ...p, name: e.target.value }))}
              placeholder="e.g. Engine Oil" className="w-full p-3 rounded-xl outline-none"
              style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", color: "#fff", fontSize: 14 }} />
          </div>
          <div className="grid grid-cols-2 gap-3 mb-3">
            <div>
              <label style={{ color: "rgba(240,245,250,0.5)", fontSize: 12, display: "block", marginBottom: 4, fontWeight: 600 }}>Cost (₹)</label>
              <input type="number" value={newItem.cost || ""} onChange={e => setNewItem(p => ({ ...p, cost: parseFloat(e.target.value) || 0 }))}
                placeholder="0" className="w-full p-3 rounded-xl outline-none"
                style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "#fff", fontSize: 14 }} />
            </div>
            <div>
              <label style={{ color: "rgba(240,245,250,0.5)", fontSize: 12, display: "block", marginBottom: 4, fontWeight: 600 }}>Type</label>
              <select value={newItem.frequency} onChange={e => setNewItem(p => ({ ...p, frequency: e.target.value as any }))}
                className="w-full p-3 rounded-xl outline-none"
                style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.12)", color: "#fff", fontSize: 13 }}>
                <option value="yearly">Yearly</option>
                <option value="once">One-time</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>
          </div>
          <DatePickerInput label="Purchase Date *" value={newItem.date ?? ""} onChange={v => setNewItem(p => ({ ...p, date: v }))} />
          <div className="flex gap-2 mt-3">
            <button type="button" onClick={addItem} className="flex-1 py-3 rounded-xl font-bold text-sm" style={{ background: TEAL, color: "#fff" }}>✓ Add</button>
            <button type="button" onClick={() => setAdding(false)} className="px-4 py-3 rounded-xl text-sm" style={{ background: "rgba(255,255,255,0.06)", color: "rgba(240,245,250,0.5)" }}>Cancel</button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setAdding(true)}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl mt-3"
          style={{ background: "rgba(255,209,102,0.08)", border: "1px dashed rgba(255,209,102,0.35)" }}>
          <Plus size={16} color={GOLD} />
          <span style={{ color: GOLD, fontWeight: 700, fontSize: 14 }}>Add Equipment Purchase</span>
        </button>
      )}
    </div>
  );
}

/* ──────────────────────────────────────────
   MAIN SCREEN
────────────────────────────────────────── */
type TabId = "engine" | "generator" | "battery" | "nets" | "investment" | "equipment";

export function MaintenanceScreen({ onClose, equipmentPurchases, onEquipmentChange }: Props) {
  const [tab, setTab]               = useState<TabId>("engine");
  const [engines, setEngines]       = useState<MachineRecord[]>(defaultEngines);
  const [generators, setGenerators] = useState<MachineRecord[]>(defaultGenerators);
  const [batteries, setBatteries]   = useState<MachineRecord[]>(defaultBatteries);
  const [addingMachine, setAddingMachine] = useState(false);
  const [newMachineName, setNewMachineName] = useState("");
  const [newMachineModel, setNewMachineModel] = useState("");

  const updateEngine    = (r: MachineRecord) => setEngines(p => p.map(e => e.id === r.id ? r : e));
  const updateGenerator = (r: MachineRecord) => setGenerators(p => p.map(e => e.id === r.id ? r : e));
  const updateBattery   = (r: MachineRecord) => setBatteries(p => p.map(e => e.id === r.id ? r : e));

  const addMachine = () => {
    if (!newMachineName) return;
    const base: MachineRecord = { id: Date.now().toString(), name: newMachineName, model: newMachineModel, installedDate: "", lastServiceDate: "", nextServiceDate: "", lastOilChangeDate: "", nextOilChangeDue: "", notes: "", history: [] };
    if (tab === "engine")    setEngines(p => [...p, base]);
    else if (tab === "generator") setGenerators(p => [...p, base]);
    else if (tab === "battery")   setBatteries(p => [...p, base]);
    setNewMachineName(""); setNewMachineModel(""); setAddingMachine(false);
  };

  const tabs: Array<{ id: TabId; label: string; icon: React.ReactNode; color: string }> = [
    { id: "engine",     label: "Engine",     icon: <Wrench size={13} />,  color: CORAL  },
    { id: "generator",  label: "Generator",  icon: <Zap size={13} />,     color: TEAL   },
    { id: "battery",    label: "Battery",    icon: <Battery size={13} />, color: GOLD   },
    { id: "nets",       label: "Nets",       icon: <Fish size={13} />,    color: "#34d399" },
    { id: "investment", label: "Investment", icon: <Users size={13} />,   color: PURPLE },
    { id: "equipment",  label: "Expenses",   icon: <Package size={13} />, color: "#f472b6" },
  ];

  const machineTab = tab === "engine" || tab === "generator" || tab === "battery";
  const currentRecords = tab === "engine" ? engines : tab === "generator" ? generators : batteries;
  const currentUpdate  = tab === "engine" ? updateEngine : tab === "generator" ? updateGenerator : updateBattery;
  const currentColor   = tabs.find(t => t.id === tab)?.color || CORAL;

  return (
    <div className="absolute inset-0 z-50 flex flex-col" style={{ background: NAVY }}>
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 flex-shrink-0"
        style={{ background: "#0D2545", borderBottom: "1px solid rgba(255,255,255,0.09)" }}>
        <div>
          <div style={{ color: "#fff", fontWeight: 900, fontSize: 18 }}>🔧 Maintenance</div>
          <div style={{ color: "rgba(240,245,250,0.45)", fontSize: 11 }}>Engine · Nets · Investment · Expenses</div>
        </div>
        <button type="button" onClick={onClose}
          className="w-10 h-10 rounded-full flex items-center justify-center"
          style={{ background: "rgba(255,255,255,0.08)" }}>
          <X size={20} color="#fff" />
        </button>
      </div>

      {/* Tab bar — 2 rows of 3 */}
      <div className="grid grid-cols-3 gap-1 px-3 py-2 flex-shrink-0"
        style={{ background: "#0D1E35", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className="py-2 rounded-xl flex items-center justify-center gap-1 transition-all"
            style={{
              background: tab === t.id ? `${t.color}18` : "transparent",
              border: tab === t.id ? `1.5px solid ${t.color}40` : "1.5px solid transparent",
              color: tab === t.id ? t.color : "rgba(240,245,250,0.4)",
              fontSize: 11, fontWeight: tab === t.id ? 800 : 500,
            }}>
            {t.icon} <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-4 pt-4">
        {tab === "nets"       && <FishingNetsTab />}
        {tab === "investment" && <InvestmentSplitTab />}
        {tab === "equipment"  && <EquipmentLog items={equipmentPurchases} setItems={onEquipmentChange} />}

        {machineTab && (
          <>
            {currentRecords.some(r => r.nextServiceDate && (daysUntil(r.nextServiceDate) ?? 99) < 30) && (
              <div className="p-3 rounded-2xl mb-4 flex items-center gap-3"
                style={{ background: "rgba(255,107,53,0.1)", border: "1px solid rgba(255,107,53,0.25)" }}>
                <span style={{ fontSize: 18 }}>⚠️</span>
                <span style={{ color: CORAL, fontSize: 13, fontWeight: 700 }}>Service due soon — check dates below</span>
              </div>
            )}
            {currentRecords.map(r => (
              <MachineCard key={r.id} record={r} onUpdate={currentUpdate} type={tab as "engine" | "generator" | "battery"} />
            ))}
            {addingMachine ? (
              <div className="p-4 rounded-2xl mb-4" style={{ background: `${currentColor}09`, border: `1px solid ${currentColor}25` }}>
                <div className="mb-3">
                  <label style={{ color: "rgba(240,245,250,0.5)", fontSize: 12, display: "block", marginBottom: 4, fontWeight: 600 }}>Name *</label>
                  <input value={newMachineName} onChange={e => setNewMachineName(e.target.value)}
                    placeholder={tab === "engine" ? "e.g. Auxiliary Engine" : tab === "generator" ? "e.g. Backup Generator" : "e.g. Battery 2"}
                    className="w-full p-3 rounded-xl outline-none"
                    style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", color: "#fff", fontSize: 14 }} />
                </div>
                <div className="mb-4">
                  <label style={{ color: "rgba(240,245,250,0.5)", fontSize: 12, display: "block", marginBottom: 4, fontWeight: 600 }}>Model / Make</label>
                  <input value={newMachineModel} onChange={e => setNewMachineModel(e.target.value)}
                    placeholder="e.g. Yanmar 4JH5E"
                    className="w-full p-3 rounded-xl outline-none"
                    style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", color: "#fff", fontSize: 14 }} />
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={addMachine} className="flex-1 py-3 rounded-xl font-bold text-sm" style={{ background: currentColor, color: "#fff" }}>✓ Add</button>
                  <button type="button" onClick={() => setAddingMachine(false)} className="px-4 py-3 rounded-xl text-sm" style={{ background: "rgba(255,255,255,0.06)", color: "rgba(240,245,250,0.5)" }}>Cancel</button>
                </div>
              </div>
            ) : (
              <button type="button" onClick={() => setAddingMachine(true)}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl mb-8"
                style={{ background: `${currentColor}0A`, border: `1px dashed ${currentColor}40` }}>
                <Plus size={16} color={currentColor} />
                <span style={{ color: currentColor, fontWeight: 700, fontSize: 14 }}>
                  Add {tab === "engine" ? "Engine" : tab === "generator" ? "Generator" : "Battery"}
                </span>
              </button>
            )}
          </>
        )}
        <div style={{ height: 40 }} />
      </div>
    </div>
  );
}
