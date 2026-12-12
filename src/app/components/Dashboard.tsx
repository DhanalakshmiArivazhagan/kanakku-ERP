import { useState } from "react";
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";
import { Bell, Fuel, Fish, Wallet, TrendingUp, TrendingDown, Check } from "lucide-react";
import type { Vessel, Trip } from "./types";
import { documentDaysLeft, useVesselDocuments } from "../lib/documents";

interface Props {
  vessel: Vessel;
  trips: Trip[];
  onNewTrip: () => void;
  onMarkHarbourPaid: (tripIds: string[]) => void;
}

const CORAL = "#FF6B35";
const TEAL = "#00B4A6";
const GOLD = "#FFD166";

function formatINR(n: number) {
  if (!isFinite(n)) return "₹0";
  return "₹" + Math.round(n).toLocaleString("en-IN");
}

function RingWidget({ value, max }: { value: number; max: number }) {
  const pct = Math.min(max > 0 ? (value / max) * 100 : 0, 100);
  const r = 44;
  const circ = 2 * Math.PI * r;
  const dash = (pct / 100) * circ;
  return (
    <svg width="120" height="120" viewBox="0 0 110 110">
      <circle cx="55" cy="55" r={r} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="10" />
      <circle cx="55" cy="55" r={r} fill="none" stroke={CORAL} strokeWidth="10"
        strokeDasharray={`${dash} ${circ}`} strokeDashoffset={circ / 4} strokeLinecap="round" />
      <text x="55" y="50" textAnchor="middle" fill="#fff" fontSize="20" fontWeight="800">{value}</text>
      <text x="55" y="67" textAnchor="middle" fill="rgba(240,245,250,0.55)" fontSize="10">trips</text>
    </svg>
  );
}

function AlertBadge({ label, days }: { label: string; days: number }) {
  const color = days < 15 ? "#d4183d" : days < 30 ? GOLD : "#22c55e";
  const bg = days < 15 ? "rgba(212,24,61,0.1)" : days < 30 ? "rgba(255,209,102,0.1)" : "rgba(34,197,94,0.1)";
  return (
    <div className="flex items-center justify-between py-3 px-4 rounded-xl mb-2"
      style={{ background: bg, border: `1px solid ${color}30` }}>
      <div className="flex items-center gap-2">
        <div style={{ width: 8, height: 8, borderRadius: 4, background: color }} />
        <span style={{ color: "#f0f5fa", fontSize: 13, fontWeight: 600 }}>{label}</span>
      </div>
      <span style={{ color, fontSize: 12, fontWeight: 700 }}>
        {days < 0 ? `${Math.abs(days)}d overdue` : `${days}d`}
      </span>
    </div>
  );
}

