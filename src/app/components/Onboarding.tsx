import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { ChevronRight, ArrowLeft, Loader2 } from "lucide-react";
import { useNavigate } from "react-router";
import { demoStaffRole, recordAudit } from "../lib/admin";
import type { Vessel, VesselCategory } from "./types";
import { sendOTP, verifyOTP, saveSession } from "../lib/db";
import { isConfigured } from "../lib/supabase";
import { BrandLogo } from "./BrandLogo";
import type { Language } from "../lib/language";

interface Props {
  onComplete: (vessel: Vessel) => void;
  onLogin: (userId: string, demo: boolean) => Promise<boolean>;
  language: Language;
  onLanguageChange: (language: Language) => void;
}

type Step = "language" | "login" | "otp" | "setup";
type Lang = "ta" | "ml" | "en";

const CORAL = "#FF6B35";
const TEAL  = "#00B4A6";
const GOLD  = "#FFD166";

const STRINGS: Record<string, Record<Lang, string>> = {
  signIn:         { ta: "உள்நுழைய",          ml: "സൈൻ ഇൻ",         en: "Sign In" },
  adminLogin:     { ta: "நிர்வாகி உள்நுழைவு", ml: "അഡ്മിൻ ലോഗിൻ", en: "Admin Login" },
  adminDemoHint:  { ta: "மாதிரி மின்னஞ்சல்கள் · admin@kanaku.com / developer@kanaku.com", ml: "ഡെമോ ഇമെയിലുകൾ · admin@kanaku.com / developer@kanaku.com", en: "Demo staff emails · admin@kanaku.com / developer@kanaku.com" },
  mobileHint:     { ta: "உங்கள் தொலைபேசி எண்ணை உள்ளிடுக", ml: "നിങ്ങളുടെ മൊബൈൽ നമ്പർ നൽകുക", en: "Enter your mobile number" },
  loginHint:      { ta: "படகு உரிமையாளர்கள்: பதிவு செய்த தொலைபேசி எண். நிர்வாகிகள் / டெவலப்பர்கள்: மின்னஞ்சல்.", ml: "ബോട്ട് ഉടമകൾ: രജിസ്റ്റർ ചെയ്ത മൊബൈൽ നമ്പർ. അഡ്മിൻ / ഡെവലപ്പർ: ഇമെയിൽ.", en: "Boat owners: use your registered mobile number. Admins and developers: use your email." },
  loginField:     { ta: "தொலைபேசி எண் / மின்னஞ்சல்", ml: "മൊബൈൽ നമ്പർ / ഇമെയിൽ", en: "Mobile number / Email" },
  continue:       { ta: "தொடரவும்", ml: "തുടരുക", en: "Continue" },
  sendOtp:        { ta: "OTP அனுப்பு",         ml: "OTP അയക്കുക",     en: "Send OTP" },
  enterOtp:       { ta: "OTP உள்ளிடுக",        ml: "OTP നൽകുക",       en: "Enter OTP" },
  sentTo:         { ta: "க்கு அனுப்பப்பட்டது", ml: "ലേക്ക് അയച്ചു",   en: "sent" },
  verify:         { ta: "சரிபார்",              ml: "സ്ഥിരീകരിക്കുക",  en: "Verify" },
  resend:         { ta: "மீண்டும் அனுப்பு",    ml: "വീണ്ടും അയക്കുക", en: "Resend" },
  noOtp:          { ta: "OTP கிடைக்கவில்லையா?", ml: "OTP ലഭിച്ചില്ലേ?", en: "Didn't receive OTP?" },
  vesselSetup:    { ta: "கப்பல் விவரங்கள்",    ml: "ബോട്ട് വിവരങ്ങൾ",  en: "Vessel Setup" },
  vesselSubtitle: { ta: "உங்கள் கப்பலை அமைக்கவும்", ml: "നിങ്ങളുടെ ബോട്ട് സജ്ജമാക്കുക", en: "Set up your first vessel" },
  vesselName:     { ta: "கப்பல் பெயர்",         ml: "ബോട്ടിന്റെ പേര്",  en: "Vessel Name" },
  category:       { ta: "வகை",                 ml: "വർഗ്ഗം",           en: "Category" },
  regNumber:      { ta: "பதிவு எண்",            ml: "രജിസ്ട്രേഷൻ നം.", en: "Registration Number" },
  getStarted:     { ta: "தொடரவும்",             ml: "ആരംഭിക്കുക",       en: "Get Started" },
  back:           { ta: "திரும்பு",             ml: "മടങ്ങുക",          en: "Back" },
};

