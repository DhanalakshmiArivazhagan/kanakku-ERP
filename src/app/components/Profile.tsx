import { useState } from "react";
import { Button } from "./ui/button";
import { homeCopy, type Language } from "../lib/language";
import { Subscription } from "./Subscription";
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";
import {
  Shield, FileText, ClipboardList, Plus, Star, MessageSquare,
  Headphones, HelpCircle, Bug, ChevronRight, X, Check, Send, Phone, Mail
} from "lucide-react";
import type { Vessel, VesselDocument } from "./types";
import { documentDaysLeft, useVesselDocuments } from "../lib/documents";

interface Props {
  vessel: Vessel;
  onAddVessel: () => void;
  language: Language;
  onLanguageChange: (language: Language) => void;
}

const CORAL = "#FF6B35";
const TEAL = "#00B4A6";
const GOLD = "#FFD166";
const NAVY_CARD = "#0D1E35";
const NAVY = "#0A1628";

function docIcon(type: string) {
  if (type === "licence") return <span style={{ fontSize: 22 }}>⚓</span>;
  if (type === "insurance") return <Shield size={20} color={TEAL} />;
  if (type === "permit") return <ClipboardList size={20} color={GOLD} />;
  return <FileText size={20} color="rgba(240,245,250,0.5)" />;
}

function docStatus(expiry: string) {
  if (!expiry) return { label: "Unknown", color: "rgba(240,245,250,0.5)" };
  const days = documentDaysLeft(expiry);
  if (days === null) return { label: "Unknown", color: "rgba(240,245,250,0.5)" };
  if (days < 0) return { label: "Expired", color: "#d4183d" };
  if (days < 15) return { label: `${days}d left`, color: "#d4183d" };
  if (days < 30) return { label: `${days}d left`, color: GOLD };
  return { label: "Valid", color: "#22c55e" };
}