export function Dashboard({ vessel, trips, onMarkHarbourPaid }: Props) {
  const { docs, error: documentError } = useVesselDocuments(vessel.id);
  const [receivedAnimId, setReceivedAnimId] = useState<string | null>(null);

  const now = new Date();
  const monthTrips = trips.filter(t => {
    if (!t.startDate) return false;
    const d = new Date(t.startDate);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  });

  const totalRevenue      = monthTrips.reduce((s, t) => s + t.fishSoldAmount, 0);
  const totalExpenditure  = monthTrips.reduce((s, t) => s + t.fuelCost + t.iceCost + t.rationTotal + t.commissionAmount + t.travelExpenditure + t.miscExpenses, 0);
  const netProfit         = totalRevenue - totalExpenditure;
  const pendingTrips      = trips.filter(t => !t.harbourPaid);
  const pendingHarbour    = pendingTrips.reduce((s, t) => s + t.commissionAmount, 0);
  const totalDaysAtSea    = monthTrips.reduce((s, t) => s + t.days, 0);
  const totalWorkers      = monthTrips.reduce((s, t) => s + t.workers, 0);
  const lastTrip          = trips[trips.length - 1];

  const salaryData = lastTrip
    ? [{ name: "Owner", value: lastTrip.ownerPct }, { name: "Workers", value: lastTrip.workerPct }]
    : [{ name: "Owner", value: 60 }, { name: "Workers", value: 40 }];

  const cardBg  = "#0D1E35";
  const textSub = "rgba(240,245,250,0.55)";
  const border  = "rgba(255,255,255,0.07)";

  const handleMarkReceived = (ids: string[]) => {
    ids.forEach(id => setReceivedAnimId(id));
    setTimeout(() => {
      onMarkHarbourPaid(ids);
      setReceivedAnimId(null);
    }, 600);
  };

  return (
    <div className="pb-32 px-4 pt-4" style={{ background: "#0A1628" }}>

      {/* ── Vessel Identity Card ── */}
      <div className="rounded-3xl p-5 mb-4 relative overflow-hidden"
        style={{ background: "linear-gradient(135deg, #0D2545 0%, #0A3060 100%)", border: `1px solid ${border}` }}>
        <div className="absolute top-0 right-0 w-40 h-40 rounded-full opacity-10"
          style={{ background: CORAL, transform: "translate(30%,-30%)" }} />
        <div className="flex items-start justify-between">
          <div>
            <div style={{ color: "rgba(240,245,250,0.5)", fontSize: 11, marginBottom: 2 }}>⚓ Active Vessel</div>
            <div style={{ color: "#fff", fontSize: 26, fontWeight: 900 }}>{vessel.displayName}</div>
            <div style={{ color: "rgba(240,245,250,0.45)", fontSize: 12, marginTop: 2 }}>{vessel.regNumber}</div>
            <div className="mt-3 inline-flex items-center gap-1 px-3 py-1 rounded-full"
              style={{ background: vessel.category === "BOAT" ? "rgba(255,107,53,0.18)" : "rgba(0,180,166,0.18)" }}>
              <span style={{ fontSize: 14 }}>{vessel.category === "BOAT" ? "⛵" : "🚣"}</span>
              <span style={{ color: vessel.category === "BOAT" ? CORAL : TEAL, fontSize: 12, fontWeight: 700 }}>
                {vessel.category} · Category {vessel.category === "BOAT" ? 1 : 2}
              </span>
            </div>
          </div>
          <span style={{ fontSize: 44 }}>{vessel.category === "BOAT" ? "⛵" : "🚣"}</span>
        </div>
      </div>

      {/* ── Monthly Summary ── */}
      <div className="rounded-3xl p-5 mb-4" style={{ background: cardBg, border: `1px solid ${border}` }}>
        <div className="flex items-center justify-between mb-4">
          <h3 style={{ color: "#f0f5fa", fontWeight: 800, fontSize: 16 }}>Monthly Summary</h3>
          <span style={{ color: textSub, fontSize: 12 }}>
            {now.toLocaleString("en-IN", { month: "long", year: "numeric" })}
          </span>
        </div>
        <div className="flex items-center justify-around">
          <RingWidget value={monthTrips.length} max={8} />
          <div className="flex flex-col gap-4">
            <div className="text-center">
              <div style={{ color: TEAL, fontSize: 22, fontWeight: 900 }}>{totalDaysAtSea}</div>
              <div style={{ color: textSub, fontSize: 11 }}>Days at Sea</div>
            </div>
            <div className="text-center">
              <div style={{ color: GOLD, fontSize: 22, fontWeight: 900 }}>{totalWorkers}</div>
              <div style={{ color: textSub, fontSize: 11 }}>Workers</div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Financial Snapshot ── */}
      <div className="rounded-3xl p-5 mb-4" style={{ background: cardBg, border: `1px solid ${border}` }}>
        <h3 style={{ color: "#f0f5fa", fontWeight: 800, fontSize: 16, marginBottom: 16 }}>Financial Snapshot</h3>
        <div className="grid grid-cols-2 gap-3">
          {[
            { label: "Revenue",      value: totalRevenue,     icon: <TrendingUp size={15} />,   color: TEAL },
            { label: "Expenditure",  value: totalExpenditure, icon: <TrendingDown size={15} />, color: "#d4183d" },
            { label: "Net Profit",   value: netProfit,        icon: <Wallet size={15} />,        color: netProfit >= 0 ? "#22c55e" : "#d4183d" },
            { label: "Pending",      value: pendingHarbour,   icon: <Fish size={15} />,          color: GOLD },
          ].map(item => (
            <div key={item.label} className="rounded-2xl p-4" style={{ background: "rgba(255,255,255,0.04)" }}>
              <div className="flex items-center gap-1 mb-2" style={{ color: item.color }}>
                {item.icon}
                <span style={{ fontSize: 11, fontWeight: 600 }}>{item.label}</span>
              </div>
              <div style={{ color: "#f0f5fa", fontWeight: 900, fontSize: 17 }}>{formatINR(item.value)}</div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Fuel Summary ── */}
      <div className="rounded-3xl p-5 mb-4" style={{ background: cardBg, border: `1px solid ${border}` }}>
        <div className="flex items-center gap-2 mb-4">
          <Fuel size={18} color={CORAL} />
          <h3 style={{ color: "#f0f5fa", fontWeight: 800, fontSize: 16 }}>Fuel Summary</h3>
        </div>
        {vessel.category === "BOAT" ? (
          <div className="rounded-2xl p-4"
            style={{ background: "rgba(255,107,53,0.09)", border: "1px solid rgba(255,107,53,0.2)" }}>
            <div style={{ color: textSub, fontSize: 12, marginBottom: 4 }}>🛢 Diesel</div>
            <div className="flex justify-between">
              <div>
                <div style={{ color: "#f0f5fa", fontWeight: 800, fontSize: 18 }}>
                  {monthTrips.reduce((s, t) => s + (t.dieselLitres || 0), 0)} L
                </div>
                <div style={{ color: textSub, fontSize: 11 }}>Total litres</div>
              </div>
              <div className="text-right">
                <div style={{ color: CORAL, fontWeight: 800, fontSize: 18 }}>
                  {formatINR(monthTrips.reduce((s, t) => s + t.fuelCost, 0))}
                </div>
                <div style={{ color: textSub, fontSize: 11 }}>Total cost</div>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="rounded-2xl p-4" style={{ background: "rgba(0,180,166,0.09)", border: "1px solid rgba(0,180,166,0.2)" }}>
              <div style={{ color: textSub, fontSize: 12, marginBottom: 4 }}>🪣 Kerosine</div>
              <div style={{ color: TEAL, fontWeight: 900, fontSize: 18 }}>
                {monthTrips.reduce((s, t) => s + (t.kerosineCans || 0), 0)} cans
              </div>
            </div>
            <div className="rounded-2xl p-4" style={{ background: "rgba(255,209,102,0.09)", border: "1px solid rgba(255,209,102,0.2)" }}>
              <div style={{ color: textSub, fontSize: 12, marginBottom: 4 }}>⛽ Petrol</div>
              <div style={{ color: GOLD, fontWeight: 900, fontSize: 18 }}>
                {monthTrips.reduce((s, t) => s + (t.petrolLitres || 0), 0)} L
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── Salary Distribution ── */}
      <div className="rounded-3xl p-5 mb-4" style={{ background: cardBg, border: `1px solid ${border}` }}>
        <div className="flex items-center justify-between mb-3">
          <h3 style={{ color: "#f0f5fa", fontWeight: 800, fontSize: 16 }}>Salary Split</h3>
          {lastTrip && (
            <span style={{ color: textSub, fontSize: 12 }}>Last trip #{lastTrip.tripNumber}</span>
          )}
        </div>
        {lastTrip ? (
          <div className="flex items-center gap-4">
            <div style={{ width: 90, height: 90, flexShrink: 0 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie key="salary-pie" data={salaryData} cx="50%" cy="50%" innerRadius={26} outerRadius={40} isAnimationActive={false}
                    dataKey="value" startAngle={90} endAngle={-270}>
                    <Cell key="owner" fill={CORAL} />
                    <Cell key="workers" fill={TEAL} />
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between mb-2 p-2 rounded-xl"
                style={{ background: "rgba(255,107,53,0.08)" }}>
                <div className="flex items-center gap-2">
                  <div style={{ width: 10, height: 10, borderRadius: 2, background: CORAL }} />
                  <span style={{ color: "#f0f5fa", fontSize: 13, fontWeight: 700 }}>
                    Owner{lastTrip.owners > 1 ? `s (×${lastTrip.owners})` : ""} {lastTrip.ownerPct}%
                  </span>
                </div>
                <span style={{ color: CORAL, fontWeight: 900, fontSize: 13 }}>{formatINR(lastTrip.ownerShare)}</span>
              </div>
              {lastTrip.owners > 1 && (
                <div className="mb-2 px-3 py-1.5 rounded-xl"
                  style={{ background: "rgba(255,107,53,0.05)", border: "1px solid rgba(255,107,53,0.15)" }}>
                  <span style={{ color: "rgba(240,245,250,0.5)", fontSize: 11 }}>Per owner: </span>
                  <span style={{ color: CORAL, fontWeight: 800, fontSize: 13 }}>{formatINR(lastTrip.perOwnerShare)}</span>
                </div>
              )}
              <div className="flex items-center justify-between p-2 rounded-xl"
                style={{ background: "rgba(0,180,166,0.08)" }}>
                <div className="flex items-center gap-2">
                  <div style={{ width: 10, height: 10, borderRadius: 2, background: TEAL }} />
                  <span style={{ color: "#f0f5fa", fontSize: 13, fontWeight: 700 }}>Workers {lastTrip.workerPct}%</span>
                </div>
                <span style={{ color: TEAL, fontWeight: 900, fontSize: 13 }}>{formatINR(lastTrip.workersShare)}</span>
              </div>
              <div className="mt-2 px-3 py-1.5 rounded-xl"
                style={{ background: "rgba(0,180,166,0.05)", border: "1px solid rgba(0,180,166,0.15)" }}>
                <span style={{ color: "rgba(240,245,250,0.5)", fontSize: 11 }}>Per worker: </span>
                <span style={{ color: TEAL, fontWeight: 800, fontSize: 13 }}>{formatINR(lastTrip.perWorkerShare)}</span>
              </div>
            </div>
          </div>
        ) : (
          <p style={{ color: textSub, fontSize: 13 }}>No trips yet — add a trip to see salary breakdown.</p>
        )}
      </div>

      {/* ── Alerts ── */}
      <div className="rounded-3xl p-5 mb-4" style={{ background: cardBg, border: `1px solid ${border}` }}>
        <div className="flex items-center gap-2 mb-4">
          <Bell size={18} color={GOLD} />
          <h3 style={{ color: "#f0f5fa", fontWeight: 800, fontSize: 16 }}>Document Alerts</h3>
        </div>
        {documentError && <p role="alert" className="text-sm text-red-300">{documentError}</p>}
        {docs.map(doc => {
          const days = documentDaysLeft(doc.expiryDate);
          return days === null
            ? <p key={doc.id} className="mb-2 text-sm text-slate-400">{doc.label}: set expiry date in Profile</p>
            : <AlertBadge key={doc.id} label={doc.label} days={days} />;
        })}
      </div>

      {/* ── Harbour Pending Panel ── */}
      {pendingTrips.length > 0 && (
        <div className="rounded-3xl p-5 mb-4"
          style={{ background: "rgba(255,107,53,0.1)", border: "1.5px solid rgba(255,107,53,0.28)" }}>
          <div className="flex items-center gap-2 mb-1">
            <Fish size={18} color={CORAL} />
            <h3 style={{ color: CORAL, fontWeight: 800, fontSize: 16 }}>Harbour Commission to Be Settled</h3>
          </div>
          <div style={{ color: "#fff", fontWeight: 900, fontSize: 30 }}>{formatINR(pendingHarbour)}</div>
          <div style={{ color: "rgba(240,245,250,0.55)", fontSize: 12, marginBottom: 14 }}>
            {pendingTrips.length} trip{pendingTrips.length > 1 ? "s" : ""} unsettled. Commission is already deducted from total fish sales.
          </div>

          {/* Per-trip breakdown */}
          <div className="flex flex-col gap-2 mb-4">
            {pendingTrips.map(t => (
              <div key={t.id}
                className="flex items-center justify-between px-3 py-2.5 rounded-2xl transition-all"
                style={{
                  background: receivedAnimId === t.id ? "rgba(34,197,94,0.15)" : "rgba(255,255,255,0.07)",
                  border: `1px solid ${receivedAnimId === t.id ? "rgba(34,197,94,0.4)" : "rgba(255,255,255,0.1)"}`,
                }}>
                <div>
                  <div style={{ color: "#f0f5fa", fontWeight: 700, fontSize: 13 }}>Trip #{t.tripNumber}</div>
                  <div style={{ color: "rgba(240,245,250,0.45)", fontSize: 11 }}>
                    {t.startDate} → {t.endDate}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span style={{ color: GOLD, fontWeight: 900, fontSize: 15 }}>{formatINR(t.commissionAmount)}</span>
                  <button
                    onClick={() => handleMarkReceived([t.id])}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-xl transition-all"
                    style={{
                      background: receivedAnimId === t.id ? "rgba(34,197,94,0.3)" : "rgba(34,197,94,0.15)",
                      border: "1px solid rgba(34,197,94,0.35)",
                      color: "#22c55e", fontSize: 12, fontWeight: 700,
                    }}>
                    <Check size={13} /> {receivedAnimId === t.id ? "Settled" : "Mark Settled"}
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Mark all button — only show if more than 1 pending */}
          {pendingTrips.length > 1 && (
            <button
              onClick={() => handleMarkReceived(pendingTrips.map(t => t.id))}
              className="w-full py-3 rounded-2xl flex items-center justify-center gap-2"
              style={{ background: "#22c55e", color: "#fff", fontWeight: 800, fontSize: 15 }}>
              <Check size={18} /> Mark All as Settled ({formatINR(pendingHarbour)})
            </button>
          )}
        </div>
      )}

      {/* ── Last Trip ── */}
      {lastTrip && (
        <div className="rounded-3xl p-5 mb-4" style={{ background: cardBg, border: `1px solid ${border}` }}>
          <div className="flex items-center justify-between mb-3">
            <h3 style={{ color: "#f0f5fa", fontWeight: 800, fontSize: 16 }}>Last Trip #{lastTrip.tripNumber}</h3>
            <span className="px-3 py-1 rounded-full text-xs font-bold"
              style={{
                background: lastTrip.netAfterDeductions >= 0 ? "rgba(34,197,94,0.12)" : "rgba(212,24,61,0.12)",
                color: lastTrip.netAfterDeductions >= 0 ? "#22c55e" : "#d4183d",
              }}>
              {lastTrip.netAfterDeductions >= 0 ? "+" : ""}{formatINR(lastTrip.netAfterDeductions)}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <div style={{ color: textSub, fontSize: 11 }}>Days</div>
              <div style={{ color: "#f0f5fa", fontWeight: 700 }}>{lastTrip.days}</div>
            </div>
            <div>
              <div style={{ color: textSub, fontSize: 11 }}>Workers</div>
              <div style={{ color: "#f0f5fa", fontWeight: 700 }}>{lastTrip.workers}</div>
            </div>
            <div>
              <div style={{ color: textSub, fontSize: 11 }}>
                Owner{lastTrip.owners > 1 ? "s" : ""}
              </div>
              <div style={{ color: "#f0f5fa", fontWeight: 700 }}>{lastTrip.owners}</div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 mt-3">
            <div className="p-3 rounded-xl" style={{ background: "rgba(255,107,53,0.07)" }}>
              <div style={{ color: textSub, fontSize: 11 }}>Per Owner</div>
              <div style={{ color: CORAL, fontWeight: 800, fontSize: 15 }}>{formatINR(lastTrip.perOwnerShare)}</div>
            </div>
            <div className="p-3 rounded-xl" style={{ background: "rgba(0,180,166,0.07)" }}>
              <div style={{ color: textSub, fontSize: 11 }}>Per Worker</div>
              <div style={{ color: TEAL, fontWeight: 800, fontSize: 15 }}>{formatINR(lastTrip.perWorkerShare)}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
