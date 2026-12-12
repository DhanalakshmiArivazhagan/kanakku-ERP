import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { ArrowLeft, FileText, RefreshCw, ShieldCheck } from "lucide-react";
import { openBoatAccount, type BoatAccount } from "../lib/boatAccounts";
import { recordAudit, type AdminRole } from "../lib/admin";
import { downloadBrandedPDF } from "../lib/reportPdf";
import { Button } from "./ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "./ui/accordion";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";

export function BoatAccountView({ role, account, vesselId }: { role: AdminRole; account: string; vesselId: string }) {
  const [view, setView] = useState<BoatAccount | null>(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const opened = useRef("");
  useEffect(() => {
    const key = JSON.stringify([role, account, vesselId, revision]);
    if (opened.current === key) return;
    opened.current = key;
    setView(null); setError("");
    try { setView(openBoatAccount(role, account, vesselId)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Boat accounts could not be opened."); }
  }, [role, account, vesselId, revision]);
  const download = async () => {
    if (busy || !view) return;
    setBusy(true); setError("");
    try {
      recordAudit(role, "Boat accounts export requested", `Read-only PDF · boat ${vesselId} · customer ${account}`);
      await downloadBrandedPDF([
        { title: "Read-only boat account review", rows: [
          ["Scope", "Browser-local sandbox records only. No live cloud directory or real bank payment verification."],
          ["Access", `${role === "owner" ? "Admin" : "Developer"} · bank credentials masked · records not modified`],
          ...view.warnings.map(warning => ["Warning", warning] as [string, string]),
        ] }, ...view.sections,
      ], "Boat account review", `KANAKU-boat-accounts-${vesselId.replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`);
      recordAudit(role, "Boat accounts exported", `PDF download started · boat ${vesselId} · customer ${account}`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not generate the account PDF."); }
    finally { setBusy(false); }
  };
  return <div className="dark space-y-5 text-foreground">
    <div className="flex flex-wrap gap-3">
      <Button asChild variant="outline"><Link to="/staff/boats"><ArrowLeft />Back to boats</Link></Button>
      <Button variant="secondary" onClick={() => setRevision(value => value + 1)}><RefreshCw />Reload accounts</Button>
      <Button disabled={!view || busy} onClick={() => void download()}><FileText />{busy ? "Preparing PDF…" : "Download account PDF"}</Button>
    </div>
    <div className="flex items-start gap-2 rounded-lg border border-amber-200/20 p-4 text-sm text-amber-100"><ShieldCheck className="shrink-0" />Read-only access for admins and developers. This view does not switch the customer session, change records, or initiate payments. Only this browser’s registered boats are available.</div>
    {error && <div role="alert" className="rounded-lg border border-destructive p-4 text-sm text-red-300">{error}</div>}
    {!view && !error && <div role="status" className="text-sm text-muted-foreground">Opening saved boat accounts…</div>}
    {view && <>
      <Card><CardHeader><CardTitle>{view.vessel.displayName} · accounts</CardTitle><CardDescription>{view.vessel.regNumber || "Registration not recorded"} · {view.vessel.category} · {view.trips} recorded trips</CardDescription></CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div>Trip sales, expenses, BETA, harbour commission, owner/crew allocations, yearly equipment, saved payroll, documents and boat plan records.</div>
          <div className="text-muted-foreground">Owner and crew allocations are entitlements, not proof of settlement. Subscription billing totals remain restricted in the developer view.</div>
          {view.warnings.map(warning => <div key={warning} role="status" className="text-amber-200">{warning}</div>)}
        </CardContent>
      </Card>
      <Card><CardContent className="pt-4">
        <Accordion type="multiple" defaultValue={["section-0", "section-1"]}>
          {view.sections.map((section, index) => <AccordionItem key={`${index}-${section.title}`} value={`section-${index}`}>
            <AccordionTrigger>{section.title}</AccordionTrigger>
            <AccordionContent><Table>
              <TableHeader><TableRow><TableHead>Record</TableHead><TableHead>Details</TableHead></TableRow></TableHeader>
              <TableBody>{section.rows.map(([label, value], row) => <TableRow key={`${index}-${row}`}><TableCell className="whitespace-normal font-medium">{label}</TableCell><TableCell className="whitespace-pre-wrap break-words">{value}</TableCell></TableRow>)}</TableBody>
            </Table></AccordionContent>
          </AccordionItem>)}
        </Accordion>
      </CardContent></Card>
    </>}
  </div>;
}
