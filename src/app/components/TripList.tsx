import { useState } from "react";
import { Search, Trash2, ChevronDown, ChevronUp } from "lucide-react";
import type { Trip } from "./types";

interface Props {
  trips: Trip[];
  onDelete: (id: string) => void;
}

const CORAL = "#FF6B35";
const TEAL = "#00B4A6";
const GOLD = "#FFD166";

type Filter = "All" | "This Month" | "Last Month" | "This Year";

function formatINR(n: number) {
  return "₹" + Math.round(n).toLocaleString("en-IN");
}

function formatDate(s: string) {
  if (!s) return "—";
  const d = new Date(s);
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function applyFilter(trips: Trip[], filter: Filter): Trip[] {
  const now = new Date();
  const thisMonth = now.getMonth();
  const thisYear = now.getFullYear();
  const lastMonth = thisMonth === 0 ? 11 : thisMonth - 1;
  const lastMonthYear = thisMonth === 0 ? thisYear - 1 : thisYear;

  return trips.filter(t => {
    if (!t.startDate) return filter === "All";
    const d = new Date(t.startDate);
    if (filter === "This Month") return d.getMonth() === thisMonth && d.getFullYear() === thisYear;
    if (filter === "Last Month") return d.getMonth() === lastMonth && d.getFullYear() === lastMonthYear;
    if (filter === "This Year") return d.getFullYear() === thisYear;
    return true;
  });
}

export function TripList({ trips, onDelete }: Props) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("All");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);

  const filtered = applyFilter(trips, filter)
    .filter(t => search === "" || `Trip #${t.tripNumber}`.toLowerCase().includes(search.toLowerCase()) ||
      (t.startDate && formatDate(t.startDate).toLowerCase().includes(search.toLowerCase())))
    .slice().reverse();

  const handleDelete = (id: string) => {
    setPendingDelete(id);
    setTimeout(() => {
      onDelete(id);
      setPendingDelete(null);
    }, 400);
  };

  const filterCounts: Record<Filter, number> = {
    "All": trips.length,
    "This Month": applyFilter(trips, "This Month").length,
    "Last Month": applyFilter(trips, "Last Month").length,
    "This Year": applyFilter(trips, "This Year").length,
  };

  return (
    <div className="pb-32 px-4 pt-4" style={{ background: "#0A1628" }}>
      {/* Search */}
      <div className="flex items-center gap-3 mb-4 p-3 rounded-2xl" style={{ background: "#0D1E35", border: "1px solid rgba(255,255,255,0.07)" }}>
        <Search size={18} color="rgba(240,245,250,0.4)" />
        <input value={search} onChange={e => setSearch(e.target.value)}
          placeholder="Search trips..."
          className="flex-1 bg-transparent outline-none"
          style={{ color: "#f0f5fa", fontSize: 15 }} />
        {search && (
          <button onClick={() => setSearch("")} style={{ color: "rgba(240,245,250,0.4)", fontSize: 18, lineHeight: 1 }}>×</button>
        )}
      </div>

      {/* Filter chips */}
      <div className="flex gap-2 mb-5 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
        {(["All", "This Month", "Last Month", "This Year"] as Filter[]).map(f => (
          <button key={f} onClick={() => setFilter(f)}
            className="px-4 py-2 rounded-full whitespace-nowrap flex items-center gap-1.5 transition-all"
            style={{
              background: filter === f ? CORAL : "rgba(255,255,255,0.07)",
              color: filter === f ? "#fff" : "rgba(240,245,250,0.6)",
              border: filter === f ? "none" : "1px solid rgba(255,255,255,0.08)",
              fontSize: 13, fontWeight: 700,
            }}>
            {f}
            <span className="rounded-full px-1.5 py-0 text-xs"
              style={{ background: filter === f ? "rgba(255,255,255,0.25)" : "rgba(255,255,255,0.1)", fontSize: 11 }}>
              {filterCounts[f]}
            </span>
          </button>
        ))}
      </div>

      {/* Results info */}
      {filter !== "All" && (
        <div className="mb-3 px-1" style={{ color: "rgba(240,245,250,0.4)", fontSize: 12 }}>
          Showing {filtered.length} trip{filtered.length !== 1 ? "s" : ""} for <span style={{ color: TEAL }}>{filter}</span>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20">
          <span style={{ fontSize: 60 }}>⛵</span>
          <p style={{ color: "rgba(240,245,250,0.5)", marginTop: 12, fontSize: 16 }}>
            {filter !== "All" ? `No trips for ${filter}` : "No trips recorded yet"}
          </p>
          <p style={{ color: "rgba(240,245,250,0.35)", fontSize: 13 }}>
            {filter !== "All"
              ? <button onClick={() => setFilter("All")} style={{ color: TEAL }}>Show all trips</button>
              : "Tap + to add your first trip"}
          </p>
        </div>
      ) : (
        filtered.map(trip => (
          <div key={trip.id}
            className="mb-3 rounded-3xl overflow-hidden transition-all"
            style={{
              background: "#0D1E35",
              border: `1px solid ${pendingDelete === trip.id ? "rgba(212,24,61,0.5)" : "rgba(255,255,255,0.07)"}`,
              opacity: pendingDelete === trip.id ? 0.3 : 1,
              transform: pendingDelete === trip.id ? "scale(0.97)" : "scale(1)",
              transition: "all 0.3s ease",
            }}>
            <button className="w-full p-4 flex items-center justify-between"
              onClick={() => setExpandedId(expandedId === trip.id ? null : trip.id)}>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl flex items-center justify-center"
                  style={{ background: "rgba(255,107,53,0.15)" }}>
                  <span style={{ color: CORAL, fontWeight: 900, fontSize: 14 }}>#{trip.tripNumber}</span>
                </div>
                <div className="text-left">
                  <div style={{ color: "#f0f5fa", fontWeight: 800, fontSize: 15 }}>
                    {formatDate(trip.startDate)} → {formatDate(trip.endDate)}
                  </div>
                  <div style={{ color: "rgba(240,245,250,0.5)", fontSize: 12 }}>
                    {trip.days}d · {trip.workers} workers
                    {trip.crewMembers && <div className="mt-1 text-[11px] text-teal-200">{trip.crewMembers.map(member => member.name).join(", ")}</div>}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-3 py-1 rounded-full text-xs font-bold"
                  style={{
                    background: trip.netAfterDeductions >= 0 ? "rgba(34,197,94,0.12)" : "rgba(212,24,61,0.12)",
                    color: trip.netAfterDeductions >= 0 ? "#22c55e" : "#d4183d",
                  }}>
                  {trip.netAfterDeductions >= 0 ? "+" : ""}{formatINR(trip.netAfterDeductions)}
                </span>
                {expandedId === trip.id
                  ? <ChevronUp size={16} color="rgba(240,245,250,0.4)" />
                  : <ChevronDown size={16} color="rgba(240,245,250,0.4)" />}
              </div>
            </button>

            {expandedId === trip.id && (
              <div className="px-4 pb-4 border-t" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
                <div className="grid grid-cols-2 gap-3 mt-4 mb-4">
                  {[
                    { label: "Fish Sold", val: formatINR(trip.fishSoldAmount), color: TEAL },
                    { label: "Fuel", val: formatINR(trip.fuelCost), color: CORAL },
                    { label: "Ice", val: formatINR(trip.iceCost), color: "#60a5fa" },
                    { label: "Ration", val: formatINR(trip.rationTotal), color: GOLD },
                    { label: "Commission", val: formatINR(trip.commissionAmount), color: "rgba(240,245,250,0.6)" },
                    { label: "Per Worker", val: formatINR(trip.perWorkerShare), color: "#22c55e" },
                  ].map(item => (
                    <div key={item.label} className="p-3 rounded-xl" style={{ background: "rgba(255,255,255,0.04)" }}>
                      <div style={{ color: "rgba(240,245,250,0.5)", fontSize: 11 }}>{item.label}</div>
                      <div style={{ color: item.color, fontWeight: 800, fontSize: 15 }}>{item.val}</div>
                    </div>
                  ))}
                </div>

                {/* Salary breakdown */}
                <div className="rounded-2xl p-3 mb-3" style={{ background: "rgba(255,209,102,0.07)", border: "1px solid rgba(255,209,102,0.15)" }}>
                  <div style={{ color: "rgba(240,245,250,0.5)", fontSize: 11, marginBottom: 6 }}>
                    Salary Split — Owner(s) {trip.ownerPct}% / Workers {trip.workerPct}%
                  </div>
                  <div className="flex justify-between mb-1">
                    <span style={{ color: CORAL, fontWeight: 700, fontSize: 13 }}>
                      Owner{(trip.owners ?? 1) > 1 ? `s (×${trip.owners})` : ""}: {formatINR(trip.ownerShare)}
                    </span>
                    <span style={{ color: TEAL, fontWeight: 700, fontSize: 13 }}>
                      Workers: {formatINR(trip.workersShare)}
                    </span>
                  </div>
                  {(trip.owners ?? 1) > 1 && (
                    <div style={{ color: "rgba(240,245,250,0.5)", fontSize: 11, marginTop: 4 }}>
                      Per owner (÷{trip.owners}):&nbsp;
                      <span style={{ color: CORAL, fontWeight: 800 }}>{formatINR(trip.perOwnerShare)}</span>
                      &nbsp;&nbsp;|&nbsp;&nbsp;Per worker:&nbsp;
                      <span style={{ color: TEAL, fontWeight: 800 }}>{formatINR(trip.perWorkerShare)}</span>
                    </div>
                  )}
                  {(trip.owners ?? 1) === 1 && (
                    <div style={{ color: "rgba(240,245,250,0.5)", fontSize: 11, marginTop: 4 }}>
                      Per worker: <span style={{ color: TEAL, fontWeight: 800 }}>{formatINR(trip.perWorkerShare)}</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between">
                  <span className="px-3 py-1 rounded-full text-xs font-bold"
                    style={{
                      background: trip.harbourPaid ? "rgba(34,197,94,0.12)" : "rgba(255,209,102,0.12)",
                      color: trip.harbourPaid ? "#22c55e" : GOLD,
                    }}>
                    Harbour: {trip.harbourPaid ? "Paid ✓" : "Pending ⏳"}
                  </span>
                  <button
                    onClick={() => handleDelete(trip.id)}
                    className="flex items-center gap-1 px-3 py-2 rounded-xl"
                    style={{ background: "rgba(212,24,61,0.12)", color: "#d4183d", fontSize: 13, fontWeight: 700, border: "1px solid rgba(212,24,61,0.2)" }}>
                    <Trash2 size={13} /> Delete
                  </button>
                </div>
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );
}