// ---------- Modals ----------
function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 200, display: "flex", alignItems: "flex-end", background: "rgba(0,0,0,0.75)" }}>
      <div className="w-full rounded-t-3xl" style={{ background: "#0D1E35", border: "1px solid rgba(255,255,255,0.1)", maxHeight: "85vh", overflowY: "auto" }}>
        <div className="flex items-center justify-between p-5" style={{ borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
          <span style={{ color: "#f0f5fa", fontWeight: 800, fontSize: 18 }}>{title}</span>
          <button onClick={onClose} className="w-9 h-9 rounded-full flex items-center justify-center" style={{ background: "rgba(255,255,255,0.08)" }}>
            <X size={18} color="#f0f5fa" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

function RateModal({ onClose }: { onClose: () => void }) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [submitted, setSubmitted] = useState(false);

  return (
    <Modal title="Rate KANAKU" onClose={onClose}>
      {submitted ? (
        <div className="flex flex-col items-center py-8">
          <span style={{ fontSize: 48 }}>🎉</span>
          <div style={{ color: GOLD, fontWeight: 900, fontSize: 20, marginTop: 12 }}>Thank you!</div>
          <div style={{ color: "rgba(240,245,250,0.6)", fontSize: 14, marginTop: 4 }}>Your rating helps us improve.</div>
        </div>
      ) : (
        <>
          <p style={{ color: "rgba(240,245,250,0.6)", fontSize: 14, marginBottom: 24, textAlign: "center" }}>
            How would you rate your experience with KANAKU?
          </p>
          <div className="flex justify-center gap-3 mb-6">
            {[1, 2, 3, 4, 5].map(s => (
              <button key={s}
                onMouseEnter={() => setHover(s)} onMouseLeave={() => setHover(0)}
                onClick={() => setRating(s)}
                style={{ fontSize: 40, transition: "transform 0.1s", transform: (hover || rating) >= s ? "scale(1.15)" : "scale(1)" }}>
                {(hover || rating) >= s ? "⭐" : "☆"}
              </button>
            ))}
          </div>
          {rating > 0 && (
            <div style={{ color: "rgba(240,245,250,0.5)", fontSize: 13, textAlign: "center", marginBottom: 16 }}>
              {["", "Poor", "Fair", "Good", "Great", "Excellent!"][rating]}
            </div>
          )}
          <button onClick={() => setSubmitted(true)} disabled={rating === 0}
            className="w-full py-4 rounded-2xl"
            style={{ background: rating > 0 ? CORAL : "rgba(255,255,255,0.06)", color: rating > 0 ? "#fff" : "rgba(240,245,250,0.4)", fontWeight: 800, fontSize: 16 }}>
            Submit Rating
          </button>
        </>
      )}
    </Modal>
  );
}

function FeedbackModal({ onClose }: { onClose: () => void }) {
  const [text, setText] = useState("");
  const [sent, setSent] = useState(false);

  return (
    <Modal title="Send Feedback" onClose={onClose}>
      {sent ? (
        <div className="flex flex-col items-center py-8">
          <div className="w-16 h-16 rounded-full flex items-center justify-center mb-4" style={{ background: "rgba(0,180,166,0.15)" }}>
            <Send size={28} color={TEAL} />
          </div>
          <div style={{ color: TEAL, fontWeight: 900, fontSize: 20 }}>Feedback Sent!</div>
          <div style={{ color: "rgba(240,245,250,0.6)", fontSize: 14, marginTop: 4 }}>We'll review it shortly. Thank you!</div>
        </div>
      ) : (
        <>
          <p style={{ color: "rgba(240,245,250,0.6)", fontSize: 14, marginBottom: 16 }}>
            Tell us what you love, what's missing, or what we can improve.
          </p>
          <textarea value={text} onChange={e => setText(e.target.value)}
            rows={5} placeholder="Your feedback here..."
            className="w-full p-4 rounded-2xl outline-none mb-4 resize-none"
            style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", color: "#f0f5fa", fontSize: 14 }} />
          <button onClick={() => setSent(true)} disabled={text.trim().length < 5}
            className="w-full py-4 rounded-2xl flex items-center justify-center gap-2"
            style={{ background: text.trim().length >= 5 ? TEAL : "rgba(255,255,255,0.06)", color: text.trim().length >= 5 ? "#fff" : "rgba(240,245,250,0.4)", fontWeight: 800, fontSize: 16 }}>
            <Send size={18} /> Send Feedback
          </button>
        </>
      )}
    </Modal>
  );
}

function SupportModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="Contact Support" onClose={onClose}>
      <p style={{ color: "rgba(240,245,250,0.6)", fontSize: 14, marginBottom: 24 }}>
        Our support team speaks Tamil & English. We typically respond within 2 hours.
      </p>
      <div className="flex flex-col gap-3">
        <a href="https://wa.me/919876543210?text=Hi%20KANAKU%20Support"
          target="_blank" rel="noreferrer"
          className="p-4 rounded-2xl flex items-center gap-4"
          style={{ background: "rgba(37,211,102,0.12)", border: "1.5px solid rgba(37,211,102,0.3)", textDecoration: "none" }}>
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: "rgba(37,211,102,0.15)" }}>
            <Phone size={22} color="#25d366" />
          </div>
          <div>
            <div style={{ color: "#25d366", fontWeight: 800, fontSize: 16 }}>WhatsApp</div>
            <div style={{ color: "rgba(240,245,250,0.5)", fontSize: 12 }}>+91 98765 43210 · Chat now</div>
          </div>
          <ChevronRight size={18} color="rgba(240,245,250,0.3)" style={{ marginLeft: "auto" }} />
        </a>
        <a href="mailto:support@kanaku.app?subject=KANAKU%20Support"
          className="p-4 rounded-2xl flex items-center gap-4"
          style={{ background: "rgba(255,107,53,0.12)", border: "1.5px solid rgba(255,107,53,0.3)", textDecoration: "none" }}>
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: "rgba(255,107,53,0.15)" }}>
            <Mail size={22} color={CORAL} />
          </div>
          <div>
            <div style={{ color: CORAL, fontWeight: 800, fontSize: 16 }}>Email</div>
            <div style={{ color: "rgba(240,245,250,0.5)", fontSize: 12 }}>support@kanaku.app</div>
          </div>
          <ChevronRight size={18} color="rgba(240,245,250,0.3)" style={{ marginLeft: "auto" }} />
        </a>
      </div>
      <div className="mt-4 p-3 rounded-xl" style={{ background: "rgba(255,255,255,0.04)" }}>
        <div style={{ color: "rgba(240,245,250,0.4)", fontSize: 12 }}>
          Support hours: Mon–Sat, 8 AM – 8 PM IST
        </div>
      </div>
    </Modal>
  );
}

