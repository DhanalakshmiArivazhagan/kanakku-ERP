import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import {
  Anchor,
  ArrowLeft,
  ArrowRight,
  Code2,
  Loader2,
  Mail,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  UserCheck,
  Users,
} from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import {
  hasSavedLanguage,
  readLanguage,
  saveLanguage,
  type Language,
} from "../lib/language";
import {
  getSession,
  portalRouteForRoles,
  restoreSession,
  sendEmailOTP,
  staffLogin,
  verifyEmailOTP,
  type PortalUserType,
} from "../lib/db";

interface UserTypeOption {
  type: PortalUserType;
  label: string;
  subtitle: string;
  accent: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  authMethod: "email_otp" | "password";
}

const USER_TYPES: UserTypeOption[] = [
  {
    type: "CUSTOMER",
    label: "Customer",
    subtitle: "Email OTP · View receipts, orders & profile",
    accent: "#38BDF8",
    icon: ShoppingBag,
    authMethod: "email_otp",
  },
  {
    type: "EMPLOYEE",
    label: "Employee",
    subtitle: "Email OTP · View trips, attendance & salary",
    accent: "#22C55E",
    icon: UserCheck,
    authMethod: "email_otp",
  },
  {
    type: "STAFF_ADMIN",
    label: "Staff / Admin",
    subtitle: "Email & Password · Manage assigned vessels",
    accent: "#00B4A6",
    icon: Users,
    authMethod: "password",
  },
  {
    type: "OWNER",
    label: "Boat Owner",
    subtitle: "Email OTP · Full fishing business & fleet ERP",
    accent: "#FF6B35",
    icon: Anchor,
    authMethod: "email_otp",
  },
  {
    type: "SUPER_ADMIN",
    label: "Super Admin",
    subtitle: "Email & Password · Platform administration",
    accent: "#FFD166",
    icon: ShieldAlert,
    authMethod: "password",
  },
  {
    type: "DEVELOPER",
    label: "Developer",
    subtitle: "Email & Password · Technical diagnostics",
    accent: "#A78BFA",
    icon: Code2,
    authMethod: "password",
  },
];

