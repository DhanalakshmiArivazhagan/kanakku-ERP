import { useEffect, useState } from "react";
import { Anchor, ArrowUpRight, Check, Copy, Gift, Receipt, ShieldCheck, X } from "lucide-react";
import { confirmSandboxSubscriptionApi, getSession, loadSubscriptionAccount, validateSubscriptionCoupon } from "../lib/db";
import { ANNUAL_BOAT_PRICE, confirmSandboxSubscription, discountAmount, findOffer, money, readSubscription, type Discount, type SubscriptionStore } from "../lib/subscription";
import type { Vessel } from "./types";
import { downloadBrandedPDF } from "../lib/reportPdf";

export function Subscription({ vessel }: { vessel: Vessel }) {
  const session = getSession();
  const ownerId = session?.user_id ?? "demo";
  const hasBackendAuth = Boolean(session?.access_token && /^\d+$/.test(vessel.id));
  const [initial] = useState(() => { try { return { store: readSubscription(ownerId), error: "" }; } catch { return { store: null, error: "Subscription storage could not be opened. Existing records have not been changed." }; } });
  const [store, setStore] = useState<SubscriptionStore | null>(initial.store);
  const [error, setError] = useState(initial.error);
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [offer, setOffer] = useState<Discount>();
  const [confirmed, setConfirmed] = useState(false);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);

  useEffect(() => {
    if (!hasBackendAuth) return;
    let cancelled = false;
    loadSubscriptionAccount().then(acc => {
      if (cancelled || !acc) return;
      setStore({
        referralCode: acc.referralCode,
        receipts: acc.subscriptions.map(s => ({
          id: String(s.id),
          vesselId: String(s.vesselId),
          vesselName: s.vesselNameSnapshot,
          createdAt: s.startsAt,
          startsAt: s.startsAt,
          expiresAt: s.expiresAt,
          subtotal: Number(s.subtotal),
          discount: Number(s.discount),
          total: Number(s.total),
          code: s.code ?? undefined,
          mode: "sandbox",
        })),
      });
    });
    return () => { cancelled = true; };
  }, [hasBackendAuth, vessel.id]);

  const active = store?.receipts.find(item => item.vesselId === vessel.id && new Date(item.expiresAt).getTime() > Date.now());
  const discount = discountAmount(offer);
  const date = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  const field = "w-full min-w-0 rounded-xl border border-white/15 bg-[#0A1628] px-3 py-3 text-sm text-white outline-none focus:border-teal-300 focus:ring-1 focus:ring-teal-300";
  const apply = async () => {
    if (hasBackendAuth) {
      try {
        const res = await validateSubscriptionCoupon(code);
        setOffer({ code: res.code, kind: res.kind as "percent" | "fixed", value: Number(res.value) });
        setError(""); setConfirmed(false);
      } catch (e) {
        setOffer(undefined); setError(e instanceof Error ? e.message : "Could not check code.");
      }
      return;
    }
    try { setOffer(findOffer(code, ownerId)); setError(""); setConfirmed(false); }
    catch (e) { setOffer(undefined); setError(e instanceof Error ? e.message : "Could not check code."); }
  };
  const confirm = async () => {
    if (!confirmed || busy || !store) return;
    setBusy(true);
    try {
      if (hasBackendAuth) {
        const sub = await confirmSandboxSubscriptionApi(vessel.id, offer?.code);
        setStore(prev => prev ? {
          ...prev,
          receipts: [{
            id: String(sub.id),
            vesselId: String(sub.vesselId),
            vesselName: sub.vesselNameSnapshot,
            createdAt: sub.startsAt,
            startsAt: sub.startsAt,
            expiresAt: sub.expiresAt,
            subtotal: Number(sub.subtotal),
            discount: Number(sub.discount),
            total: Number(sub.total),
            code: sub.code ?? undefined,
            mode: "sandbox",
          }, ...prev.receipts],
        } : prev);
        setNotice("Sandbox subscription saved to server. No money was charged."); setError(""); setConfirmed(false);
      } else {
        const next = confirmSandboxSubscription(ownerId, vessel, offer?.code);
        setStore(next); setNotice("Demo subscription saved. No money was charged."); setError(""); setConfirmed(false);
      }
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save demo subscription."); }
    finally { setBusy(false); }
  };
  const copyCode = async () => {
    if (!store) return;
    try { await navigator.clipboard.writeText(store.referralCode); setNotice("Referral code copied."); }
    catch { setError("Could not copy. Select and copy the displayed code manually."); }
  };
  const download = async (id: string) => {
    if (downloading) return;
    const receipt = store?.receipts.find(item => item.id === id);
    if (!receipt) return;
    setDownloading(id); setError(""); setNotice("Preparing your receipt PDF…");
    try {
      await downloadBrandedPDF([
        { title: "Sandbox subscription receipt", rows: [
          ["Important", "Demonstration only. No real payment or production activation."],
          ["Receipt reference", receipt.id], ["Boat", `${receipt.vesselName} (${receipt.vesselId})`],
          ["Recorded", date(receipt.createdAt)], ["Validity", `${date(receipt.startsAt)} to ${date(receipt.expiresAt)}`],
        ] },
        { title: "Annual plan breakdown", rows: [
          ["Annual price", money(receipt.subtotal)], ["Discount code", receipt.code || "None"],
          ["Discount", money(receipt.discount)], ["Demo total", money(receipt.total)],
          ["Confirmation", "Owner confirmed this simulation. Not proof of a real payment."],
        ] },
      ], "Subscription receipt", `KANAKU-${receipt.id}.pdf`);
      setNotice("Receipt PDF download started. Check your browser downloads.");
    } catch (cause) {
      setNotice("");
      setError(cause instanceof Error ? cause.message : "Could not create receipt PDF.");
    } finally { setDownloading(null); }
  };
  return <section className="mb-5 text-white">
    <div className="mb-3 flex items-center justify-between"><h2 className="text-xs font-bold tracking-[0.12em] text-slate-400">SUBSCRIPTION</h2><span className="rounded-full border border-amber-200/20 px-2 py-1 text-[10px] font-bold text-amber-200">SANDBOX</span></div>
    <div className="overflow-hidden rounded-3xl border border-teal-300/25 bg-[#0D1E35]">
      <div className="p-5">
        <div className="mb-5 flex items-center justify-between"><span className="flex items-center gap-2 text-sm font-extrabold"><Anchor size={18} className="text-teal-300" /> KANAKU Annual</span><span className="text-xs text-slate-300">1 boat · 1 year</span></div>
        <div className="text-[38px] font-black leading-none tabular-nums">₹15,000<span className="ml-2 text-sm font-normal text-slate-400">/ year</span></div>
        <p className="mt-2 text-xs text-slate-300">₹1,250 per month equivalent · billed annually</p>
        <div className="my-5 h-px bg-white/10" />
        <ul className="space-y-2 text-xs text-slate-200">{["Trip accounts, reports & yearly equipment extras", "Crew payroll, attendance & owner settlements", "Annual subscription for the selected boat"].map(label => <li key={label} className="flex items-center gap-2"><Check size={14} className="shrink-0 text-teal-300" />{label}</li>)}</ul>
        <p className="mt-4 text-xs text-slate-300">{active ? `Demo year ends ${date(active.expiresAt)}` : `For ${vessel.displayName} · ${vessel.regNumber}`}</p>
        <button onClick={() => { setOpen(true); setNotice(""); }} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF6B35] py-3 text-sm font-extrabold text-white hover:bg-[#e95a29]">{active ? "View subscription & receipts" : "View annual plan"}<ArrowUpRight size={16} /></button>
      </div>
      <div className="border-t border-white/10 bg-teal-300/5 p-5"><div className="flex items-center gap-2 text-sm font-extrabold text-teal-200"><Gift size={17} /> Give a friend 10% off</div><p className="mt-2 text-xs leading-relaxed text-slate-300">Share your referral code. Their demo annual price becomes ₹13,500 per boat. No cash reward is configured.</p><div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-dashed border-teal-300/30 px-3 py-2"><span className="select-all font-mono text-sm text-teal-200">{store?.referralCode ?? "Unavailable"}</span><button onClick={copyCode} disabled={!store} aria-label="Copy referral code" className="rounded-lg p-2 text-teal-200 disabled:opacity-40"><Copy size={16} /></button></div><p className="mt-2 text-[10px] text-slate-400">Demo codes work in this browser only. Live referrals need cloud validation.</p></div>
    </div>
    {!open && error && <p role="alert" className="mt-3 text-xs text-amber-200">{error}</p>}
    {!open && notice && <p role="status" className="mt-3 text-xs text-teal-200">{notice}</p>}
    {open && <div role="dialog" aria-modal="true" aria-label="Annual boat subscription" className="absolute inset-0 z-[100] flex flex-col bg-[#0A1628]">
      <div className="flex shrink-0 items-center justify-between border-b border-white/10 p-5"><div><p className="text-[10px] font-bold tracking-widest text-teal-300">KANAKU / ANNUAL</p><h2 className="mt-1 text-lg font-extrabold">One boat. One full year.</h2></div><button aria-label="Close subscription" onClick={() => setOpen(false)} className="rounded-full bg-white/5 p-2"><X size={20} /></button></div>
      <div className="flex-1 space-y-5 overflow-y-auto p-5 pb-12">
        <p className="rounded-xl border border-amber-200/20 bg-amber-200/5 p-3 text-xs leading-relaxed text-amber-100"><ShieldCheck size={15} className="mr-1 inline" />Sandbox checkout · No real charge or production activation. Saved on this browser.</p>
        <div><p className="text-xs text-slate-400">SUBSCRIPTION FOR</p><p className="mt-1 font-extrabold">{vessel.displayName}</p><p className="text-xs text-slate-400">{vessel.regNumber} · Annual billing per boat</p></div>
        {!active && <>
          <div><label htmlFor="subscription-coupon" className="mb-2 block text-sm font-bold">Coupon or referral code</label><div className="flex gap-2"><input id="subscription-coupon" value={code} onChange={e => { setCode(e.target.value); setOffer(undefined); setConfirmed(false); setError(""); }} placeholder="Enter code" className={field} /><button onClick={apply} disabled={!code.trim()} className="rounded-xl bg-teal-300/15 px-4 text-sm font-bold text-teal-200 disabled:opacity-40">Apply</button></div><p className="mt-2 text-[11px] text-slate-400">Try demo coupon KANAKU10 · One code per purchase</p>{offer && <p role="status" className="mt-2 text-xs text-teal-200">{offer.code} applied · Save {money(discount)}</p>}</div>
          <div className="space-y-3 rounded-2xl border border-white/10 bg-[#0D1E35] p-4 text-sm"><div className="flex justify-between"><span className="text-slate-300">1 boat × 1 year</span><span>{money(ANNUAL_BOAT_PRICE)}</span></div><div className="flex justify-between"><span className="text-slate-300">Discount</span><span className="text-teal-200">−{money(discount)}</span></div><div className="flex justify-between border-t border-white/10 pt-3 text-lg font-extrabold"><span>Demo total</span><span>{money(ANNUAL_BOAT_PRICE - discount)}</span></div><p className="text-[11px] text-slate-400">One upfront annual amount. Each additional boat needs its own subscription.</p></div>
          <label className="flex items-start gap-3 text-xs leading-relaxed text-slate-300"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} className="mt-1 accent-teal-400" />I am the owner and confirm this sandbox subscription for {vessel.displayName} at {money(ANNUAL_BOAT_PRICE - discount)}. No real payment will be made.</label>
          <button onClick={confirm} disabled={!confirmed || busy || !store || Boolean(code.trim() && !offer)} className="w-full rounded-xl bg-[#FF6B35] px-3 py-4 text-sm font-extrabold disabled:opacity-40">Confirm demo year · {money(ANNUAL_BOAT_PRICE - discount)}</button>
        </>}
        {active && <div className="rounded-2xl border border-teal-300/25 bg-teal-300/5 p-4"><p className="font-bold text-teal-200">Demo annual subscription saved</p><p className="mt-2 text-xs text-slate-300">{date(active.startsAt)} – {date(active.expiresAt)}</p><p className="mt-1 text-xs text-slate-400">No real payment was made.</p></div>}
        {error && <p role="alert" className="text-xs text-amber-200">{error}</p>}{notice && <p role="status" className="text-xs text-teal-200">{notice}</p>}
        <div><h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold"><Receipt size={16} className="text-teal-300" /> Subscription history</h3>{!store?.receipts.some(item => item.vesselId === vessel.id) && <p className="text-xs text-slate-400">No demo subscriptions recorded for this boat.</p>}{store?.receipts.filter(item => item.vesselId === vessel.id).map(item => <div key={item.id} className="mb-2 rounded-xl border border-white/10 p-3"><div className="flex items-center justify-between text-sm"><span>{date(item.createdAt)}</span><strong>{money(item.total)}</strong></div><p className="mt-1 text-[11px] text-slate-400">Owner confirmed · Sandbox{item.code ? ` · ${item.code}` : ""}</p><button disabled={Boolean(downloading)} onClick={() => void download(item.id)} className="mt-2 text-xs font-bold text-teal-200 disabled:opacity-50">{downloading === item.id ? "Preparing receipt…" : "Download demo receipt (PDF)"}</button></div>)}</div>

      </div>
    </div>}
  </section>;
}
