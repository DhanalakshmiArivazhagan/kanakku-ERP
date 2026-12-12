import { useState } from "react";
import { Clock, ShieldCheck } from "lucide-react";
import { developerGrantExpiry, setDeveloperCouponAccess, type AdminRole } from "../lib/admin";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";

export function DeveloperAccess({ role, now, onChange }: { role: AdminRole; now: number; onChange: () => void }) {
  const [minutes, setMinutes] = useState("60");
  const [message, setMessage] = useState("");
  const expiry = developerGrantExpiry();
  const active = expiry !== null && expiry > now;
  const update = (duration: number | null) => {
    try {
      setDeveloperCouponAccess(role, duration);
      setMessage(duration === null ? "Developer editing revoked." : "Time-limited developer editing enabled.");
      onChange();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not change access.");
    }
  };
  return <section className="mb-6 space-y-4 rounded-2xl border border-white/10 bg-white/5 p-6" aria-label="Temporary developer permissions">
    <div className="flex items-center gap-2 text-teal-200"><ShieldCheck /><strong>Temporary developer editing</strong></div>
    <p className="text-sm text-slate-300">Developer: developer@kanaku.com</p>
    <p className="text-sm text-slate-400">Scope: create coupons and enable or pause coupon codes. No customer accounting edits, payments, or permission management are included.</p>
    <p role="status" className="flex items-center gap-2 text-sm text-teal-200"><Clock />
      {active ? `Enabled · ${Math.ceil((expiry - now) / 60_000)} minutes remaining · expires ${new Date(expiry).toLocaleString("en-IN")}` : expiry ? "Expired · developer editing is locked" : "Disabled · developer editing is locked"}
    </p>
    {role === "owner" && <div className="space-y-3">
      <Label htmlFor="developer-access-minutes">Access duration in minutes (1–1,440)</Label>
      <Input id="developer-access-minutes" type="number" min={1} max={1440} step={1} value={minutes} onChange={event => setMinutes(event.target.value)} className="max-w-xs bg-transparent" />
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => update(Number(minutes))}>Enable / renew editing</Button>
        <Button variant="destructive" disabled={!active} onClick={() => update(null)}>Revoke now</Button>
      </div>
    </div>}
    {message && <p role="status" className="text-sm text-slate-200">{message}</p>}
    <p className="text-xs text-amber-200">Browser-local sandbox only. Expiry is checked before each change. Production permissions need server enforcement; browser storage and the device clock are not secure.</p>
  </section>;
}