export function PortalGateway() {
  const navigate = useNavigate();
  const [checkingSession, setCheckingSession] = useState(true);
  const [languageChosen, setLanguageChosen] = useState(() => hasSavedLanguage());
  const [language, setLanguage] = useState<Language>(() => readLanguage());
  const [selectedType, setSelectedType] = useState<PortalUserType | null>(null);

  const [email, setEmail] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [devOtpHint, setDevOtpHint] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    restoreSession().then(ok => {
      if (!active) return;
      if (ok) {
        const s = getSession();
        navigate(portalRouteForRoles(s?.roles), { replace: true });
      } else {
        setCheckingSession(false);
      }
    });
    return () => {
      active = false;
    };
  }, [navigate]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setTimeout(() => setCooldown(c => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [cooldown]);

  const selectedConfig = USER_TYPES.find(u => u.type === selectedType) ?? null;

  const chooseType = (opt: UserTypeOption) => {
    setSelectedType(opt.type);
    setOtpSent(false);
    setOtpCode("");
    setDevOtpHint("");
    setCooldown(0);
    setEmail("");
    setPassword("");
    setError("");
    setNotice("");
  };

  const handleSendEmailOtp = async () => {
    if (!selectedConfig) return;
    setError("");
    setNotice("");
    setDevOtpHint("");
    const trimmed = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmed)) {
      setError("Enter a valid email address.");
      return;
    }
    const realm = selectedConfig.type === "EMPLOYEE" ? "staff" : "user";
    setBusy(true);
    const { error: err, devOtp } = await sendEmailOTP(trimmed, selectedConfig.type, realm, "login");
    setBusy(false);
    if (err) {
      setError(err);
      return;
    }
    if (devOtp) setDevOtpHint(`Dev OTP: ${devOtp}`);
    setOtpSent(true);
    setCooldown(30);
    setNotice("A 6-digit verification code has been sent to your email.");
  };

  const chooseLanguage = (next: Language) => {
    saveLanguage(next);
    setLanguage(next);
    setLanguageChosen(true);
  };

  const handleVerifyEmailOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedConfig) return;
    setError("");
    if (!/^\d{6}$/.test(otpCode.trim())) {
      setError("Enter the 6-digit verification code.");
      return;
    }
    const realm = selectedConfig.type === "EMPLOYEE" ? "staff" : "user";
    const accountType = selectedConfig.type === "CUSTOMER" ? "CUSTOMER" : "OWNER";
    setBusy(true);
    const res = await verifyEmailOTP(
      email.trim().toLowerCase(),
      otpCode.trim(),
      selectedConfig.type,
      realm,
      accountType,
      language
    );
    setBusy(false);
    if (res.error || !res.userId) {
      setError(res.error ?? "OTP verification failed.");
      return;
    }
    navigate(portalRouteForRoles(res.roles), { replace: true });
  };

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedConfig) return;
    setError("");
    if (!email.trim() || !password) {
      setError("Enter your assigned email and password.");
      return;
    }
    setBusy(true);
    const res = await staffLogin(email.trim(), password, selectedConfig.type);
    setBusy(false);
    if (res.error || !res.session) {
      setError(res.error ?? "Authentication failed.");
      return;
    }
    navigate(portalRouteForRoles(res.session.roles), { replace: true });
  };

  if (checkingSession) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0A1628] text-white">
        <Loader2 className="animate-spin text-[#00B4A6]" size={28} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#0A1628] to-[#0D2545] px-4 py-10 text-slate-100">
      <div className="mx-auto max-w-4xl">
        <div className="mb-4 flex justify-end gap-1.5">
          {(["en", "ta", "ml"] as const).map(code => (
            <button
              key={code}
              type="button"
              onClick={() => chooseLanguage(code)}
              className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                language === code
                  ? "bg-teal-300/20 text-teal-200 border border-teal-300/40"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              {code === "ta" ? "தமிழ்" : code === "ml" ? "മലയാളം" : "English"}
            </button>
          ))}
        </div>
        <div className="mb-8 flex flex-col items-center text-center">
          <BrandLogo className="mb-4" />
          <h1 className="text-3xl font-black tracking-tight text-white sm:text-4xl">
            Welcome to KANAKU ERP
          </h1>
          <p className="mt-2 text-sm font-medium text-slate-300 sm:text-base">
            {!languageChosen
              ? "Choose your preferred language"
              : "Who are you logging in as?"}
          </p>
        </div>

        {!languageChosen ? (
          <div className="mx-auto flex max-w-xs flex-col gap-3">
            {[
              { code: "ta" as const, label: "தமிழ்", color: "#FF6B35" },
              { code: "ml" as const, label: "മലയാളം", color: "#00B4A6" },
              { code: "en" as const, label: "English", color: "#FFD166" },
            ].map(opt => (
              <button
                key={opt.code}
                type="button"
                onClick={() => chooseLanguage(opt.code)}
                className="rounded-2xl py-4 text-center text-xl font-extrabold text-white transition hover:brightness-110"
                style={{
                  background: `${opt.color}18`,
                  border: `2px solid ${opt.color}55`,
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        ) : !selectedConfig ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {USER_TYPES.map(opt => {
              const Icon = opt.icon;
              return (
                <button
                  key={opt.type}
                  type="button"
                  onClick={() => chooseType(opt)}
                  className="group flex flex-col items-start rounded-2xl border border-white/10 bg-[#0D1E35] p-5 text-left transition hover:border-teal-300/50 hover:bg-[#122845]"
                >
                  <div
                    className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl"
                    style={{ backgroundColor: `${opt.accent}20`, color: opt.accent }}
                  >
                    <Icon size={22} />
                  </div>
                  <div className="flex w-full items-center justify-between">
                    <span className="text-base font-extrabold text-white">{opt.label}</span>
                    <ArrowRight
                      size={16}
                      className="text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-teal-300"
                    />
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{opt.subtitle}</p>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="mx-auto max-w-md rounded-2xl border border-white/10 bg-[#0D1E35] p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setSelectedType(null)}
              className="mb-5 flex items-center gap-1.5 text-xs font-bold text-[#00B4A6] hover:underline"
            >
              <ArrowLeft size={15} /> Back to role selection
            </button>

            <div className="mb-5 flex items-center gap-3">
              <div
                className="flex h-10 w-10 items-center justify-center rounded-xl"
                style={{
                  backgroundColor: `${selectedConfig.accent}20`,
                  color: selectedConfig.accent,
                }}
              >
                <selectedConfig.icon size={20} />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-white">{selectedConfig.label} Login</h2>
                <p className="text-xs text-slate-400">{selectedConfig.subtitle}</p>
              </div>
            </div>

            {selectedConfig.authMethod === "email_otp" ? (
              <form onSubmit={handleVerifyEmailOtp} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-300">
                    Registered Email Address
                  </label>
                  <div className="relative">
                    <Mail
                      size={16}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full rounded-xl border border-white/15 bg-[#0A1628] py-3 pl-10 pr-3.5 text-sm text-white outline-none focus:border-teal-300"
                    />
                  </div>
                </div>

                {otpSent && (
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-slate-300">
                      6-Digit Email Verification Code
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={otpCode}
                      onChange={e => setOtpCode(e.target.value.replace(/\D/g, ""))}
                      placeholder="Enter 6-digit OTP"
                      className="w-full rounded-xl border border-white/15 bg-[#0A1628] px-3.5 py-3 text-sm tracking-widest text-white outline-none focus:border-teal-300"
                    />
                  </div>
                )}

                {notice && (
                  <p role="status" className="rounded-lg bg-teal-300/10 px-3 py-2 text-xs text-teal-200">
                    {notice}
                  </p>
                )}

                {devOtpHint && (
                  <p className="rounded-lg bg-amber-300/10 px-3 py-2 text-xs font-bold text-amber-200">
                    {devOtpHint}
                  </p>
                )}

                {error && (
                  <p role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-200">
                    {error}
                  </p>
                )}

                {!otpSent ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleSendEmailOtp}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF6B35] py-3.5 text-sm font-extrabold text-white disabled:opacity-50"
                  >
                    {busy ? <Loader2 size={16} className="animate-spin" /> : "Send Verification Code"}
                  </button>
                ) : (
                  <div className="space-y-2">
                    <button
                      type="submit"
                      disabled={busy}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00B4A6] py-3.5 text-sm font-extrabold text-white disabled:opacity-50"
                    >
                      {busy ? <Loader2 size={16} className="animate-spin" /> : "Verify & Continue"}
                    </button>
                    <button
                      type="button"
                      disabled={busy || cooldown > 0}
                      onClick={handleSendEmailOtp}
                      className="w-full py-2 text-xs font-bold text-slate-400 hover:text-white disabled:opacity-40"
                    >
                      {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend Verification Code"}
                    </button>
                  </div>
                )}
              </form>
            ) : (
              <form onSubmit={handlePasswordLogin} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-300">
                    Assigned Email
                  </label>
                  <input
                    type="email"
                    autoComplete="username"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="user@kanaku.com"
                    className="w-full rounded-xl border border-white/15 bg-[#0A1628] px-3.5 py-3 text-sm text-white outline-none focus:border-teal-300"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-300">Password</label>
                  <input
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full rounded-xl border border-white/15 bg-[#0A1628] px-3.5 py-3 text-sm text-white outline-none focus:border-teal-300"
                  />
                </div>

                {error && (
                  <p role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-200">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF6B35] py-3.5 text-sm font-extrabold text-white disabled:opacity-50"
                >
                  {busy ? <Loader2 size={16} className="animate-spin" /> : "Sign In"}
                </button>
              </form>
            )}

            <div className="mt-5 flex items-center gap-2 border-t border-white/10 pt-4 text-[11px] text-slate-400">
              <ShieldCheck size={14} className="shrink-0 text-teal-300" />
              <span>Access is verified by backend JWT roles and permissions.</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