function FAQModal({ onClose }: { onClose: () => void }) {
  const [open, setOpen] = useState<number | null>(null);
  const faqs = [
    { q: "How do I add a second vessel?", a: "Go to Profile → Vessels section → tap 'Add Another Vessel'. If you use the same name, the app auto-renames both as VESSEL-1 and VESSEL-2." },
    { q: "Can I use the app offline?", a: "Yes! KANAKU works fully offline. All your data is saved locally and syncs to cloud automatically when you're connected to the internet." },
    { q: "How is the salary calculated?", a: "Net Amount = Fish Sold − Fuel − Ice − Ration − Commission − Travel − Misc. Then Owner Share = Net × Owner% and Workers Share = Net × Workers%." },
    { q: "How do I invite crew members?", a: "The annual plan is ₹15,000 per boat. Referral codes give another customer a discount; they do not grant access to vessel data. Multi-device access requires the cloud backend." },
    { q: "What's the difference between BOAT and VALLAM?", a: "BOAT (Category 1) uses Diesel and Ice. VALLAM (Category 2) uses Kerosine and Petrol instead. The fuel entry screens differ accordingly." },
    { q: "How do I reset my trip data?", a: "Swipe left on any trip in the Trip List to delete it. For full data reset, contact support — this cannot be undone." },
  ];

  return (
    <Modal title="FAQ / Help Guide" onClose={onClose}>
      <div className="flex flex-col gap-2">
        {faqs.map((faq, i) => (
          <div key={i} className="rounded-2xl overflow-hidden" style={{ border: "1px solid rgba(255,255,255,0.08)" }}>
            <button className="w-full p-4 flex items-center justify-between text-left"
              onClick={() => setOpen(open === i ? null : i)}
              style={{ background: open === i ? "rgba(0,180,166,0.08)" : "rgba(255,255,255,0.03)" }}>
              <span style={{ color: "#f0f5fa", fontWeight: 700, fontSize: 14, flex: 1, paddingRight: 12 }}>{faq.q}</span>
              <span style={{ color: TEAL, fontSize: 18, flexShrink: 0 }}>{open === i ? "−" : "+"}</span>
            </button>
            {open === i && (
              <div className="px-4 pb-4 pt-2" style={{ background: "rgba(0,180,166,0.05)" }}>
                <p style={{ color: "rgba(240,245,250,0.7)", fontSize: 13, lineHeight: 1.7 }}>{faq.a}</p>
              </div>
            )}
          </div>
        ))}
      </div>
    </Modal>
  );
}

function BugModal({ onClose }: { onClose: () => void }) {
  const [desc, setDesc] = useState("");
  const [steps, setSteps] = useState("");
  const [sent, setSent] = useState(false);

  return (
    <Modal title="Report a Bug" onClose={onClose}>
      {sent ? (
        <div className="flex flex-col items-center py-8">
          <span style={{ fontSize: 48 }}>🐛</span>
          <div style={{ color: CORAL, fontWeight: 900, fontSize: 20, marginTop: 12 }}>Bug Reported!</div>
          <div style={{ color: "rgba(240,245,250,0.6)", fontSize: 14, marginTop: 4 }}>We'll squash it soon. Thank you!</div>
        </div>
      ) : (
        <>
          <div className="mb-4">
            <label style={{ color: "rgba(240,245,250,0.5)", fontSize: 12, display: "block", marginBottom: 6 }}>Describe the bug *</label>
            <textarea value={desc} onChange={e => setDesc(e.target.value)}
              rows={3} placeholder="What went wrong?"
              className="w-full p-3 rounded-xl outline-none resize-none"
              style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "#f0f5fa", fontSize: 14 }} />
          </div>
          <div className="mb-5">
            <label style={{ color: "rgba(240,245,250,0.5)", fontSize: 12, display: "block", marginBottom: 6 }}>Steps to reproduce (optional)</label>
            <textarea value={steps} onChange={e => setSteps(e.target.value)}
              rows={3} placeholder="1. Tap on... 2. Then..."
              className="w-full p-3 rounded-xl outline-none resize-none"
              style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "#f0f5fa", fontSize: 14 }} />
          </div>
          <button onClick={() => setSent(true)} disabled={desc.trim().length < 5}
            className="w-full py-4 rounded-2xl flex items-center justify-center gap-2"
            style={{ background: desc.trim().length >= 5 ? "#d4183d" : "rgba(255,255,255,0.06)", color: desc.trim().length >= 5 ? "#fff" : "rgba(240,245,250,0.4)", fontWeight: 800, fontSize: 16 }}>
            <Bug size={18} /> Submit Bug Report
          </button>
        </>
      )}
    </Modal>
  );
}

