import { useState } from "react";
import { X, Plus, Minus, Pencil, ChevronDown, ChevronUp } from "lucide-react";
import { DatePickerInput } from "./DatePicker";
import { tripCalendarDays } from "../lib/dates";
import { AUTOMATIC_BETA_ID, BETA_DAILY_RATE, isBetaLabel, withAutomaticTripBeta } from "../lib/tripBeta";
import { addSavedCrew, readCrewStore } from "../lib/crew";
import { SavedCrewSearch } from "./SavedCrewSearch";
import type { Trip, Vessel, RationItem } from "./types";

interface Props {
  vessel: Vessel;
  existingTrips: Trip[];
  onSave: (trip: Trip) => void;
  onClose: () => void;
}

const CORAL = "#FF6B35";
const TEAL  = "#00B4A6";
const GOLD  = "#FFD166";
const NAVY  = "#0A1628";

function formatINR(n: number) {
  if (isNaN(n) || !isFinite(n)) return "₹0";
  return "₹" + Math.round(n).toLocaleString("en-IN");
}

function NumInput({ value, onChange, placeholder, prefix }: {
  value: number | ""; onChange: (n: number) => void; placeholder?: string; prefix?: string;
}) {
  return (
    <div className="flex items-center gap-2 p-3 rounded-xl"
      style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.12)" }}>
      {prefix && <span style={{ color: "rgba(240,245,250,0.55)", fontSize: 13 }}>{prefix}</span>}
      <input
        type="number" inputMode="decimal" value={value}
        onChange={e => onChange(parseFloat(e.target.value) || 0)}
        placeholder={placeholder ?? "0"}
        className="flex-1 bg-transparent outline-none"
        style={{ color: "#fff", fontSize: 16, fontWeight: 700, minWidth: 0 }}
      />
    </div>
  );
}

function Stepper({ value, onChange, min = 1 }: { value: number; onChange: (n: number) => void; min?: number }) {
  return (
    <div className="flex items-center gap-3">
      <button type="button" onClick={() => onChange(Math.max(min, value - 1))}
        className="w-10 h-10 rounded-full flex items-center justify-center"
        style={{ background: "rgba(255,107,53,0.18)", border: "1.5px solid rgba(255,107,53,0.35)" }}>
        <Minus size={16} color={CORAL} />
      </button>
      <span style={{ color: "#fff", fontSize: 24, fontWeight: 900, minWidth: 36, textAlign: "center" }}>{value}</span>
      <button type="button" onClick={() => onChange(value + 1)}
        className="w-10 h-10 rounded-full flex items-center justify-center"
        style={{ background: "rgba(255,107,53,0.18)", border: "1.5px solid rgba(255,107,53,0.35)" }}>
        <Plus size={16} color={CORAL} />
      </button>
    </div>
  );
}

function Section({ title, emoji }: { title: string; emoji?: string }) {
  return (
    <div className="py-2 mb-4 mt-6" style={{ borderBottom: "2px solid rgba(0,180,166,0.22)" }}>
      <span style={{ color: TEAL, fontWeight: 800, fontSize: 13, letterSpacing: 0.8, textTransform: "uppercase" }}>
        {emoji} {title}
      </span>
    </div>
  );
}

function CalcBox({ formula, result }: { formula: string; result: number }) {
  return (
    <div className="mt-2 p-3 rounded-xl"
      style={{ background: "rgba(255,107,53,0.1)", border: "1px solid rgba(255,107,53,0.22)" }}>
      <div style={{ color: "rgba(240,245,250,0.5)", fontSize: 11 }}>{formula}</div>
      <div style={{ color: CORAL, fontWeight: 900, fontSize: 20 }}>{formatINR(result)}</div>
    </div>
  );
}

