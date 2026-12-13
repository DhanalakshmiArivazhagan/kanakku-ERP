import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import {
  Activity,
  Code2,
  Loader2,
  LogOut,
  Receipt,
  ShieldAlert,
  Ship,
  ShoppingBag,
  UserCheck,
} from "lucide-react";
import {
  getSession,
  loadPaymentHistory,
  loadVessels,
  portalRouteForRoles,
  restoreSession,
  signOut,
} from "../lib/db";
import { apiRequest, type StoredSession } from "../lib/apiClient";
import { BrandLogo } from "./BrandLogo";

function PortalGuard({
  allowedRoles,
  portalTitle,
  children,
}: {
  allowedRoles: string[];
  portalTitle: string;
  children: (session: StoredSession) => React.ReactNode;
}) {
  const navigate = useNavigate();
  const [status, setStatus] = useState<"loading" | "ok" | "denied">("loading");
  const [session, setSession] = useState<StoredSession | null>(null);

  useEffect(() => {
    let active = true;
    restoreSession().then(ok => {
      if (!active) return;
      if (!ok) {
        navigate("/", { replace: true });
        return;
      }
      const s = getSession();
      const roles = s?.roles ?? [];
      const permitted = allowedRoles.some(r => roles.includes(r));
      setSession(s);
      setStatus(permitted ? "ok" : "denied");
    });
    return () => {
      active = false;
    };
  }, [allowedRoles, navigate]);

  if (status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0A1628] text-white">
        <Loader2 className="animate-spin text-[#00B4A6]" size={28} />
      </div>
    );
  }

  if (status === "denied" || !session) {
    const target = portalRouteForRoles(session?.roles);
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0A1628] p-6 text-white">
        <div className="max-w-md rounded-2xl border border-red-400/30 bg-[#0D1E35] p-6 text-center">
          <ShieldAlert size={36} className="mx-auto mb-3 text-red-400" />
          <h1 className="text-xl font-extrabold">Unauthorized Portal Access</h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-300">
            Your backend-verified role ({session?.roles?.join(", ") || "None"}) does not permit
            access to <strong>{portalTitle}</strong>.
          </p>
          <div className="mt-5 flex flex-col gap-2">
            <button
              onClick={() => navigate(target, { replace: true })}
              className="rounded-xl bg-[#00B4A6] py-2.5 text-xs font-extrabold text-white"
            >
              Go to My Authorized Portal
            </button>
            <button
              onClick={async () => {
                await signOut();
                navigate("/", { replace: true });
              }}
              className="rounded-xl border border-white/15 py-2.5 text-xs font-bold text-slate-300"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children(session)}</>;
}

function PortalShell({
  title,
  badge,
  session,
  icon: Icon,
  children,
}: {
  title: string;
  badge: string;
  session: StoredSession;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  children: React.ReactNode;
}) {
  const navigate = useNavigate();
  return (
    <div className="min-h-screen bg-[#0A1628] text-slate-100">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#081422] px-5 py-4">
        <div className="flex items-center gap-3">
          <BrandLogo variant="compact" className="w-28" />
          <span className="rounded-full bg-teal-300/10 px-2.5 py-1 text-[10px] font-bold text-teal-200">
            {badge}
          </span>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right text-xs">
            <p className="font-bold text-white">{session.display_name || "User"}</p>
            <p className="text-[10px] text-slate-400">{session.roles?.join(", ")}</p>
          </div>
          <button
            onClick={async () => {
              await signOut();
              navigate("/", { replace: true });
            }}
            className="flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-white/5"
          >
            <LogOut size={14} /> Logout
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-5xl p-5">
        <div className="mb-6 flex items-center gap-2.5">
          <Icon size={22} className="text-[#FF6B35]" />
          <h1 className="text-2xl font-extrabold text-white">{title}</h1>
        </div>
        {children}
      </main>
    </div>
  );
}