// -------- Main Profile Component --------
export function Profile({ vessel, onAddVessel, language, onLanguageChange }: Props) {
  const { docs, updateDocument, error: documentError } = useVesselDocuments(vessel.id);
  const [expandedDoc, setExpandedDoc] = useState<string | null>(null);
  const [modal, setModal] = useState<"rate" | "feedback" | "support" | "faq" | "bug" | null>(null);

  const usedGB = 1.4;
  const totalGB = 5;
  const storageData = [
    { name: "Used", value: usedGB },
    { name: "Free", value: totalGB - usedGB },
  ];

  const toggleNotify = (id: string, field: keyof VesselDocument) => {
    const doc = docs.find(item => item.id === id);
    if (doc) updateDocument(id, { [field]: !doc[field] });
  };


  const cardStyle: React.CSSProperties = { background: NAVY_CARD, border: "1px solid rgba(255,255,255,0.07)", borderRadius: 24, marginBottom: 12 };

  return (
    <div className="pb-32 px-4 pt-4" style={{ background: NAVY }}>
      {/* Vessel header */}
      <div className="p-5 rounded-3xl mb-4" style={{ background: "linear-gradient(135deg, #0D2545 0%, #0A3060 100%)", border: "1px solid rgba(255,255,255,0.08)" }}>
        <div style={{ fontSize: 36 }}>{vessel.category === "BOAT" ? "⛵" : "🚣"}</div>
        <div style={{ color: "#fff", fontWeight: 900, fontSize: 22, marginTop: 8 }}>{vessel.displayName}</div>
        <div style={{ color: "rgba(240,245,250,0.5)", fontSize: 13 }}>{vessel.regNumber} · {vessel.category}</div>
        <div className="mt-3 inline-flex px-3 py-1 rounded-full" style={{ background: "rgba(255,107,53,0.15)", border: "1px solid rgba(255,107,53,0.3)" }}>
          <span style={{ color: CORAL, fontSize: 12, fontWeight: 700 }}>Category {vessel.category === "BOAT" ? 1 : 2}</span>
        </div>
      </div>

      {/* Documents */}
      {documentError && <p role="alert" className="mb-3 text-sm text-red-300">{documentError}</p>}
      <p className="mb-3 text-xs text-slate-400">Document details save automatically in this browser only. Dates update the status and home-page alerts.</p>
      <div style={{ color: "rgba(240,245,250,0.5)", fontSize: 12, fontWeight: 700, letterSpacing: 1, marginBottom: 10 }}>DOCUMENTS</div>
      {docs.map(doc => {
        const status = docStatus(doc.expiryDate);
        return (
          <div key={doc.id} style={cardStyle}>
            <button className="w-full p-4 flex items-center justify-between"
              onClick={() => setExpandedDoc(expandedDoc === doc.id ? null : doc.id)}>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "rgba(255,255,255,0.06)" }}>
                  {docIcon(doc.type)}
                </div>
                <div className="text-left">
                  <div style={{ color: "#f0f5fa", fontWeight: 700, fontSize: 14 }}>{doc.label}</div>
                  <div style={{ color: "rgba(240,245,250,0.5)", fontSize: 12 }}>{doc.docNumber}</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-full text-xs font-bold"
                  style={{ background: `${status.color}18`, color: status.color }}>{status.label}</span>
                <span style={{ color: "rgba(240,245,250,0.3)", fontSize: 18 }}>{expandedDoc === doc.id ? "−" : "+"}</span>
              </div>
            </button>
            {expandedDoc === doc.id && (
              <div className="px-4 pb-4" style={{ borderTop: "1px solid rgba(255,255,255,0.05)" }}>
                <div className="grid grid-cols-2 gap-3 mt-4 mb-4">
                  <div>
                    <label style={{ color: "rgba(240,245,250,0.5)", fontSize: 12, display: "block", marginBottom: 4 }}>Document No.</label>
                    <input value={doc.docNumber} onChange={event => updateDocument(doc.id, { docNumber: event.target.value })} className="w-full p-2 rounded-xl outline-none text-sm"
                      style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "#f0f5fa" }} />
                  </div>
                  <div>
                    <label style={{ color: "rgba(240,245,250,0.5)", fontSize: 12, display: "block", marginBottom: 4 }}>Expiry Date</label>
                    <DatePickerInput value={doc.expiryDate} onChange={value => updateDocument(doc.id, { expiryDate: value })} />
                  </div>
                </div>
                <div style={{ color: "rgba(240,245,250,0.5)", fontSize: 12, marginBottom: 8 }}>Reminders</div>
                <div className="flex flex-wrap gap-2 mb-3">
                  {([["notify30", "30 days"], ["notify15", "15 days"], ["notify7", "7 days"], ["notifyDay", "Day of"]] as const).map(([field, label]) => (
                    <button key={field} onClick={() => toggleNotify(doc.id, field)}
                      className="px-3 py-1 rounded-full text-xs font-bold transition-all"
                      style={{
                        background: doc[field] ? "rgba(0,180,166,0.15)" : "rgba(255,255,255,0.05)",
                        border: `1px solid ${doc[field] ? TEAL : "rgba(255,255,255,0.1)"}`,
                        color: doc[field] ? TEAL : "rgba(240,245,250,0.5)",
                      }}>
                      {doc[field] ? "✓ " : ""}{label}
                    </button>
                  ))}
                </div>
                <button className="w-full py-2 rounded-xl text-sm font-bold"
                  style={{ background: "rgba(255,107,53,0.12)", border: "1px dashed rgba(255,107,53,0.3)", color: CORAL }}>
                  📎 Upload Document
                </button>
              </div>
            )}
          </div>
        );
      })}

      <Subscription key={vessel.id} vessel={vessel} />

      {/* Storage */}
      <div style={{ color: "rgba(240,245,250,0.5)", fontSize: 12, fontWeight: 700, letterSpacing: 1, marginBottom: 10 }}>STORAGE</div>
      <div className="p-5 rounded-3xl mb-4 flex items-center gap-5" style={cardStyle}>
        <div style={{ width: 80, height: 80, flexShrink: 0 }}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie key="storage-pie" data={storageData} cx="50%" cy="50%" innerRadius={24} outerRadius={36} dataKey="value" startAngle={90} endAngle={-270} isAnimationActive={false}>
                <Cell key="used" fill={CORAL} />
                <Cell key="free" fill="rgba(255,255,255,0.08)" />
              </Pie>
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="flex-1">
          <div style={{ color: "#f0f5fa", fontWeight: 800 }}>{usedGB} GB / {totalGB} GB</div>
          <div style={{ color: "rgba(240,245,250,0.5)", fontSize: 12 }}>Used · {((usedGB / totalGB) * 100).toFixed(0)}% full</div>
          <div className="mt-2 flex gap-2 flex-wrap">
            {["10GB", "25GB", "50GB"].map(tier => (
              <span key={tier} className="px-2 py-0.5 rounded-full text-xs"
                style={{ background: "rgba(255,255,255,0.06)", color: "rgba(240,245,250,0.5)" }}>
                {tier} · Soon
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Vessel management */}
      <div style={{ color: "rgba(240,245,250,0.5)", fontSize: 12, fontWeight: 700, letterSpacing: 1, marginBottom: 10 }}>VESSELS</div>
      <div className="p-5 rounded-3xl mb-4" style={cardStyle}>
        <div className="flex items-center justify-between mb-4">
          <div>
            <div style={{ color: "#f0f5fa", fontWeight: 800 }}>{vessel.displayName}</div>
            <div style={{ color: "rgba(240,245,250,0.5)", fontSize: 12 }}>{vessel.category} · {vessel.regNumber}</div>
          </div>
          <span className="px-2 py-0.5 rounded-full text-xs" style={{ background: "rgba(0,180,166,0.12)", color: TEAL }}>Active</span>
        </div>
        <button onClick={onAddVessel}
          className="w-full py-3 rounded-2xl flex items-center justify-center gap-2 text-sm font-bold"
          style={{ background: "rgba(0,180,166,0.12)", color: TEAL, border: "1px dashed rgba(0,180,166,0.4)" }}>
          <Plus size={16} /> Add Another Vessel
        </button>
      </div>

      {/* Support & Feedback */}
      <div style={{ color: "rgba(240,245,250,0.5)", fontSize: 12, fontWeight: 700, letterSpacing: 1, marginBottom: 10 }}>SUPPORT & FEEDBACK</div>
      <div className="rounded-3xl overflow-hidden mb-4" style={cardStyle}>
        {[
          { icon: <Star size={18} color={GOLD} />, label: "Rate the App", sub: "Love KANAKU? Leave a star!", action: () => setModal("rate") },
          { icon: <MessageSquare size={18} color={TEAL} />, label: "Send Feedback", sub: "Tell us what you think", action: () => setModal("feedback") },
          { icon: <Headphones size={18} color={CORAL} />, label: "Contact Support", sub: "WhatsApp or Email", action: () => setModal("support") },
          { icon: <HelpCircle size={18} color="rgba(240,245,250,0.6)" />, label: "FAQ / Help Guide", sub: "Frequently asked questions", action: () => setModal("faq") },
          { icon: <Bug size={18} color="#d4183d" />, label: "Report a Bug", sub: "Help us fix issues", action: () => setModal("bug") },
        ].map((item, i) => (
          <button key={i} onClick={item.action}
            className="w-full flex items-center justify-between px-5 py-4 transition-all hover:opacity-80 active:opacity-60"
            style={{ borderBottom: i < 4 ? "1px solid rgba(255,255,255,0.05)" : "none", background: "transparent" }}>
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: "rgba(255,255,255,0.06)" }}>
                {item.icon}
              </div>
              <div className="text-left">
                <div style={{ color: "#f0f5fa", fontSize: 14, fontWeight: 700 }}>{item.label}</div>
                <div style={{ color: "rgba(240,245,250,0.4)", fontSize: 11 }}>{item.sub}</div>
              </div>
            </div>
            <ChevronRight size={16} color="rgba(240,245,250,0.3)" />
          </button>
        ))}
      </div>

      {/* App info */}
      <div className="p-4 rounded-3xl mb-4 text-center" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.05)" }}>
        <div style={{ color: "#f0f5fa", fontWeight: 900, fontSize: 18 }}>{homeCopy[language].name}</div>
        <div style={{ color: "rgba(240,245,250,0.4)", fontSize: 12, marginTop: 4 }}>Version 1.0.0 · Tamil Nadu Fisheries</div>
        <div className="flex justify-center gap-4 mt-3">
          {["Privacy Policy", "Terms of Use"].map(l => (
            <span key={l} style={{ color: TEAL, fontSize: 12, textDecoration: "underline", cursor: "pointer" }}>{l}</span>
          ))}
        </div>
        <div className="mt-3 flex justify-center gap-2">
          {([{ code: "en", label: "English" }, { code: "ta", label: "தமிழ்" }, { code: "ml", label: "മലയാളം" }] as const).map(option => (
            <Button key={option.code} size="sm" variant={language === option.code ? "default" : "secondary"} aria-pressed={language === option.code} onClick={() => onLanguageChange(option.code)}>
              {option.label}
            </Button>
          ))}
        </div>
      </div>

      {/* Modals */}
      {modal === "rate" && <RateModal onClose={() => setModal(null)} />}
      {modal === "feedback" && <FeedbackModal onClose={() => setModal(null)} />}
      {modal === "support" && <SupportModal onClose={() => setModal(null)} />}
      {modal === "faq" && <FAQModal onClose={() => setModal(null)} />}
      {modal === "bug" && <BugModal onClose={() => setModal(null)} />}
    </div>
  );
}
import { DatePickerInput } from "./DatePicker";