export function NewTripModal({ vessel, existingTrips, onSave, onClose }: Props) {
  /* Basics */
  const [startDate, setStartDate] = useState("");
  const [endDate,   setEndDate]   = useState("");
  const [initialCrew] = useState(() => {
    try { return { members: readCrewStore(vessel.id).crew, error: "" }; }
    catch { return { members: [], error: "Saved crew could not be loaded. Please reopen the trip form; do not clear browser data." }; }
  });
  const [crew, setCrew] = useState(initialCrew.members);
  const [selectedCrew, setSelectedCrew] = useState(() => initialCrew.members.map(member => member.id));
  const [crewName, setCrewName] = useState("");
  const [crewRole, setCrewRole] = useState("Fisherman");
  const [crewError, setCrewError] = useState(initialCrew.error);
  const workers = selectedCrew.length;
  const addCrew = () => {
    try {
      const member = addSavedCrew(vessel.id, crewName, crewRole);
      setCrew(previous => [...previous, member]);
      setSelectedCrew(previous => [...previous, member.id]);
      setCrewName(""); setCrewRole("Fisherman"); setCrewError("");
    } catch (error) { setCrewError(error instanceof Error ? error.message : "Crew could not be saved. Check available device storage."); }
  };

  /* Fuel — BOAT */
  const [dieselLitres, setDieselLitres] = useState(0);
  const [dieselPrice,  setDieselPrice]  = useState(95);

  /* Fuel — VALLAM */
  const [kerosineCans,  setKerosineCans]  = useState(0);
  const [kerosinePrice, setKerosinePrice] = useState(1200);
  const [petrolLitres,  setPetrolLitres]  = useState(0);
  const [petrolPrice,   setPetrolPrice]   = useState(108);

  /* Ice (BOAT only) */
  const [iceBlocks, setIceBlocks] = useState(0);
  const [icePrice,  setIcePrice]  = useState(300);

  /* Trip expenses */
  const [rationTitle,        setRationTitle]        = useState("EXPENSE");
  const [editingRationTitle, setEditingRationTitle] = useState(false);
  const [rationEntries, setRationItems] = useState<RationItem[]>([
    { id: "1", label: "Ration", amount: 0 },
    { id: "2", label: "Water Cans",    amount: 0 },
    { id: "3", label: "Miscellaneous", amount: 0 },
  ]);
  const [rationError, setRationError] = useState("");

  /* Manpower Agent */
  const [manpowerAgentName, setManpowerAgentName] = useState("");
  const [manpowerAgentFee,  setManpowerAgentFee]  = useState(0);

  /* Harbour */
  const [fishSold,      setFishSold]      = useState(0);
  const [commission, setCommission] = useState(150000);
  const [harbourPaid,   setHarbourPaid]   = useState(false);
  const [travel,        setTravel]        = useState(0);
  const [misc,          setMisc]          = useState(0);

  /* Salary — BOAT: % based; VALLAM: share based */
  const [ownerPct, setOwnerPct] = useState(60);
  const [owners,   setOwners]   = useState(1);
  // VALLAM share system
  const [engineShares,     setEngineShares]     = useState(1);
  const [vallamShares,     setVallamShares]      = useState(1);
  const [ownerExtraShares, setOwnerExtraShares]  = useState(1); // extra on top of 1 worker share

  /* UI */
  const [showSummary, setShowSummary] = useState(false);
  const [dateError, setDateError] = useState("");

  /* ── Calculations (trip-level only — no equipment/yearly costs here) ── */
  const days = tripCalendarDays(startDate, endDate);
  const rationItems = withAutomaticTripBeta(rationEntries, days, workers);

  const fuelCost = vessel.category === "BOAT"
    ? dieselLitres * dieselPrice
    : kerosineCans * kerosinePrice + petrolLitres * petrolPrice;

  const iceCost     = vessel.category === "BOAT" ? iceBlocks * icePrice : 0;
  const rationTotal = rationItems.reduce((s, i) => s + i.amount, 0);
  const workerPct = 100 - ownerPct;

  // Net = Fish sold − Fuel − Ice − Ration − Agent fee − Commission − Travel − Misc
  // Equipment costs (engine, nets…) are NOT deducted — they appear in yearly accounts
  const net = fishSold - fuelCost - iceCost - rationTotal - manpowerAgentFee - commission - travel - misc;

  // ── BOAT: percentage-based ──
  const workersShare = vessel.category === "BOAT" ? net * workerPct / 100 : 0;
  const ownerShare   = vessel.category === "BOAT" ? net * ownerPct  / 100 : 0;
  const perWorker    = vessel.category === "BOAT" && workers > 0 ? workersShare / workers : 0;
  const perOwner     = vessel.category === "BOAT" && owners  > 0 ? ownerShare  / owners  : 0;

  // ── VALLAM: share-based ──
  // Each worker: 1 share | Engine: engineShares | Vallam: vallamShares | Owner: 1 (worker share) + ownerExtraShares
  const ownerPersonalShares  = 1 + ownerExtraShares;
  const totalShares          = workers + engineShares + vallamShares + ownerPersonalShares;
  const perShare             = totalShares > 0 ? net / totalShares : 0;
  const v_engineAmount       = engineShares * perShare;
  const v_vallamAmount       = vallamShares * perShare;
  const v_ownerPersonal      = ownerPersonalShares * perShare;
  const v_ownerTotal         = v_engineAmount + v_vallamAmount + v_ownerPersonal; // engine+vallam+personal go to owner
  const v_workerEach         = perShare;                                           // 1 share per worker
  const v_workersTotal       = workers * perShare;

  /* Ration helpers */
  const addRationItem = () =>
    setRationItems(p => [...p, { id: Date.now().toString(), label: "New Item", amount: 0 }]);
  const removeRationItem = (id: string) =>
    setRationItems(p => p.filter(i => i.id !== id));
  const updateRationItem = (id: string, field: "label" | "amount", val: string | number) => {
    if (id === AUTOMATIC_BETA_ID) return;
    if (field === "label" && isBetaLabel(String(val))) {
      setRationError("BETA is calculated automatically from trip days and selected crew. Do not add a second BETA item.");
      return;
    }
    setRationError("");
    setRationItems(p => p.map(i => i.id === id ? { ...i, [field]: val } : i));
  };

  /* Save */
  const handleSave = () => {
    if (!days) { setDateError("Select valid start and end dates. End date cannot be before start date."); return; }
    if (!workers) { setCrewError("Select at least one crew member for this trip."); return; }
    const trip: Trip = {
      id: Date.now().toString(),
      vesselId: vessel.id,
      tripNumber: existingTrips.length + 1,
      startDate, endDate, days, workers, owners,
      crewMembers: crew.filter(member => selectedCrew.includes(member.id)).map(member => ({ id: member.id, name: member.name, role: member.role })),
      dieselLitres,  dieselPricePerLitre: dieselPrice,
      kerosineCans,  kerosinePricePerCan: kerosinePrice,
      petrolLitres,  petrolPricePerLitre: petrolPrice,
      iceBlocks,     icePricePerBlock: icePrice,
      rationTitle,   rationItems,
      manpowerAgentName, manpowerAgentFee,
      fishSoldAmount: fishSold, harbourCommissionPct: 0, harbourCommissionType: "fixed",
      harbourPaid, travelExpenditure: travel, miscExpenses: misc,
      ownerPct: vessel.category === "BOAT" ? ownerPct : 0,
      workerPct: vessel.category === "BOAT" ? workerPct : 0,
      fuelCost, iceCost, rationTotal, commissionAmount: commission,
      netAfterDeductions: net,
      ownerShare:   vessel.category === "BOAT" ? ownerShare   : v_ownerTotal,
      workersShare: vessel.category === "BOAT" ? workersShare : v_workersTotal,
      perWorkerShare: vessel.category === "BOAT" ? perWorker  : v_workerEach,
      perOwnerShare:  vessel.category === "BOAT" ? perOwner   : (owners > 0 ? v_ownerTotal / owners : 0),
      ...(vessel.category === "VALLAM" && {
        vallam_engineShares:     engineShares,
        vallam_vallamShares:     vallamShares,
        vallam_ownerExtraShares: ownerExtraShares,
        vallam_perShare:         perShare,
      }),
    };
    onSave(trip);
  };

  return (
    <div className="absolute inset-0 z-50 flex flex-col" style={{ background: NAVY }}>
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 flex-shrink-0"
        style={{ background: "#0D2545", borderBottom: "1px solid rgba(255,255,255,0.09)" }}>
        <div>
          <div style={{ color: "#fff", fontWeight: 900, fontSize: 18 }}>New Trip</div>
          <div style={{ color: "rgba(240,245,250,0.45)", fontSize: 12 }}>
            {vessel.displayName} · {vessel.category}
          </div>
        </div>
        <button type="button" onClick={onClose}
          className="w-10 h-10 rounded-full flex items-center justify-center"
          style={{ background: "rgba(255,255,255,0.08)" }}>
          <X size={20} color="#fff" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-2">

        {/* ── 1. Trip Basics ── */}
        <Section title="Trip Basics" emoji="📋" />
        <div className="grid grid-cols-2 gap-3 mb-3">
          <DatePickerInput label="Start Date" value={startDate} onChange={value => { setStartDate(value); setDateError(""); if (endDate && value > endDate) setEndDate(""); }} placeholder="Pick date" />
          <DatePickerInput label="End Date" value={endDate} min={startDate || undefined} onChange={value => { setEndDate(value); setDateError(""); }} placeholder="Pick date" />
        </div>
        {days > 0 && (
          <div className="mb-4 px-4 py-2 rounded-full inline-flex items-center gap-2"
            style={{ background: "rgba(0,180,166,0.13)", border: "1px solid rgba(0,180,166,0.3)" }}>
            <span style={{ color: TEAL, fontWeight: 900 }}>⛵ {days} {days === 1 ? "day" : "days"} at sea · includes start & end</span>
          </div>
        )}
        <div className="mb-6">
          <div className="mb-2 flex items-center justify-between"><h3 className="text-sm font-bold text-white">Crew for this trip</h3><span className="text-xs font-bold text-teal-200">{workers} / {crew.length} selected</span></div>
          <p className="mb-3 text-xs leading-relaxed text-slate-300">Your saved crew appears every trip. Unselect anyone on leave; they stay in your crew list.</p>
          {crew.length > 0 && <div className="mb-3 flex gap-4"><button type="button" onClick={() => setSelectedCrew(crew.map(member => member.id))} className="text-xs font-bold text-teal-200">Select all</button><button type="button" onClick={() => setSelectedCrew([])} className="text-xs text-slate-300">Unselect all</button></div>}
          <SavedCrewSearch crew={crew} selected={selectedCrew} onChange={setSelectedCrew} />
          {!crew.length && <p className="mb-3 rounded-xl bg-white/5 p-3 text-xs text-slate-300">Add your regular crew once below. They will be saved for all future trips.</p>}
          <div className="mt-4 space-y-2 rounded-xl border border-white/10 p-3"><h4 className="text-xs font-bold text-teal-200">Add a new crew member</h4><label className="block text-xs text-slate-300">Name<input value={crewName} maxLength={80} onChange={event => setCrewName(event.target.value)} className="mt-1 w-full rounded-lg border border-white/15 bg-[#132038] p-3 text-sm text-white" placeholder="Crew name" /></label><label className="block text-xs text-slate-300">Role<input value={crewRole} maxLength={80} onChange={event => setCrewRole(event.target.value)} className="mt-1 w-full rounded-lg border border-white/15 bg-[#132038] p-3 text-sm text-white" /></label><button type="button" onClick={addCrew} className="flex w-full items-center justify-center gap-2 rounded-lg bg-teal-300/15 p-3 text-xs font-bold text-teal-200"><Plus size={14} />Save crew & select</button></div>
          {crewError && <p role="alert" className="mt-3 text-xs text-red-200">{crewError}</p>}
          {days > 0 && workers > 0 && <div className="mt-3 rounded-xl border border-teal-300/20 p-3 text-xs text-slate-300">
            <p className="font-bold text-teal-200">Crew BETA: {formatINR(BETA_DAILY_RATE)} × {days} days × {workers} crew = {formatINR(BETA_DAILY_RATE * days * workers)}</p>
            <p className="mt-1">Per employee: {formatINR(BETA_DAILY_RATE * days)}. Included once in Expense Total below. Payroll records payment of this allowance; 2× BETA adds a separate employee top-up.</p>
          </div>}
        </div>

        {/* ── 2. Manpower Agent ── */}
        <Section title="Manpower Agent" emoji="🧑‍💼" />
        <div className="grid grid-cols-2 gap-3 mb-6">
          <div>
            <label style={{ color: "rgba(240,245,250,0.55)", fontSize: 12, display: "block", marginBottom: 6, fontWeight: 600 }}>Agent Name</label>
            <input value={manpowerAgentName} onChange={e => setManpowerAgentName(e.target.value)}
              placeholder="Agent / contractor"
              className="w-full p-3 rounded-xl outline-none"
              style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.12)", color: "#fff", fontSize: 14 }} />
          </div>
          <div>
            <label style={{ color: "rgba(240,245,250,0.55)", fontSize: 12, display: "block", marginBottom: 6, fontWeight: 600 }}>Agent Fee</label>
            <NumInput value={manpowerAgentFee} onChange={setManpowerAgentFee} placeholder="0" prefix="₹" />
          </div>
        </div>

        {/* ── 3. Fuel ── */}
        {vessel.category === "BOAT" ? (
          <>
            <Section title="Fuel — Diesel" emoji="⛽" />
            <div className="grid grid-cols-2 gap-3 mb-2">
              <div>
                <label style={{ color: "rgba(240,245,250,0.55)", fontSize: 12, display: "block", marginBottom: 6, fontWeight: 600 }}>Litres</label>
                <NumInput value={dieselLitres} onChange={setDieselLitres} prefix="L" />
              </div>
              <div>
                <label style={{ color: "rgba(240,245,250,0.55)", fontSize: 12, display: "block", marginBottom: 6, fontWeight: 600 }}>₹ / litre</label>
                <NumInput value={dieselPrice} onChange={setDieselPrice} prefix="₹" />
              </div>
            </div>
            <CalcBox formula={`${dieselLitres} L × ₹${dieselPrice}`} result={fuelCost} />
          </>
        ) : (
          <>
            <Section title="Fuel" emoji="⛽" />
            <div className="mb-3">
              <label style={{ color: "rgba(240,245,250,0.55)", fontSize: 12, display: "block", marginBottom: 6, fontWeight: 600 }}>🪣 Kerosine (cans, 1 can = 40 kg)</label>
              <div className="grid grid-cols-2 gap-3">
                <NumInput value={kerosineCans}  onChange={setKerosineCans}  prefix="cans" />
                <NumInput value={kerosinePrice} onChange={setKerosinePrice} prefix="₹/can" />
              </div>
              <CalcBox formula={`${kerosineCans} cans × ₹${kerosinePrice}`} result={kerosineCans * kerosinePrice} />
            </div>
            <div className="mb-4">
              <label style={{ color: "rgba(240,245,250,0.55)", fontSize: 12, display: "block", marginBottom: 6, fontWeight: 600 }}>⛽ Petrol (litres)</label>
              <div className="grid grid-cols-2 gap-3">
                <NumInput value={petrolLitres} onChange={setPetrolLitres} prefix="L" />
                <NumInput value={petrolPrice}  onChange={setPetrolPrice}  prefix="₹/L" />
              </div>
              <CalcBox formula={`${petrolLitres} L × ₹${petrolPrice}`} result={petrolLitres * petrolPrice} />
            </div>
          </>
        )}

        {/* ── 4. Ice (BOAT only) ── */}
        {vessel.category === "BOAT" && (
          <>
            <Section title="Ice" emoji="🧊" />
            <div className="grid grid-cols-2 gap-3 mb-2">
              <div>
                <label style={{ color: "rgba(240,245,250,0.55)", fontSize: 12, display: "block", marginBottom: 6, fontWeight: 600 }}>Blocks (1 = 40 kg)</label>
                <NumInput value={iceBlocks} onChange={setIceBlocks} prefix="blks" />
              </div>
              <div>
                <label style={{ color: "rgba(240,245,250,0.55)", fontSize: 12, display: "block", marginBottom: 6, fontWeight: 600 }}>₹ / block</label>
                <NumInput value={icePrice} onChange={setIcePrice} prefix="₹" />
              </div>
            </div>
            <CalcBox formula={`${iceBlocks} blocks × ₹${icePrice}`} result={iceCost} />
          </>
        )}

        {/* ── 5. Expense ── */}
        <div className="py-2 mb-4 mt-6" style={{ borderBottom: "2px solid rgba(0,180,166,0.22)" }}>
          <div className="flex items-center gap-2">
            {editingRationTitle ? (
              <input value={rationTitle} onChange={e => setRationTitle(e.target.value)}
                onBlur={() => setEditingRationTitle(false)} autoFocus
                className="bg-transparent outline-none"
                style={{ color: TEAL, fontWeight: 800, fontSize: 13, letterSpacing: 0.8 }} />
            ) : (
              <>
                <span style={{ color: TEAL, fontWeight: 800, fontSize: 13, letterSpacing: 0.8, textTransform: "uppercase" }}>
                  {rationTitle}
                </span>
                <button type="button" onClick={() => setEditingRationTitle(true)}>
                  <Pencil size={13} color={TEAL} />
                </button>
              </>
            )}
          </div>
        </div>
        {rationItems.map(item => (
          <div key={item.id} className="flex items-center gap-2 mb-3">
            <input value={item.label} readOnly={item.id === AUTOMATIC_BETA_ID} aria-label={item.id === AUTOMATIC_BETA_ID ? "Automatic BETA expense" : "Expense item name"} onChange={e => updateRationItem(item.id, "label", e.target.value)}
              className="flex-1 p-3 rounded-xl outline-none"
              style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.1)", color: "#fff", fontSize: 14, minWidth: 0 }} />
            <input type="number" readOnly={item.id === AUTOMATIC_BETA_ID} aria-label={item.id === AUTOMATIC_BETA_ID ? "Calculated total BETA amount" : `${item.label} amount`} value={item.id === AUTOMATIC_BETA_ID ? item.amount : item.amount || ""} onChange={e => updateRationItem(item.id, "amount", parseFloat(e.target.value) || 0)}
              placeholder="₹" className="w-24 p-3 rounded-xl outline-none text-right"
              style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.1)", color: "#fff", fontSize: 14 }} />
            <button type="button" disabled={item.id === AUTOMATIC_BETA_ID} aria-label={item.id === AUTOMATIC_BETA_ID ? "Calculated BETA cannot be removed" : `Remove ${item.label}`} onClick={() => removeRationItem(item.id)}
              className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
              style={{ background: "rgba(212,24,61,0.12)" }}>
              <X size={14} color="#d4183d" />
            </button>
          </div>
        ))}
        <p className="mb-3 text-xs text-teal-200">BETA updates automatically: ₹500 × {days} sea days × {workers} selected crew = {formatINR(BETA_DAILY_RATE * days * workers)} total ({formatINR(BETA_DAILY_RATE * days)} per head).</p>
        {rationError && <p role="alert" className="mb-3 text-xs text-red-300">{rationError}</p>}
        <button type="button" onClick={addRationItem}
          className="flex items-center gap-2 px-4 py-2 rounded-xl mb-2"
          style={{ background: "rgba(0,180,166,0.1)", border: "1px dashed rgba(0,180,166,0.4)" }}>
          <Plus size={14} color={TEAL} />
          <span style={{ color: TEAL, fontSize: 13, fontWeight: 700 }}>Add Item</span>
        </button>
        <div className="flex justify-between mt-2 mb-2 px-1">
          <span style={{ color: "rgba(240,245,250,0.55)", fontSize: 13 }}>Expense Total</span>
          <span style={{ color: GOLD, fontWeight: 900, fontSize: 16 }}>{formatINR(rationTotal)}</span>
        </div>

        {/* ── 6. Harbour & Commission ── */}
        <Section title="Harbour & Commission" emoji="🐟" />
        <div className="mb-4">
          <label style={{ color: "rgba(240,245,250,0.55)", fontSize: 12, display: "block", marginBottom: 6, fontWeight: 600 }}>Fish Sold Amount</label>
          <NumInput value={fishSold} onChange={setFishSold} prefix="₹" />
        </div>
        <div className="grid grid-cols-2 gap-3 mb-4">
          <div>
            <label style={{ color: "rgba(240,245,250,0.55)", fontSize: 12, display: "block", marginBottom: 6, fontWeight: 600 }}>Fixed harbour commission (₹)</label>
            <NumInput value={commission} onChange={setCommission} prefix="₹" />
          </div>
          <div>
            <label style={{ color: "rgba(240,245,250,0.55)", fontSize: 12, display: "block", marginBottom: 6, fontWeight: 600 }}>Commission deducted from fish sales</label>
            <div className="p-3 rounded-xl" style={{ background: "rgba(255,255,255,0.04)" }}>
              <span style={{ color: GOLD, fontWeight: 900, fontSize: 16 }}>{formatINR(commission)}</span>
            </div>
          </div>
        </div>
        <p className="mb-4 text-xs text-slate-400">Fixed amount per trip entry, independent of fish sales. Default ₹1,50,000; deducted once before profit sharing.</p>
        <div className="flex items-center gap-3 mb-4">
          <button type="button" onClick={() => setHarbourPaid(!harbourPaid)}
            className="px-5 py-2 rounded-full transition-all"
            style={{
              background: harbourPaid ? "rgba(34,197,94,0.13)" : "rgba(212,24,61,0.13)",
              border: `1.5px solid ${harbourPaid ? "#22c55e" : "#d4183d"}`,
              color: harbourPaid ? "#22c55e" : "#d4183d", fontWeight: 700,
            }}>
            {harbourPaid ? "✓ Paid" : "⏳ Pending"}
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3 mb-6">
          <div>
            <label style={{ color: "rgba(240,245,250,0.55)", fontSize: 12, display: "block", marginBottom: 6, fontWeight: 600 }}>Travel</label>
            <NumInput value={travel} onChange={setTravel} prefix="₹" />
          </div>
          <div>
            <label style={{ color: "rgba(240,245,250,0.55)", fontSize: 12, display: "block", marginBottom: 6, fontWeight: 600 }}>Misc.</label>
            <NumInput value={misc} onChange={setMisc} prefix="₹" />
          </div>
        </div>

        {/* ── 7. Salary Distribution ── */}
        <Section title="Salary Distribution" emoji="💰" />

        {/* Net display */}
        <div className="mb-5 p-4 rounded-2xl"
          style={{ background: "rgba(255,209,102,0.09)", border: "1px solid rgba(255,209,102,0.2)" }}>
          <div style={{ color: "rgba(240,245,250,0.55)", fontSize: 12 }}>Net after trip deductions</div>
          <div style={{ color: GOLD, fontWeight: 900, fontSize: 28 }}>{formatINR(net)}</div>
          <div style={{ color: "rgba(240,245,250,0.4)", fontSize: 11, marginTop: 4 }}>
            ⚡ Equipment & yearly costs are tracked separately in Maintenance
          </div>
        </div>

        {vessel.category === "BOAT" ? (
          /* ── BOAT: percentage-based ── */
          <>
            <div className="mb-4">
              <div className="flex justify-between mb-2">
                <span style={{ color: "rgba(240,245,250,0.55)", fontSize: 13 }}>Owner(s) %</span>
                <span style={{ color: CORAL, fontWeight: 800, fontSize: 14 }}>{ownerPct}%</span>
              </div>
              <input type="range" min={0} max={100} value={ownerPct}
                onChange={e => setOwnerPct(parseInt(e.target.value))}
                className="w-full" style={{ accentColor: CORAL }} />
              <div className="flex justify-between mt-1">
                <span style={{ color: "rgba(240,245,250,0.35)", fontSize: 11 }}>Workers: {workerPct}%</span>
                <span style={{ color: "rgba(240,245,250,0.35)", fontSize: 11 }}>Owner(s): {ownerPct}%</span>
              </div>
            </div>
            <div className="mb-5 p-4 rounded-2xl"
              style={{ background: "rgba(255,107,53,0.07)", border: "1px solid rgba(255,107,53,0.18)" }}>
              <div className="flex items-center justify-between">
                <div>
                  <div style={{ color: "rgba(240,245,250,0.55)", fontSize: 12, fontWeight: 600 }}>Number of Owners</div>
                  <div style={{ color: "rgba(240,245,250,0.4)", fontSize: 11, marginTop: 2 }}>Owner share ÷ owners</div>
                </div>
                <Stepper value={owners} onChange={setOwners} min={1} />
              </div>
              {owners > 1 && (
                <div className="mt-3 pt-3" style={{ borderTop: "1px solid rgba(255,107,53,0.2)" }}>
                  <div className="flex justify-between mt-1">
                    <span style={{ color: "rgba(240,245,250,0.55)", fontSize: 13 }}>Per owner (÷{owners})</span>
                    <span style={{ color: "#fff", fontWeight: 900, fontSize: 18 }}>{formatINR(perOwner)}</span>
                  </div>
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3 mb-2">
              <div className="p-3 rounded-2xl text-center" style={{ background: "rgba(255,107,53,0.08)", border: "1px solid rgba(255,107,53,0.15)" }}>
                <div style={{ color: CORAL, fontWeight: 900, fontSize: 16 }}>{formatINR(ownerShare)}</div>
                <div style={{ color: "rgba(240,245,250,0.45)", fontSize: 10, marginTop: 2 }}>Owner{owners > 1 ? "s" : ""} Total</div>
              </div>
              <div className="p-3 rounded-2xl text-center" style={{ background: "rgba(0,180,166,0.08)", border: "1px solid rgba(0,180,166,0.15)" }}>
                <div style={{ color: TEAL, fontWeight: 900, fontSize: 16 }}>{formatINR(workersShare)}</div>
                <div style={{ color: "rgba(240,245,250,0.45)", fontSize: 10, marginTop: 2 }}>Workers Total</div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 mb-6">
              {owners > 1 && (
                <div className="p-3 rounded-2xl text-center" style={{ background: "rgba(255,107,53,0.05)", border: "1px solid rgba(255,107,53,0.12)" }}>
                  <div style={{ color: CORAL, fontWeight: 900, fontSize: 16 }}>{formatINR(perOwner)}</div>
                  <div style={{ color: "rgba(240,245,250,0.45)", fontSize: 10, marginTop: 2 }}>Per Owner (÷{owners})</div>
                </div>
              )}
              <div className={`p-3 rounded-2xl text-center ${owners > 1 ? "" : "col-span-2"}`}
                style={{ background: "rgba(0,180,166,0.05)", border: "1px solid rgba(0,180,166,0.12)" }}>
                <div style={{ color: TEAL, fontWeight: 900, fontSize: 16 }}>{formatINR(perWorker)}</div>
                <div style={{ color: "rgba(240,245,250,0.45)", fontSize: 10, marginTop: 2 }}>Per Worker (÷{workers})</div>
              </div>
            </div>
          </>
        ) : (
          /* ── VALLAM: share-based ── */
          <>
            <div className="mb-4 p-4 rounded-2xl"
              style={{ background: "rgba(0,180,166,0.08)", border: "1px solid rgba(0,180,166,0.2)" }}>
              <div style={{ color: TEAL, fontWeight: 800, fontSize: 14, marginBottom: 8 }}>
                🚣 VALLAM Share System
              </div>
              <div style={{ color: "rgba(240,245,250,0.55)", fontSize: 12, lineHeight: 1.7 }}>
                Each worker = 1 share · Engine = {engineShares} share(s) · Vallam = {vallamShares} share(s) · Owner = 1 + {ownerExtraShares} extra = {ownerPersonalShares} shares
              </div>
            </div>

            {/* Shares config */}
            <div className="flex flex-col gap-4 mb-5">
              {[
                { label: "⚙️ Engine Shares", val: engineShares, set: setEngineShares, color: CORAL },
                { label: "🚣 Vallam Shares", val: vallamShares, set: setVallamShares, color: TEAL },
                { label: "👤 Owner Extra Shares (beyond 1 worker share)", val: ownerExtraShares, set: setOwnerExtraShares, color: GOLD },
              ].map(item => (
                <div key={item.label} className="flex items-center justify-between p-3 rounded-2xl"
                  style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }}>
                  <div>
                    <div style={{ color: "#f0f5fa", fontSize: 13, fontWeight: 600 }}>{item.label}</div>
                    <div style={{ color: item.color, fontWeight: 800, fontSize: 12 }}>= {formatINR(item.val * perShare)}</div>
                  </div>
                  <Stepper value={item.val} onChange={item.set} min={0} />
                </div>
              ))}
            </div>

            {/* Share summary table */}
            <div className="rounded-2xl overflow-hidden mb-5" style={{ border: "1px solid rgba(255,255,255,0.09)" }}>
              <div className="p-3" style={{ background: "rgba(255,255,255,0.04)", borderBottom: "1px solid rgba(255,255,255,0.07)" }}>
                <div className="flex justify-between">
                  <span style={{ color: "rgba(240,245,250,0.5)", fontSize: 12, fontWeight: 700 }}>Total Shares</span>
                  <span style={{ color: GOLD, fontWeight: 900, fontSize: 14 }}>{totalShares} shares</span>
                </div>
                <div className="flex justify-between mt-1">
                  <span style={{ color: "rgba(240,245,250,0.5)", fontSize: 12, fontWeight: 700 }}>Per Share Value</span>
                  <span style={{ color: GOLD, fontWeight: 900, fontSize: 14 }}>{formatINR(perShare)}</span>
                </div>
              </div>
              {[
                { label: `Workers (${workers} × 1 share)`,           val: v_workersTotal, sub: `Each worker: ${formatINR(v_workerEach)}`,            color: TEAL  },
                { label: `Engine (${engineShares} share)`,            val: v_engineAmount, sub: "→ goes to owner fund",                              color: CORAL },
                { label: `Vallam (${vallamShares} share)`,            val: v_vallamAmount, sub: "→ goes to owner fund",                              color: CORAL },
                { label: `Owner personal (${ownerPersonalShares} sh)`,val: v_ownerPersonal, sub: "1 worker share + extra",                           color: CORAL },
                { label: `Owner TOTAL`,                                val: v_ownerTotal,   sub: `Engine + Vallam + Personal${owners > 1 ? ` ÷${owners} = ${formatINR(v_ownerTotal / owners)}/owner` : ""}`, color: "#ff9d6c", bold: true },
              ].map(row => (
                <div key={row.label} className="flex items-center justify-between p-3"
                  style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                  <div>
                    <div style={{ color: "#f0f5fa", fontSize: 13, fontWeight: row.bold ? 800 : 500 }}>{row.label}</div>
                    <div style={{ color: "rgba(240,245,250,0.4)", fontSize: 11 }}>{row.sub}</div>
                  </div>
                  <span style={{ color: row.color, fontWeight: 900, fontSize: row.bold ? 18 : 15 }}>{formatINR(row.val)}</span>
                </div>
              ))}
            </div>

            {/* Number of owners (for VALLAM too) */}
            <div className="mb-6 p-3 rounded-2xl"
              style={{ background: "rgba(255,107,53,0.07)", border: "1px solid rgba(255,107,53,0.18)" }}>
              <div className="flex items-center justify-between">
                <div>
                  <div style={{ color: "rgba(240,245,250,0.55)", fontSize: 12, fontWeight: 600 }}>Number of Owners</div>
                  <div style={{ color: "rgba(240,245,250,0.4)", fontSize: 11 }}>Owner total ÷ owners = per person</div>
                </div>
                <Stepper value={owners} onChange={setOwners} min={1} />
              </div>
              {owners > 1 && (
                <div className="mt-3 pt-2" style={{ borderTop: "1px solid rgba(255,107,53,0.18)" }}>
                  <div className="flex justify-between">
                    <span style={{ color: "rgba(240,245,250,0.55)", fontSize: 13 }}>Per owner</span>
                    <span style={{ color: CORAL, fontWeight: 900, fontSize: 18 }}>{formatINR(v_ownerTotal / owners)}</span>
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {/* ── 8. Summary Preview ── */}
        <div className="rounded-3xl overflow-hidden mb-6" style={{ border: "1px solid rgba(255,255,255,0.09)" }}>
          <button type="button" className="w-full flex items-center justify-between p-4"
            onClick={() => setShowSummary(!showSummary)}
            style={{ background: "rgba(255,255,255,0.04)" }}>
            <span style={{ color: "#fff", fontWeight: 800 }}>📄 Summary Preview</span>
            {showSummary ? <ChevronUp size={18} color="rgba(240,245,250,0.4)" /> : <ChevronDown size={18} color="rgba(240,245,250,0.4)" />}
          </button>
          {showSummary && (
            <div className="p-4" style={{ background: "rgba(0,0,0,0.2)" }}>
              {([
                { label: "Fish Sold",                                    value: formatINR(fishSold) },
                { label: "Fuel",                                          value: formatINR(fuelCost) },
                vessel.category === "BOAT" && { label: "Ice",            value: formatINR(iceCost) },
                rationTotal > 0 && { label: "Expense",                   value: formatINR(rationTotal) },
                manpowerAgentFee > 0 && { label: `Agent (${manpowerAgentName || "Manpower"})`, value: formatINR(manpowerAgentFee) },
                { label: "Commission",                                    value: formatINR(commission) },
                travel > 0 && { label: "Travel",                         value: formatINR(travel) },
                misc > 0 && { label: "Misc",                             value: formatINR(misc) },
                { label: "Net (trip)",                                    value: formatINR(net), bold: true },
                { label: "Owner Share",                                   value: formatINR(ownerShare) },
                owners > 1 && { label: `Per Owner (÷${owners})`,         value: formatINR(perOwner) },
                { label: "Workers Share",                                 value: formatINR(workersShare) },
                workers > 0 && { label: `Per Worker (÷${workers})`,      value: formatINR(perWorker) },
              ] as Array<{ label: string; value: string; bold?: boolean } | false>)
                .filter(Boolean)
                .map((row: any) => (
                  <div key={row.label} className="flex justify-between py-2"
                    style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                    <span style={{ color: "rgba(240,245,250,0.55)", fontSize: 13 }}>{row.label}</span>
                    <span style={{ color: row.bold ? GOLD : "#fff", fontWeight: row.bold ? 900 : 600, fontSize: 13 }}>
                      {row.value}
                    </span>
                  </div>
                ))}
              <div className="mt-3 p-2 rounded-lg" style={{ background: "rgba(0,180,166,0.08)", border: "1px solid rgba(0,180,166,0.15)" }}>
                <span style={{ color: "rgba(240,245,250,0.5)", fontSize: 11 }}>
                  ⚡ Engine, nets, equipment costs → Maintenance → Yearly Accounts
                </span>
              </div>
            </div>
          )}
        </div>

        {dateError && <p role="alert" className="mb-3 rounded-xl border border-red-300/30 bg-red-950/40 p-3 text-sm text-red-200">{dateError}</p>}
        <button type="button" onClick={handleSave}
          className="w-full py-5 rounded-3xl flex items-center justify-center gap-2 mb-10"
          style={{ background: CORAL, color: "#fff", fontSize: 18, fontWeight: 900 }}>
          💾 Save Trip
        </button>
      </div>
    </div>
  );
}
