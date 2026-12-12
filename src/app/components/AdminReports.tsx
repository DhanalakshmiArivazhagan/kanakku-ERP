import { useState } from "react";
import { DatePickerInput } from "./DatePicker";
import { Download, FileSpreadsheet, FileText, Loader2 } from "lucide-react";
import { adminSnapshot, recordAudit, type AdminRole } from "../lib/admin";
import { adminReportPDFSections, buildAdminReport } from "../lib/adminReports";
import { downloadBrandedPDF } from "../lib/reportPdf";
import { Button } from "./ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { Input } from "./ui/input";
import { Label } from "./ui/label";

export function AdminReports({ role, snapshot, blocked, onExport }: {
  role: AdminRole; snapshot: ReturnType<typeof adminSnapshot>; blocked: boolean; onExport: () => void;
}) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  let preview;
  let rangeError = "";
  try { preview = buildAdminReport(snapshot, role, { from, to }); }
  catch (cause) { rangeError = cause instanceof Error ? cause.message : "Invalid date range."; }

  const download = async (format: "pdf" | "excel" | "both") => {
    if (busy || blocked) return;
    setBusy(true); setError(""); setMessage("");
    const completed: string[] = [];
    try {
      const report = buildAdminReport(adminSnapshot(), role, { from, to });
      const filename = `KANAKU-${role}-sandbox-report-${new Date().toISOString().slice(0, 10)}`;
      if (format === "pdf" || format === "both") {
        await downloadBrandedPDF(adminReportPDFSections(report), "Staff activity report", `${filename}.pdf`);
        completed.push("PDF");
        recordAudit(role, "Report exported", `${report.period} · PDF · ${role === "owner" ? "full sandbox" : "restricted"} report`);
      }
      if (format === "excel" || format === "both") {
        const { downloadAdminExcel } = await import("../lib/adminReportExcel");
        await downloadAdminExcel(report, `${filename}.xlsx`);
        completed.push("Excel");
        recordAudit(role, "Report exported", `${report.period} · Excel · ${role === "owner" ? "full sandbox" : "restricted"} report`);
      }
      setMessage(`${completed.join(" and ")} download${completed.length > 1 ? "s" : ""} started. ${format === "both" ? "Allow multiple downloads if your browser asks." : ""}`);
      onExport();
    } catch (cause) {
      setError(`${completed.length ? `${completed.join(" and ")} download already started. ` : ""}${cause instanceof Error ? cause.message : "Could not generate report."}`);
    } finally { setBusy(false); }
  };
  const summary = preview?.tables.find(table => table.name === "Summary");
  return <div className="dark space-y-5 text-slate-100">
    <Card>
      <CardHeader>
        <CardTitle>Reports & exports</CardTitle>
        <CardDescription>Subscription revenue, registrations and recorded activity in one review pack. Export a branded PDF, a multi-sheet Excel workbook, or both.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <DatePickerInput label="From date" value={from} max={to || undefined} onChange={setFrom} />
          <DatePickerInput label="To date" value={to} min={from || undefined} onChange={setTo} />
        </div>
        <div className="text-sm text-slate-400">Leave dates blank for all time. Receipt dates and audit event dates use your device’s local calendar; both end dates are inclusive. Boats, coupons and referral definitions show the current snapshot.</div>
        <div className="flex flex-wrap gap-3">
          <Button disabled={busy || blocked || Boolean(rangeError)} onClick={() => void download("pdf")}><FileText />Download PDF</Button>
          <Button variant="secondary" disabled={busy || blocked || Boolean(rangeError)} onClick={() => void download("excel")}><FileSpreadsheet />Download Excel (.xlsx)</Button>
          <Button variant="outline" disabled={busy || blocked || Boolean(rangeError)} onClick={() => void download("both")}>{busy ? <Loader2 className="animate-spin" /> : <Download />}Download both</Button>
        </div>
        {(error || rangeError || blocked) && <div role="alert" className="text-sm text-red-300">{error || rangeError || "Source records could not be read. Export is disabled to avoid a misleading empty report."}</div>}
        {message && <div role="status" className="text-sm text-teal-200">{message}</div>}
        <div className="rounded-lg border border-amber-200/20 p-4 text-sm text-amber-100">Sandbox only: totals are simulated subscription billing, not real collected revenue. Reports include only records available in this browser. They cannot restore missing records or report unlogged actions.</div>
        {role === "developer" && <div className="text-sm text-slate-300">Developer report: operational counts, anonymised boat references, process totals and redacted audit activity. Financial amounts, customer identifiers and discount/referral details remain restricted—even while temporary coupon editing is enabled.</div>}
      </CardContent>
    </Card>
    {summary && <Card>
      <CardHeader><CardTitle>Report summary</CardTitle><CardDescription>{preview?.period} · {role === "owner" ? "Owner admin" : "Restricted developer"} view</CardDescription></CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {summary.rows.map(([label, value]) => <div key={String(label)} className="space-y-2 rounded-lg border border-white/10 p-4">
          <div className="text-xs text-slate-400">{label}</div>
          <div className="text-lg font-bold tabular-nums">{typeof value === "number" && String(label).includes("INR") ? `₹${value.toLocaleString("en-IN", { maximumFractionDigits: 2 })}` : String(value)}</div>
        </div>)}
      </CardContent>
    </Card>}
    <Card>
      <CardHeader><CardTitle>Included in this report</CardTitle><CardDescription>Excel has one worksheet per section; PDF contains the same permitted data.</CardDescription></CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        {preview?.tables.map(table => <span key={table.name} className="rounded-md border border-white/10 px-3 py-2 text-xs text-slate-300">{table.name} · {table.rows.length} rows</span>)}
      </CardContent>
    </Card>
  </div>;
}