export function CustomerPortal() {
  const [payments, setPayments] = useState<Array<{ id: string; amountPaise: number; status: string }>>([]);
  useEffect(() => {
    loadPaymentHistory().then(setPayments).catch(() => setPayments([]));
  }, []);
  return (
    <PortalGuard allowedRoles={["CUSTOMER"]} portalTitle="Customer Portal">
      {session => (
        <PortalShell title="Customer Portal" badge="CUSTOMER" session={session} icon={ShoppingBag}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-[#0D1E35] p-5">
              <h2 className="text-sm font-extrabold text-teal-200">Profile</h2>
              <p className="mt-2 text-sm text-white">{session.display_name}</p>
              <p className="text-xs text-slate-400">{session.phone || session.email}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#0D1E35] p-5">
              <h2 className="flex items-center gap-2 text-sm font-extrabold text-teal-200">
                <Receipt size={16} /> Payments &amp; Receipts
              </h2>
              {payments.length === 0 ? (
                <p className="mt-2 text-xs text-slate-400">No payment receipts found.</p>
              ) : (
                <ul className="mt-2 space-y-2 text-xs">
                  {payments.map(p => (
                    <li key={p.id} className="flex justify-between border-t border-white/5 pt-2">
                      <span>Receipt #{p.id}</span>
                      <span>₹{(p.amountPaise / 100).toFixed(2)} · {p.status}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </PortalShell>
      )}
    </PortalGuard>
  );
}

export function EmployeePortal() {
  const [vessels, setVessels] = useState<Array<{ id: string; displayName: string; category: string }>>([]);
  useEffect(() => {
    loadVessels().then(v => setVessels(v)).catch(() => setVessels([]));
  }, []);
  return (
    <PortalGuard allowedRoles={["EMPLOYEE"]} portalTitle="Employee Portal">
      {session => (
        <PortalShell title="Employee Portal" badge="EMPLOYEE" session={session} icon={UserCheck}>
          <div className="rounded-2xl border border-white/10 bg-[#0D1E35] p-5">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-teal-200">
              <Ship size={16} /> Assigned Vessels
            </h2>
            {vessels.length === 0 ? (
              <p className="text-xs text-slate-400">No vessels assigned to your employee account yet.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {vessels.map(v => (
                  <div key={v.id} className="rounded-xl border border-white/10 bg-[#0A1628] p-4">
                    <p className="font-bold text-white">{v.displayName}</p>
                    <p className="text-xs text-slate-400">{v.category}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </PortalShell>
      )}
    </PortalGuard>
  );
}

export function SuperAdminPortal() {
  const [audit, setAudit] = useState<Array<{ id: number; action: string; detail: string; at: string }>>([]);
  useEffect(() => {
    apiRequest<Array<{ id: number; action: string; detail: string; at: string }>>("/audit?page=0&size=20")
      .then(setAudit)
      .catch(() => setAudit([]));
  }, []);
  return (
    <PortalGuard allowedRoles={["SUPER_ADMIN"]} portalTitle="Platform Administration Portal">
      {session => (
        <PortalShell
          title="Platform Administration Portal"
          badge="SUPER ADMIN"
          session={session}
          icon={ShieldAlert}
        >
          <div className="rounded-2xl border border-white/10 bg-[#0D1E35] p-5">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-amber-200">
              <Activity size={16} /> Platform Audit Trail
            </h2>
            {audit.length === 0 ? (
              <p className="text-xs text-slate-400">No audit events recorded yet.</p>
            ) : (
              <div className="divide-y divide-white/5 text-xs">
                {audit.map(a => (
                  <div key={a.id} className="py-2.5">
                    <p className="font-bold text-white">{a.action}</p>
                    <p className="text-slate-400">{a.detail}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </PortalShell>
      )}
    </PortalGuard>
  );
}

export function DeveloperPortal() {
  const [audit, setAudit] = useState<Array<{ id: number; action: string; detail: string }>>([]);
  useEffect(() => {
    apiRequest<Array<{ id: number; action: string; detail: string }>>("/audit?page=0&size=15")
      .then(setAudit)
      .catch(() => setAudit([]));
  }, []);
  return (
    <PortalGuard allowedRoles={["DEVELOPER"]} portalTitle="Restricted Technical Portal">
      {session => (
        <PortalShell
          title="Restricted Technical Portal"
          badge="DEVELOPER"
          session={session}
          icon={Code2}
        >
          <div className="rounded-2xl border border-white/10 bg-[#0D1E35] p-5">
            <h2 className="mb-3 text-sm font-extrabold text-purple-200">
              Redacted Technical Audit Feed
            </h2>
            {audit.length === 0 ? (
              <p className="text-xs text-slate-400">No audit records available.</p>
            ) : (
              <div className="divide-y divide-white/5 text-xs">
                {audit.map(a => (
                  <div key={a.id} className="py-2.5">
                    <p className="font-bold text-white">{a.action}</p>
                    <p className="text-slate-500">{a.detail}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </PortalShell>
      )}
    </PortalGuard>
  );
}