function t(key: string, lang: Lang): string {
  return STRINGS[key]?.[lang] ?? key;
}

const slideVariants = {
  initial: { x: 60, opacity: 0 },
  animate: { x: 0, opacity: 1 },
  exit:    { x: -60, opacity: 0 },
};

function BackButton({ onBack, lang }: { onBack: () => void; lang: Lang }) {
  return (
    <button onClick={onBack} className="flex items-center gap-1.5 mb-6"
      style={{ color: TEAL, fontWeight: 700, fontSize: 14 }}>
      <ArrowLeft size={18} color={TEAL} />
      {t("back", lang)}
    </button>
  );
}

export function Onboarding({ onComplete, onLogin, language, onLanguageChange }: Props) {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>("language");
  const [lang, setLang] = useState<Lang>(language);
  const [phone, setPhone] = useState("6383479548");
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [vesselName, setVesselName] = useState("");
  const [category, setCategory] = useState<VesselCategory>("BOAT");
  const [regNumber, setRegNumber] = useState("");

  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [otpError, setOtpError] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);

  const handleOtpChange = (i: number, val: string) => {
    if (val.length > 1) return;
    const next = [...otp];
    next[i] = val;
    setOtp(next);
    if (val && i < 5) document.getElementById(`otp-${i + 1}`)?.focus();
  };

  const handleOtpKeyDown = (i: number, e: React.KeyboardEvent) => {
    if (e.key === "Backspace" && !otp[i] && i > 0) {
      document.getElementById(`otp-${i - 1}`)?.focus();
    }
  };

  const handleSendOtp = async () => {
    setOtpError("");
    const identifier = phone.trim().toLowerCase();
    const staffRole = demoStaffRole(identifier);
    if (staffRole) {
      try {
        recordAudit(staffRole, "Sandbox session opened", `${identifier} · ${staffRole === "owner" ? "Super admin" : "Developer"} preview via shared login`);
        navigate("/staff", { state: { demoStaffEmail: identifier } });
      } catch {
        setOtpError("Could not open the demo admin session. Check browser storage and try again.");
      }
      return;
    }
    if (!/^\d{10}$/.test(phone)) {
      setOtpError("Use your 10-digit registered mobile number. Demo staff emails: admin@kanaku.com or developer@kanaku.com.");
      return;
    }
    if (!isConfigured) {
      if (phone.replace(/\D/g, "") !== "6383479548") { setOtpError("Demo login uses phone 6383479548. Real SMS login is not configured yet."); return; }
      setStep("otp");
      return;
    }
    setSendingOtp(true);
    const { error } = await sendOTP(phone);
    setSendingOtp(false);
    if (error) {
      setOtpError(error);
      return;
    }
    setStep("otp");
    setResendCooldown(30);
    const timer = setInterval(() => {
      setResendCooldown(c => {
        if (c <= 1) { clearInterval(timer); return 0; }
        return c - 1;
      });
    }, 1000);
  };

  const handleVerifyOtp = async () => {
    const code = otp.join("");
    setOtpError("");
    if (!isConfigured) {
      if (phone.replace(/\D/g, "") !== "6383479548" || code !== "000123") { setOtpError("Use demo phone 6383479548 and demo OTP 000123."); return; }
      setVerifyingOtp(true);
      try {
        const userId = "demo-phone-6383479548";
        saveSession({ user_id: userId, access_token: "", refresh_token: "" });
        if (!await onLogin(userId, true)) setStep("setup");
      } catch { setOtpError("Saved account could not be opened. Please try again; do not clear browser data."); }
      finally { setVerifyingOtp(false); }
      return;
    }
    if (code.length < 6) {
      setOtpError("Please enter the 6-digit OTP");
      return;
    }
    setVerifyingOtp(true);
    const { userId, error } = await verifyOTP(phone, code);
    setVerifyingOtp(false);
    if (error || !userId) {
      setOtpError(error ?? "OTP verification failed. Try again.");
      return;
    }
    try { if (!await onLogin(userId, false)) setStep("setup"); }
    catch { setOtpError("Could not load your saved account. Please retry."); }
  };

  const handleComplete = () => {
    const vessel: Vessel = {
      id: Date.now().toString(),
      name: vesselName || "VACHANAM",
      displayName: vesselName || "VACHANAM",
      category,
      regNumber: regNumber || "TN-001-2024",
    };
    onComplete(vessel);
  };

  const langOptions: Array<{ code: Lang; label: string; color: string }> = [
    { code: "ta", label: "தமிழ்",   color: CORAL },
    { code: "ml", label: "മലയാളം", color: TEAL  },
    { code: "en", label: "English", color: GOLD  },
  ];

  return (
    <div className="h-full flex flex-col"
      style={{ background: "linear-gradient(180deg, #0A1628 0%, #0D2545 100%)" }}>
      <div className="flex-1 overflow-auto">
        <AnimatePresence mode="wait">

          {/* ── Step 1: Language ── */}
          {step === "language" && (
            <motion.div key="language" variants={slideVariants}
              initial="initial" animate="animate" exit="exit" transition={{ duration: 0.28 }}
              className="flex flex-col items-center justify-center h-full px-6 py-10">
              <BrandLogo className="mb-4" />
              <div style={{ color: GOLD, fontSize: 20, fontWeight: 800, marginBottom: 10 }}>கணக்கு</div>
              <p style={{ color: "rgba(240,245,250,0.55)", fontSize: 13, marginBottom: 36, textAlign: "center" }}>
                Choose your language · மொழி தேர்ந்தெடு · ഭാഷ തിരഞ്ഞെടുക്കുക
              </p>
              {!isConfigured && (
                <div className="mb-4 px-4 py-2 rounded-xl w-full max-w-xs text-center"
                  style={{ background: "rgba(255,209,102,0.1)", border: "1px solid rgba(255,209,102,0.3)" }}>
                  <p style={{ color: GOLD, fontSize: 11, fontWeight: 700 }}>DEMO LOGIN · 6383479548 · OTP 000123<br />Same-browser saved data only. Not secure SMS authentication.</p>
                </div>
              )}
              <div className="flex flex-col gap-3 w-full max-w-xs">
                {langOptions.map(opt => (
                  <button key={opt.code}
                    onClick={() => { setLang(opt.code); onLanguageChange(opt.code); setStep("login"); }}
                    className="py-5 rounded-2xl text-center transition-all active:scale-95"
                    style={{ background: `${opt.color}14`, border: `2px solid ${opt.color}55`, color: "#fff", fontSize: 22, fontWeight: 800 }}>
                    {opt.label}
                  </button>
                ))}
              </div>
            </motion.div>
          )}

          {/* ── Step 2: Login ── */}
          {step === "login" && (
            <motion.div key="login" variants={slideVariants}
              initial="initial" animate="animate" exit="exit" transition={{ duration: 0.28 }}
              className="flex flex-col px-6 pt-10">
              <BackButton onBack={() => setStep("language")} lang={lang} />
              <BrandLogo variant="compact" className="mb-6" />
              <h1 style={{ color: "#fff", fontSize: 28, fontWeight: 900, marginBottom: 6 }}>{t("signIn", lang)}</h1>
              <p style={{ color: "rgba(240,245,250,0.55)", marginBottom: 36, fontSize: 14 }}>{t("loginHint", lang)}</p>
              <div className="rounded-2xl p-4 mb-4"
                style={{ background: "rgba(255,255,255,0.07)", border: "1.5px solid rgba(255,255,255,0.12)" }}>
                <div style={{ color: "rgba(240,245,250,0.45)", fontSize: 12, marginBottom: 4 }}>
                  {t("loginField", lang)}
                </div>
                <div className="flex items-center gap-2">
                  <input type="text" autoCapitalize="none" autoCorrect="off" autoComplete="username" aria-label={t("loginField", lang)} value={phone}
                    onChange={e => { setPhone(e.target.value); setOtpError(""); }}
                    onKeyDown={e => { if (e.key === "Enter" && !sendingOtp) void handleSendOtp(); }}
                    placeholder="6383479548 / admin@kanaku.com"
                    className="flex-1 bg-transparent outline-none"
                    style={{ color: "#fff", fontSize: 20, fontWeight: 700 }} />
                </div>
              </div>
              {otpError && step === "login" && (
                <div className="mb-4 p-3 rounded-xl" style={{ background: "rgba(212,24,61,0.12)", border: "1px solid rgba(212,24,61,0.3)" }}>
                  <p style={{ color: "#ff6b6b", fontSize: 13 }}>{otpError}</p>
                </div>
              )}
              <button onClick={handleSendOtp}
                disabled={!phone.trim() || sendingOtp}
                className="py-4 rounded-2xl flex items-center justify-center gap-2 transition-all"
                style={{ background: phone.length >= 10 ? CORAL : "rgba(255,107,53,0.25)", color: "#fff", fontSize: 17, fontWeight: 800 }}>
                {sendingOtp ? <Loader2 size={20} className="animate-spin" /> : <>{t("continue", lang)} <ChevronRight size={20} /></>}
              </button>
              <p className="mt-4 pb-6 text-center text-xs text-slate-400">{t("adminDemoHint", lang)}</p>
            </motion.div>
          )}

          {/* ── Step 3: OTP ── */}
          {step === "otp" && (
            <motion.div key="otp" variants={slideVariants}
              initial="initial" animate="animate" exit="exit" transition={{ duration: 0.28 }}
              className="flex flex-col px-6 pt-10">
              <BackButton onBack={() => { setStep("login"); setOtpError(""); setOtp(["","","","","",""]); }} lang={lang} />
              <h1 style={{ color: "#fff", fontSize: 28, fontWeight: 900, marginBottom: 6 }}>{t("enterOtp", lang)}</h1>
              <p style={{ color: "rgba(240,245,250,0.55)", marginBottom: 36, fontSize: 14 }}>
                +91 {phone} {t("sentTo", lang)}
              </p>
              <div className="flex gap-2 justify-center mb-4">
                {otp.map((v, i) => (
                  <input key={i} id={`otp-${i}`} type="tel" maxLength={1} value={v}
                    onChange={e => handleOtpChange(i, e.target.value.replace(/\D/g, ""))}
                    onKeyDown={e => handleOtpKeyDown(i, e)}
                    className="w-11 h-14 rounded-xl text-center outline-none"
                    style={{ background: "rgba(255,255,255,0.09)", border: `2px solid ${v ? CORAL : "rgba(255,255,255,0.15)"}`, color: "#fff", fontSize: 22, fontWeight: 900 }} />
                ))}
              </div>
              {otpError && (
                <div className="mb-4 p-3 rounded-xl" style={{ background: "rgba(212,24,61,0.12)", border: "1px solid rgba(212,24,61,0.3)" }}>
                  <p style={{ color: "#ff6b6b", fontSize: 13 }}>{otpError}</p>
                </div>
              )}
              <button onClick={handleVerifyOtp}
                disabled={verifyingOtp}
                className="py-4 rounded-2xl flex items-center justify-center gap-2"
                style={{ background: CORAL, color: "#fff", fontSize: 17, fontWeight: 800 }}>
                {verifyingOtp ? <Loader2 size={20} className="animate-spin" /> : <>{t("verify", lang)} <ChevronRight size={20} /></>}
              </button>
              <div className="flex items-center justify-center gap-2 mt-4">
                <p style={{ color: "rgba(240,245,250,0.45)", fontSize: 13 }}>{t("noOtp", lang)}</p>
                {resendCooldown > 0 ? (
                  <span style={{ color: "rgba(240,245,250,0.3)", fontSize: 13 }}>Resend in {resendCooldown}s</span>
                ) : (
                  <button onClick={handleSendOtp} disabled={sendingOtp}
                    style={{ color: TEAL, fontWeight: 700, fontSize: 13 }}>
                    {t("resend", lang)}
                  </button>
                )}
              </div>
            </motion.div>
          )}

          {/* ── Step 4: Vessel Setup ── */}
          {step === "setup" && (
            <motion.div key="setup" variants={slideVariants}
              initial="initial" animate="animate" exit="exit" transition={{ duration: 0.28 }}
              className="flex flex-col px-5 pt-10 pb-8">
              <BackButton onBack={() => setStep("otp")} lang={lang} />
              <div role="status" className="mb-5 rounded-xl border border-amber-200/25 bg-amber-200/10 p-4 text-sm leading-relaxed text-amber-100">No readable saved vessel was found for this account in this browser. For older data, open the original browser and site address. Creating a vessel here will not recover records from another device.</div>
              <h1 style={{ color: "#fff", fontSize: 26, fontWeight: 900, marginBottom: 4 }}>{t("vesselSetup", lang)}</h1>
              <p style={{ color: "rgba(240,245,250,0.55)", marginBottom: 28, fontSize: 13 }}>{t("vesselSubtitle", lang)}</p>

              <div className="mb-5">
                <label style={{ color: "rgba(240,245,250,0.55)", fontSize: 12, display: "block", marginBottom: 6, fontWeight: 600 }}>{t("vesselName", lang)}</label>
                <input value={vesselName} onChange={e => setVesselName(e.target.value)}
                  placeholder="e.g. VACHANAM"
                  className="w-full p-4 rounded-2xl outline-none"
                  style={{ background: "rgba(255,255,255,0.07)", border: `1.5px solid ${vesselName ? CORAL : "rgba(255,255,255,0.12)"}`, color: "#fff", fontSize: 18, fontWeight: 700 }} />
              </div>

              <div className="mb-5">
                <label style={{ color: "rgba(240,245,250,0.55)", fontSize: 12, display: "block", marginBottom: 10, fontWeight: 600 }}>{t("category", lang)}</label>
                <div className="grid grid-cols-2 gap-3">
                  {(["BOAT", "VALLAM"] as VesselCategory[]).map(cat => (
                    <button key={cat} onClick={() => setCategory(cat)}
                      className="p-4 rounded-2xl flex flex-col items-center gap-2 transition-all"
                      style={{ background: category === cat ? (cat === "BOAT" ? "rgba(255,107,53,0.2)" : "rgba(0,180,166,0.2)") : "rgba(255,255,255,0.05)", border: `2px solid ${category === cat ? (cat === "BOAT" ? CORAL : TEAL) : "rgba(255,255,255,0.1)"}` }}>
                      <span style={{ fontSize: 36 }}>{cat === "BOAT" ? "⛵" : "🚣"}</span>
                      <span style={{ color: "#fff", fontWeight: 800, fontSize: 16 }}>{cat}</span>
                      <span style={{ color: "rgba(240,245,250,0.45)", fontSize: 11 }}>
                        {cat === "BOAT" ? "Category 1 · Diesel" : "Category 2 · Kerosine"}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="mb-8">
                <label style={{ color: "rgba(240,245,250,0.55)", fontSize: 12, display: "block", marginBottom: 6, fontWeight: 600 }}>{t("regNumber", lang)}</label>
                <input value={regNumber} onChange={e => setRegNumber(e.target.value)}
                  placeholder="TN-MNP-001"
                  className="w-full p-4 rounded-2xl outline-none"
                  style={{ background: "rgba(255,255,255,0.07)", border: "1.5px solid rgba(255,255,255,0.12)", color: "#fff", fontSize: 15 }} />
              </div>

              <button onClick={handleComplete} disabled={!vesselName}
                className="py-4 rounded-2xl flex items-center justify-center gap-2"
                style={{ background: vesselName ? CORAL : "rgba(255,107,53,0.25)", color: "#fff", fontSize: 18, fontWeight: 800 }}>
                {t("getStarted", lang)} <ChevronRight size={20} />
              </button>
            </motion.div>
          )}

        </AnimatePresence>
      </div>
    </div>
  );
}
