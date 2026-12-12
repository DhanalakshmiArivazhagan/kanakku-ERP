import { useEffect, useState } from "react";
import { createReportPDF } from "../lib/reportPdf";
import { parseCalendarDate } from "../lib/dates";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line,
} from "recharts";
import { Share2, Download, MessageCircle, FileText } from "lucide-react";
import type { Trip, EquipmentPurchase, Vessel } from "./types";

interface Props {
  trips: Trip[];
  equipmentPurchases: EquipmentPurchase[];
  vessel?: Vessel;
}

const CORAL = "#FF6B35";
const TEAL = "#00B4A6";
const GOLD = "#FFD166";
const NAVY_CARD = "#0D1E35";

function formatINR(n: number) {
  if (n >= 100000) return "₹" + (n / 100000).toFixed(1) + "L";
  if (n >= 1000) return "₹" + (n / 1000).toFixed(1) + "K";
  return "₹" + Math.round(n);
}
function formatINRFull(n: number) {
  return "₹" + Math.round(n).toLocaleString("en-IN");
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_FULL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/* ────── CSV Utility ────── */
function buildCSV(headers: string[], rows: (string | number)[][]): string {
  const escape = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const lines = [headers.map(escape).join(","), ...rows.map(row => row.map(escape).join(","))];
  return lines.join("\n");
}

function downloadCSV(csv: string, filename: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

/* ────── WhatsApp share ────── */
function shareWhatsApp(text: string) {
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
}

/* ────── Export Panel ────── */
function ExportPanel({
  trips, period, label, equipmentPurchases, vessel,
}: {
  trips: Trip[]; period: "monthly" | "yearly"; label: string;
  equipmentPurchases: EquipmentPurchase[];
  vessel?: Vessel;
}) {
  const [month, setMonth] = useState(new Date().getMonth());
  const [year, setYear] = useState(new Date().getFullYear());
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState("");
  const [pdfFile, setPdfFile] = useState<{ url: string; filename: string } | null>(null);
  useEffect(() => () => { if (pdfFile) URL.revokeObjectURL(pdfFile.url); }, [pdfFile]);

  const years = Array.from(new Set(trips.map(t => parseCalendarDate(t.startDate)?.getFullYear()).filter((value): value is number => value !== undefined))).sort();
  if (!years.includes(year)) years.push(year);

  const filteredTrips =
    period === "monthly"
      ? trips.filter(t => {
          const d = parseCalendarDate(t.startDate);
          return d?.getMonth() === month && d?.getFullYear() === year;
        })
      : trips.filter(t => parseCalendarDate(t.startDate)?.getFullYear() === year);

  // Equipment/yearly extra costs — only shown in yearly view
  const yearlyExtras = period === "yearly"
    ? equipmentPurchases.filter(e => {
        if (!e.date) return false;
        return parseCalendarDate(e.date)?.getFullYear() === year;
      })
    : [];
  const yearlyExtrasTotal = yearlyExtras.reduce((s, e) => s + e.cost, 0);

  const totalRevenue = filteredTrips.reduce((s, t) => s + t.fishSoldAmount, 0);
  const totalFuel = filteredTrips.reduce((s, t) => s + t.fuelCost, 0);
  const totalIce = filteredTrips.reduce((s, t) => s + t.iceCost, 0);
  const totalRation = filteredTrips.reduce((s, t) => s + t.rationTotal, 0);
  const totalCommission = filteredTrips.reduce((s, t) => s + t.commissionAmount, 0);
  const totalNet = filteredTrips.reduce((s, t) => s + t.netAfterDeductions, 0);
  const totalOwner = filteredTrips.reduce((s, t) => s + t.ownerShare, 0);
  const totalWorkers = filteredTrips.reduce((s, t) => s + t.workersShare, 0);
  const totalDays = filteredTrips.reduce((s, t) => s + t.days, 0);

  const periodLabel = period === "monthly"
    ? `${MONTHS_FULL[month]} ${year}`
    : `Year ${year}`;

  const summaryLines = [
    `🐟 KANAKU — ${periodLabel} Summary`,
    `━━━━━━━━━━━━━━━━━━━━━━━━`,
    `Total Trips: ${filteredTrips.length}`,
    `Days at Sea: ${totalDays}`,
    ``,
    `💰 Revenue: ${formatINRFull(totalRevenue)}`,
    `⛽ Fuel: ${formatINRFull(totalFuel)}`,
    `🧊 Ice: ${formatINRFull(totalIce)}`,
    `🍱 Ration: ${formatINRFull(totalRation)}`,
    `🐟 Commission: ${formatINRFull(totalCommission)}`,
    ``,
    `✅ Net Profit: ${formatINRFull(totalNet)}`,
    `👤 Owner Share: ${formatINRFull(totalOwner)}`,
    `👥 Workers Share: ${formatINRFull(totalWorkers)}`,
    ``,
    `Shared from KANAKU App`,
  ].join("\n");

  const handleCSV = () => {
    const headers = ["Trip #", "Start Date", "End Date", "Days", "Workers", "Fish Sold", "Fuel", "Ice", "Ration", "Commission", "Net", "Owner", "Workers Share", "Per Worker", "Harbour Paid"];
    const rows = filteredTrips.map(t => [
      t.tripNumber, t.startDate, t.endDate, t.days, t.workers,
      t.fishSoldAmount, t.fuelCost, t.iceCost, t.rationTotal, t.commissionAmount,
      t.netAfterDeductions, t.ownerShare, t.workersShare, t.perWorkerShare,
      t.harbourPaid ? "Yes" : "No",
    ]);
    downloadCSV(buildCSV(headers, rows), `KANAKU_${periodLabel.replace(/ /g, "_")}.csv`);
  };

  const handlePDF = async () => {
    if (pdfBusy) return;
    setPdfBusy(true); setPdfError("");
    try {
      const blob = await createReportPDF(filteredTrips, yearlyExtras, periodLabel, vessel);
      const url = URL.createObjectURL(blob);
      const filename = "KANAKU_" + periodLabel.replace(/ /g, "_") + ".pdf";
      setPdfFile({ url, filename });
      const link = document.createElement("a"); link.href = url; link.download = filename; link.click();
    } catch { setPdfError("PDF could not be generated. Please retry; your saved records are unchanged."); }
    finally { setPdfBusy(false); }
  };

  return (
    <div className="rounded-3xl overflow-hidden mb-4" style={{ background: NAVY_CARD, border: "1px solid rgba(255,255,255,0.07)" }}>
      <div className="p-4">
        {/* Period selector */}
        <div className="flex gap-3 mb-4 items-end">
          {period === "monthly" && (
            <div className="flex-1">
              <label style={{ color: "rgba(240,245,250,0.5)", fontSize: 11, display: "block", marginBottom: 4, fontWeight: 600 }}>Month</label>
              <select value={month} onChange={e => setMonth(parseInt(e.target.value))}
                className="w-full p-2.5 rounded-xl outline-none"
                style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.12)", color: "#fff", fontSize: 13 }}>
                {MONTHS_FULL.map((m, i) => <option key={i} value={i}>{m}</option>)}
              </select>
            </div>
          )}
          <div className={period === "monthly" ? "flex-1" : "flex-1"}>
            <label style={{ color: "rgba(240,245,250,0.5)", fontSize: 11, display: "block", marginBottom: 4, fontWeight: 600 }}>Year</label>
            <select value={year} onChange={e => setYear(parseInt(e.target.value))}
              className="w-full p-2.5 rounded-xl outline-none"
              style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.12)", color: "#fff", fontSize: 13 }}>
              {years.map(y => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
        </div>

        {/* Summary cards */}
        <div style={{ color: "rgba(240,245,250,0.5)", fontSize: 12, fontWeight: 700, marginBottom: 10 }}>
          {periodLabel} — {filteredTrips.length} trips
        </div>
        <div className="grid grid-cols-2 gap-2 mb-4">
          {[
            { label: "Revenue", val: totalRevenue, color: TEAL },
            { label: "Net Profit", val: totalNet, color: totalNet >= 0 ? "#22c55e" : "#d4183d" },
            { label: "Owner Share", val: totalOwner, color: CORAL },
            { label: "Workers Share", val: totalWorkers, color: GOLD },
          ].map(item => (
            <div key={item.label} className="p-3 rounded-2xl" style={{ background: "rgba(255,255,255,0.04)" }}>
              <div style={{ color: "rgba(240,245,250,0.45)", fontSize: 10 }}>{item.label}</div>
              <div style={{ color: item.color, fontWeight: 900, fontSize: 16 }}>{formatINRFull(item.val)}</div>
            </div>
          ))}
        </div>

        {filteredTrips.length === 0 && (
          <div className="text-center py-6" style={{ color: "rgba(240,245,250,0.4)", fontSize: 13 }}>
            No trips for {periodLabel}
          </div>
        )}

        {/* Yearly Extra Expenses — engine, nets, equipment, paint, etc. */}
        {period === "yearly" && (
          <div className="mt-2">
            <div className="flex items-center justify-between mb-2">
              <span style={{ color: "rgba(240,245,250,0.55)", fontSize: 12, fontWeight: 700, letterSpacing: 0.5 }}>
                ⚡ YEARLY EXTRA EXPENSES
              </span>
              <span style={{ color: "#a78bfa", fontWeight: 900, fontSize: 14 }}>
                {formatINRFull(yearlyExtrasTotal)}
              </span>
            </div>
            <div style={{ color: "rgba(240,245,250,0.4)", fontSize: 11, marginBottom: 8 }}>
              Engine, nets, paint, shipyard — not deducted from trips
            </div>
            {yearlyExtras.length === 0 ? (
              <div style={{ color: "rgba(240,245,250,0.35)", fontSize: 12, fontStyle: "italic" }}>
                No equipment purchases recorded for {year}. Add them in Maintenance → Equipment Log.
              </div>
            ) : (
              yearlyExtras.map(e => (
                <div key={e.id} className="flex items-center justify-between py-2"
                  style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                  <div>
                    <span style={{ color: "#f0f5fa", fontSize: 13 }}>{e.name}</span>
                    <span className="ml-2 px-1.5 py-0.5 rounded text-xs"
                      style={{ background: "rgba(167,139,250,0.15)", color: "#a78bfa" }}>
                      {e.frequency}
                    </span>
                  </div>
                  <span style={{ color: "#a78bfa", fontWeight: 700, fontSize: 13 }}>{formatINRFull(e.cost)}</span>
                </div>
              ))
            )}
            {yearlyExtras.length > 0 && (
              <div className="flex justify-between pt-3 mt-1"
                style={{ borderTop: "2px solid rgba(167,139,250,0.25)" }}>
                <span style={{ color: "#f0f5fa", fontWeight: 800, fontSize: 14 }}>
                  Total Year Cost (trips + extras)
                </span>
                <span style={{ color: "#a78bfa", fontWeight: 900, fontSize: 16 }}>
                  {formatINRFull(
                    filteredTrips.reduce((s, t) => s + t.fishSoldAmount - t.netAfterDeductions, 0)
                    + yearlyExtrasTotal
                  )}
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Export buttons */}
      <div className="px-4 pb-4">
        {pdfError && <p role="alert" className="mb-3 text-xs text-red-200">{pdfError}</p>}
        {pdfFile && <a href={pdfFile.url} download={pdfFile.filename} className="mb-3 block text-xs text-teal-200 underline">PDF ready — tap here if the download did not start</a>}
        <div style={{ color: "rgba(240,245,250,0.5)", fontSize: 11, fontWeight: 700, marginBottom: 8, letterSpacing: 0.5 }}>EXPORT & SHARE</div>
        <div className="grid grid-cols-2 gap-2">
          <button onClick={handleCSV}
            disabled={filteredTrips.length === 0}
            className="flex items-center justify-center gap-2 py-3 rounded-2xl"
            style={{ background: filteredTrips.length > 0 ? "rgba(0,180,166,0.12)" : "rgba(255,255,255,0.04)", border: `1px solid ${filteredTrips.length > 0 ? "rgba(0,180,166,0.3)" : "rgba(255,255,255,0.06)"}`, color: filteredTrips.length > 0 ? TEAL : "rgba(240,245,250,0.25)", fontSize: 13, fontWeight: 700 }}>
            <Download size={16} /> Excel / CSV
          </button>
          <button onClick={handlePDF}
            disabled={pdfBusy || (filteredTrips.length === 0 && yearlyExtras.length === 0)}
            className="flex items-center justify-center gap-2 py-3 rounded-2xl"
            style={{ background: filteredTrips.length > 0 ? "rgba(255,107,53,0.12)" : "rgba(255,255,255,0.04)", border: `1px solid ${filteredTrips.length > 0 ? "rgba(255,107,53,0.3)" : "rgba(255,255,255,0.06)"}`, color: filteredTrips.length > 0 ? CORAL : "rgba(240,245,250,0.25)", fontSize: 13, fontWeight: 700 }}>
            <FileText size={16} /> {pdfBusy ? "Creating PDF…" : "Download PDF"}
          </button>
          <button onClick={() => shareWhatsApp(summaryLines)}
            disabled={filteredTrips.length === 0}
            className="col-span-2 flex items-center justify-center gap-2 py-3 rounded-2xl"
            style={{ background: filteredTrips.length > 0 ? "rgba(37,211,102,0.12)" : "rgba(255,255,255,0.04)", border: `1px solid ${filteredTrips.length > 0 ? "rgba(37,211,102,0.3)" : "rgba(255,255,255,0.06)"}`, color: filteredTrips.length > 0 ? "#25d366" : "rgba(240,245,250,0.25)", fontSize: 13, fontWeight: 700 }}>
            <MessageCircle size={16} /> Share on WhatsApp
          </button>
        </div>
      </div>
    </div>
  );
}

/* ────── Main Reports ────── */
export function Reports({ trips, equipmentPurchases, vessel }: Props) {
  const [tab, setTab] = useState(0);
  const tabs = ["Monthly", "Fuel", "Salary", "Harbour", "Export"];

  const monthlyData = MONTHS.map((month, i) => {
    const mt = trips.filter(t => parseCalendarDate(t.startDate)?.getMonth() === i);
    return {
      month,
      revenue: mt.reduce((s, t) => s + t.fishSoldAmount, 0),
      expenditure: mt.reduce((s, t) => s + t.fishSoldAmount - t.netAfterDeductions, 0),
      trips: mt.length,
    };
  }).filter(d => d.revenue > 0 || d.trips > 0);

  const fuelData = trips.map((t, idx) => ({ id: `fuel-${t.id ?? idx}`, trip: `#${t.tripNumber}`, fuel: Math.round(t.fuelCost), ice: Math.round(t.iceCost) }));
  const salaryData = trips.map((t, idx) => ({ id: `sal-${t.id ?? idx}`, trip: `#${t.tripNumber}`, owner: Math.round(t.ownerShare), workers: Math.round(t.workersShare) }));
  const harbourData = trips.map((t, idx) => ({ id: `hab-${t.id ?? idx}`, trip: `#${t.tripNumber}`, commission: Math.round(t.commissionAmount), paid: t.harbourPaid, fishSold: Math.round(t.fishSoldAmount) }));
  const totalPending = trips.filter(t => !t.harbourPaid).reduce((s, t) => s + t.commissionAmount, 0);

  const bestMonth = monthlyData.reduce((best, m) => m.revenue > (best?.revenue ?? 0) ? m : best, monthlyData[0]);

  const cardStyle: React.CSSProperties = { background: NAVY_CARD, border: "1px solid rgba(255,255,255,0.07)", borderRadius: 24 };
  const ttStyle = { background: "#0A1628", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 12, color: "#fff" };

  return (
    <div className="pb-32 px-4 pt-4" style={{ background: "#0A1628" }}>
      {/* Tabs */}
      <div className="flex gap-1 mb-5 p-1 rounded-2xl" style={{ background: "#0D1E35" }}>
        {tabs.map((t, i) => (
          <button key={t} onClick={() => setTab(i)}
            className="flex-1 py-2 rounded-xl text-xs font-bold transition-all"
            style={{ background: tab === i ? (i === 4 ? TEAL : CORAL) : "transparent", color: tab === i ? "#fff" : "rgba(240,245,250,0.45)" }}>
            {t}
          </button>
        ))}
      </div>

      {tab === 0 && (
        <>
          <div className="grid grid-cols-3 gap-3 mb-4">
            {[
              { label: "Best Month", val: bestMonth?.month || "—", sub: formatINR(bestMonth?.revenue || 0) },
              { label: "Avg Trip Cost", val: trips.length > 0 ? formatINR(trips.reduce((s, t) => s + t.fuelCost + t.iceCost + t.rationTotal, 0) / trips.length) : "₹0", sub: "per trip" },
              { label: "Avg Workers", val: trips.length > 0 ? Math.round(trips.reduce((s, t) => s + t.workers, 0) / trips.length) : 0, sub: "per trip" },
            ].map(item => (
              <div key={item.label} className="p-3 rounded-2xl text-center" style={cardStyle}>
                <div style={{ color: CORAL, fontWeight: 900, fontSize: 15 }}>{item.val}</div>
                <div style={{ color: "rgba(240,245,250,0.45)", fontSize: 9, marginTop: 2 }}>{item.label}</div>
                <div style={{ color: GOLD, fontSize: 10 }}>{item.sub}</div>
              </div>
            ))}
          </div>
          {monthlyData.length > 0 ? (
            <>
              <div className="p-4 rounded-3xl mb-4" style={cardStyle}>
                <div style={{ color: "#f0f5fa", fontWeight: 800, marginBottom: 12 }}>Revenue vs Expenditure</div>
                <ResponsiveContainer width="100%" height={180}>
                  <BarChart data={monthlyData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                    <CartesianGrid key="report-1-cartesiangrid" strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis key="report-2-xaxis" dataKey="month" tick={{ fill: "rgba(240,245,250,0.45)", fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis key="report-3-yaxis" tick={{ fill: "rgba(240,245,250,0.45)", fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={formatINR} />
                    <Tooltip key="report-4-tooltip" contentStyle={ttStyle} formatter={(v: number) => formatINR(v)} />
                    <Bar key="revenue" dataKey="revenue" fill={TEAL} radius={[4, 4, 0, 0]} name="Revenue" isAnimationActive={false} />
                    <Bar key="expenditure" dataKey="expenditure" fill={CORAL} radius={[4, 4, 0, 0]} name="Expenditure" isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="p-4 rounded-3xl mb-4" style={cardStyle}>
                <div style={{ color: "#f0f5fa", fontWeight: 800, marginBottom: 12 }}>Trips per Month</div>
                <ResponsiveContainer width="100%" height={120}>
                  <LineChart data={monthlyData}>
                    <CartesianGrid key="report-5-cartesiangrid" strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis key="report-6-xaxis" dataKey="month" tick={{ fill: "rgba(240,245,250,0.45)", fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis key="report-7-yaxis" tick={{ fill: "rgba(240,245,250,0.45)", fontSize: 10 }} axisLine={false} tickLine={false} />
                    <Tooltip key="report-8-tooltip" contentStyle={ttStyle} />
                    <Line key="trips" type="monotone" dataKey="trips" stroke={GOLD} strokeWidth={2.5} dot={{ fill: GOLD, r: 4 }} name="Trips" isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </>
          ) : (
            <div className="p-8 rounded-3xl text-center" style={cardStyle}>
              <div style={{ fontSize: 48 }}>📊</div>
              <p style={{ color: "rgba(240,245,250,0.45)", marginTop: 12 }}>No data yet. Add trips to see reports.</p>
            </div>
          )}
        </>
      )}

      {tab === 1 && (
        fuelData.length > 0 ? (
          <div className="p-4 rounded-3xl mb-4" style={cardStyle}>
            <div style={{ color: "#f0f5fa", fontWeight: 800, marginBottom: 12 }}>Fuel Cost per Trip</div>
            <ResponsiveContainer width="100%" height={Math.max(180, fuelData.length * 40)}>
              <BarChart data={fuelData} layout="vertical" margin={{ left: 8, right: 8 }}>
                <CartesianGrid key="report-9-cartesiangrid" strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis key="report-10-xaxis" type="number" tick={{ fill: "rgba(240,245,250,0.45)", fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={formatINR} />
                <YAxis key="report-11-yaxis" type="category" dataKey="trip" tick={{ fill: "rgba(240,245,250,0.45)", fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip key="report-12-tooltip" contentStyle={ttStyle} formatter={(v: number) => formatINR(v)} />
                <Bar key="fuel" dataKey="fuel" fill={CORAL} radius={[0, 4, 4, 0]} name="Fuel" stackId="a" isAnimationActive={false} />
                <Bar key="ice" dataKey="ice" fill="#60a5fa" radius={[0, 4, 4, 0]} name="Ice" stackId="a" isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : <div className="p-8 rounded-3xl text-center" style={cardStyle}><p style={{ color: "rgba(240,245,250,0.45)" }}>No fuel data yet.</p></div>
      )}

      {tab === 2 && (
        salaryData.length > 0 ? (
          <div className="p-4 rounded-3xl mb-4" style={cardStyle}>
            <div style={{ color: "#f0f5fa", fontWeight: 800, marginBottom: 16 }}>Salary History</div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr>
                    {["Trip", "Fish Sold", "Owner", "Workers", "Per Worker"].map(h => (
                      <th key={h} style={{ color: "rgba(240,245,250,0.4)", fontSize: 11, textAlign: "left", padding: "4px 6px", fontWeight: 600 }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {trips.slice().reverse().map(t => (
                    <tr key={t.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                      <td style={{ color: CORAL, fontWeight: 800, padding: "10px 6px", fontSize: 13 }}>#{t.tripNumber}</td>
                      <td style={{ color: TEAL, fontWeight: 700, padding: "10px 6px", fontSize: 12 }}>{formatINR(t.fishSoldAmount)}</td>
                      <td style={{ color: "#f0f5fa", padding: "10px 6px", fontSize: 12 }}>{formatINR(t.ownerShare)}</td>
                      <td style={{ color: "#f0f5fa", padding: "10px 6px", fontSize: 12 }}>{formatINR(t.workersShare)}</td>
                      <td style={{ color: GOLD, fontWeight: 700, padding: "10px 6px", fontSize: 12 }}>{formatINR(t.perWorkerShare)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : <div className="p-8 rounded-3xl text-center" style={cardStyle}><p style={{ color: "rgba(240,245,250,0.45)" }}>No salary data yet.</p></div>
      )}

      {tab === 3 && (
        <>
          {totalPending > 0 && (
            <div className="p-4 rounded-3xl mb-4"
              style={{ background: "rgba(212,24,61,0.1)", border: "1.5px solid rgba(212,24,61,0.3)", borderRadius: 24 }}>
              <div style={{ color: "#f0f5fa", fontWeight: 800, fontSize: 14, marginBottom: 4 }}>Total Pending</div>
              <div style={{ color: "#d4183d", fontWeight: 900, fontSize: 28 }}>₹{Math.round(totalPending).toLocaleString("en-IN")}</div>
            </div>
          )}
          {harbourData.length > 0 ? (
            harbourData.map((h) => (
              <div key={h.id} className="p-4 rounded-2xl mb-3 flex items-center justify-between" style={cardStyle}>
                <div>
                  <div style={{ color: CORAL, fontWeight: 800 }}>Trip {h.trip}</div>
                  <div style={{ color: "rgba(240,245,250,0.45)", fontSize: 12 }}>Fish: {formatINR(h.fishSold)}</div>
                </div>
                <div className="text-right">
                  <div style={{ color: GOLD, fontWeight: 900 }}>{formatINR(h.commission)}</div>
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold"
                    style={{ background: h.paid ? "rgba(34,197,94,0.1)" : "rgba(255,209,102,0.1)", color: h.paid ? "#22c55e" : GOLD }}>
                    {h.paid ? "Paid" : "Pending"}
                  </span>
                </div>
              </div>
            ))
          ) : <div className="p-8 rounded-3xl text-center" style={cardStyle}><p style={{ color: "rgba(240,245,250,0.45)" }}>No harbour data yet.</p></div>}
        </>
      )}

      {tab === 4 && (
        <>
          <div className="p-4 rounded-3xl mb-4" style={{ background: "rgba(0,180,166,0.06)", border: "1px solid rgba(0,180,166,0.15)", borderRadius: 24 }}>
            <div className="flex items-center gap-2 mb-2">
              <Share2 size={16} color={TEAL} />
              <span style={{ color: TEAL, fontWeight: 800, fontSize: 14 }}>Export & Share Reports</span>
            </div>
            <p style={{ color: "rgba(240,245,250,0.5)", fontSize: 12, lineHeight: 1.6 }}>
              Export trip data as Excel (CSV) or PDF. Share monthly/yearly summaries directly to WhatsApp or save to Google Drive.
            </p>
          </div>

          <div style={{ color: "rgba(240,245,250,0.5)", fontSize: 12, fontWeight: 700, marginBottom: 10, letterSpacing: 0.5 }}>MONTHLY REPORT</div>
          <ExportPanel trips={trips} period="monthly" label="Monthly" equipmentPurchases={equipmentPurchases} vessel={vessel} />

          <div style={{ color: "rgba(240,245,250,0.5)", fontSize: 12, fontWeight: 700, marginBottom: 10, marginTop: 8, letterSpacing: 0.5 }}>YEARLY REPORT</div>
          <ExportPanel trips={trips} period="yearly" label="Yearly" equipmentPurchases={equipmentPurchases} vessel={vessel} />
        </>
      )}
    </div>
  );
}
