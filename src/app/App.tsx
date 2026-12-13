import "../styles/fonts.css";
import { Link, RouterProvider, useNavigate } from "react-router";
import { router } from "./routes";
import { useEffect, useState, useRef } from "react";
import { homeCopy, readLanguage, saveLanguage, type Language } from "./lib/language";
import { readWorkspace, writeWorkspace, restoreUserWorkspace, deactivateWorkspace, listUserWorkspaces, activateUserWorkspace, type SavedWorkspace } from "./lib/localData";
import { AnimatePresence, motion } from "motion/react";
import { Wrench, LogOut, Wallet } from "lucide-react";
import { PayrollModule as Payroll } from "./components/PayrollModule";
import { SplashScreen } from "./components/SplashScreen";
import { BrandLogo } from "./components/BrandLogo";
import { Onboarding } from "./components/Onboarding";
import { Dashboard } from "./components/Dashboard";
import { TripList } from "./components/TripList";
import { NewTripModal } from "./components/NewTripModal";
import { Reports } from "./components/Reports";
import { Profile } from "./components/Profile";
import { BottomNav } from "./components/BottomNav";
import { MaintenanceScreen } from "./components/MaintenanceScreen";
import type { AppScreen, MainTab, Vessel, Trip, EquipmentPurchase } from "./components/types";
import {
  isBackendEnabled,
  restoreSession,
  loadVessels,
  saveVessel,
  loadTrips,
  saveTrip,
  updateTrip,
  deleteTrip,
  loadEquipment,
  syncEquipment,
  signOut,
  getSession,
  clearSession,
  portalRouteForRoles,
} from "./lib/db";

export function CustomerApp() {
  const navigate = useNavigate();
  const [language, setLanguage] = useState(readLanguage);
  const changeLanguage = (next: Language) => { saveLanguage(next); setLanguage(next); };
  const [saved] = useState(readWorkspace);
  const workspace = useRef<SavedWorkspace | null>(saved);
  const [storageError, setStorageError] = useState("");
  const [screen, setScreen] = useState<AppScreen>(saved ? "main" : "splash");
  const [tab, setTab] = useState<MainTab>(saved?.tab ?? "dashboard");
  const [vessel, setVessel] = useState<Vessel | null>(saved?.vessel ?? null);
  const [trips, setTrips] = useState<Trip[]>(saved?.trips ?? []);
  const [showNewTrip, setShowNewTrip] = useState(false);
  const [showMaintenance, setShowMaintenance] = useState(false);
  const [showPayroll, setShowPayroll] = useState(false);
  const [equipmentPurchases, setEquipmentPurchases] = useState<EquipmentPurchase[]>(saved?.equipment ?? []);
  const [loading, setLoading] = useState(false);
  const [showRecovery, setShowRecovery] = useState(false);
  const [recoveryError, setRecoveryError] = useState("");
  const recoveryUser = getSession()?.user_id ?? "demo";
  const recoverable = showRecovery ? listUserWorkspaces(recoveryUser, recoveryUser === "demo-phone-6383479548" || recoveryUser === "demo") : [];
  const openSavedVessel = (key: string) => {
    try {
      const restored = activateUserWorkspace(recoveryUser, key, recoveryUser === "demo-phone-6383479548" || recoveryUser === "demo");
      workspace.current = restored;
      setVessel(restored.vessel); setTrips(restored.trips); setEquipmentPurchases(restored.equipment); setTab("dashboard");
      setShowNewTrip(false); setShowPayroll(false); setShowMaintenance(false);
      setRecoveryError(""); setShowRecovery(false);
    } catch (error) { setRecoveryError(error instanceof Error ? error.message : "Could not open saved vessel."); }
  };
  const persist = (next: SavedWorkspace) => {
    try {
      writeWorkspace(next, getSession()?.user_id ?? "demo");
      workspace.current = next;
      setStorageError("");
      return true;
    } catch {
      setStorageError("Device storage is unavailable or full. Your change was not saved. Please free storage and try again.");
      return false;
    }
  };
  const cloudSave = async (operation: () => Promise<{ error: string | null }>) => {
    if (!isBackendEnabled) return;
    try {
      const result = await operation();
      if (result.error) setStorageError("Saved on this device. Backend sync failed; do not clear browser data.");
    } catch {
      setStorageError("Saved on this device. Backend sync is unavailable; do not clear browser data.");
    }
  };
  const handleTabChange = (nextTab: MainTab) => {
    if (workspace.current) persist({ ...workspace.current, tab: nextTab });
    setTab(nextTab);
  };

  // Restore existing OWNER session on /owner load or refresh
  useEffect(() => {
    let active = true;
    restoreSession().then(async ok => {
      if (!active) return;
      if (!ok) {
        navigate("/", { replace: true });
        return;
      }
      const s = getSession();
      if (!s?.roles?.includes("OWNER")) {
        navigate(portalRouteForRoles(s?.roles), { replace: true });
        return;
      }
      if (!vessel) {
        const vessels = await loadVessels();
        if (!active) return;
        if (vessels.length > 0) {
          const v = vessels[0];
          setVessel(v);
          const [fetchedTrips, fetchedEquip] = await Promise.all([
            loadTrips(v.id),
            loadEquipment(v.id),
          ]);
          if (!active) return;
          setTrips(fetchedTrips);
          setEquipmentPurchases(fetchedEquip);
          persist({ vessel: v, trips: fetchedTrips, equipment: fetchedEquip, tab: "dashboard" });
          setScreen("main");
        } else {
          setScreen("onboarding");
        }
      } else {
        setScreen("main");
      }
    });
    return () => {
      active = false;
    };
  }, [navigate]);

  const handleSplashDone = async () => {
    setLoading(true);
    let ok = false;
    try { ok = isBackendEnabled && await restoreSession(); } catch { ok = false; }
    if (ok) {
      const s = getSession();
      if (!s?.roles?.includes("OWNER")) {
        navigate(portalRouteForRoles(s?.roles), { replace: true });
        setLoading(false);
        return;
      }
      const vessels = await loadVessels();
      if (vessels.length > 0) {
        const v = vessels[0];
        setVessel(v);
        const [fetchedTrips, fetchedEquip] = await Promise.all([
          loadTrips(v.id),
          loadEquipment(v.id),
        ]);
        setTrips(fetchedTrips);
        setEquipmentPurchases(fetchedEquip);
        persist({ vessel: v, trips: fetchedTrips, equipment: fetchedEquip, tab: "dashboard" });
        setScreen("main");
      } else {
        setScreen("onboarding");
      }
    } else {
      setScreen("onboarding");
    }
    setLoading(false);
  };

  const handleOnboardingComplete = async (v: Vessel) => {
    let finalVessel = v;
    if (isBackendEnabled && getSession()?.access_token) {
      const res = await saveVessel(v);
      if (res.saved) finalVessel = res.saved;
    }
    if (!persist({ vessel: finalVessel, trips: [], equipment: [], tab: "dashboard" })) return;
    setVessel(finalVessel);
    setTrips([]);
    setEquipmentPurchases([]);
    setTab("dashboard");
    setScreen("main");
  };
  const handleLogin = async (userId: string, demo: boolean) => {
    let restored = restoreUserWorkspace(userId, demo);
    if (!restored && !demo) {
      const vessels = await loadVessels();
      if (vessels.length) {
        const ownerVessel = vessels[0];
        const [ownerTrips, equipment] = await Promise.all([loadTrips(ownerVessel.id), loadEquipment(ownerVessel.id)]);
        restored = { vessel: ownerVessel, trips: ownerTrips, equipment, tab: "dashboard" };
        if (!persist(restored)) throw new Error("Unable to save restored account.");
      }
    }
    if (!restored) return false;
    workspace.current = restored;
    setVessel(restored.vessel); setTrips(restored.trips); setEquipmentPurchases(restored.equipment); setTab(restored.tab);
    setShowNewTrip(false); setShowPayroll(false); setShowMaintenance(false);
    setScreen("main");
    return true;
  };

  const handleSaveTrip = async (trip: Trip) => {
    if (!workspace.current) return;
    const withVessel = { ...trip, vesselId: vessel?.id || "" };
    const nextTrips = [...workspace.current.trips.filter(item => item.id !== trip.id), withVessel];
    if (!persist({ ...workspace.current, trips: nextTrips })) return;
    setTrips(nextTrips);
    setShowNewTrip(false);
    await cloudSave(() => saveTrip(withVessel));
  };

  const handleDeleteTrip = async (id: string) => {
    if (!workspace.current) return;
    const nextTrips = workspace.current.trips.filter(item => item.id !== id);
    if (!persist({ ...workspace.current, trips: nextTrips })) return;
    setTrips(nextTrips);
    await cloudSave(() => deleteTrip(id));
  };

  const handleMarkHarbourPaid = async (tripIds: string[]) => {
    if (!workspace.current) return;
    const updated = workspace.current.trips.map(t =>
      tripIds.includes(t.id) ? { ...t, harbourPaid: true } : t
    );
    if (!persist({ ...workspace.current, trips: updated })) return;
    setTrips(updated);
    for (const id of tripIds) {
      const t = updated.find(x => x.id === id);
      if (t) await cloudSave(() => updateTrip(t));
    }
  };

  const handleEquipmentChange = async (items: EquipmentPurchase[]) => {
    if (!workspace.current || !persist({ ...workspace.current, equipment: items })) return;
    setEquipmentPurchases(items);
    if (vessel) await cloudSave(() => syncEquipment(vessel.id, items));
  };

  const handleLogout = async () => {
    try { deactivateWorkspace(); } catch { setStorageError("Could not sign out safely: device storage is unavailable."); return; }
    workspace.current = null;
    try { if (isBackendEnabled) await signOut(); } catch {}
    clearSession();
    setVessel(null);
    setTrips([]);
    setEquipmentPurchases([]);
    navigate("/", { replace: true });
  };

  const PhoneFrame = ({ children }: { children: React.ReactNode }) => (
    <div className="min-h-screen flex items-center justify-center"
      style={{ background: "#060d19", fontFamily: "'Nunito', sans-serif" }}>
      <div className="relative" style={{ width: 390, height: 844 }}>
        <div className="absolute inset-0 rounded-[48px] pointer-events-none z-10"
          style={{ border: "2px solid rgba(255,255,255,0.08)", boxShadow: "0 30px 80px rgba(0,0,0,0.8), inset 0 0 0 1px rgba(255,255,255,0.04)" }} />
        <div className="absolute top-0 left-1/2 -translate-x-1/2 z-20"
          style={{ width: 120, height: 30, background: "#060d19", borderRadius: "0 0 16px 16px" }} />
        <div className="absolute top-0 left-0 right-0 z-20 flex items-center justify-between px-8 pt-3 pb-1"
          style={{ height: 50, background: "transparent" }}>
          <span style={{ color: "rgba(240,245,250,0.7)", fontSize: 12, fontWeight: 700 }}>9:41</span>
          <div className="flex items-center gap-2">
            <span style={{ color: "rgba(240,245,250,0.7)", fontSize: 11 }}>📶 WiFi 🔋</span>
          </div>
        </div>
        <div className="absolute inset-0 rounded-[48px] overflow-hidden"
          style={{ paddingTop: 50, transform: "translateZ(0)", isolation: "isolate" }}>
          {children}
          {storageError && <div role="alert" className="absolute bottom-4 left-4 right-4 z-[60] rounded-xl border border-amber-300/40 bg-[#132038] p-3 text-xs text-amber-100">{storageError}</div>}
        </div>
      </div>
    </div>
  );

  if (screen === "splash") {
    return (
      <PhoneFrame>
        {loading ? (
          <div className="h-full flex flex-col items-center justify-center"
            style={{ background: "linear-gradient(180deg, #0A1628 0%, #0D2545 100%)" }}>
            <BrandLogo className="mb-4" />
            <div style={{ color: "#FFD166", fontSize: 16, fontWeight: 800, marginBottom: 24 }}>{homeCopy[language].name}</div>
            <div className="w-8 h-8 rounded-full border-2 border-t-transparent animate-spin"
              style={{ borderColor: "#FF6B35", borderTopColor: "transparent" }} />
          </div>
        ) : (
          <SplashScreen onDone={handleSplashDone} language={language} />
        )}
      </PhoneFrame>
    );
  }

  if (screen === "onboarding") {
    return (
      <PhoneFrame>
        <Onboarding
          initialStep="setup"
          onComplete={handleOnboardingComplete}
          onLogin={handleLogin}
          language={language}
          onLanguageChange={changeLanguage}
        />
      </PhoneFrame>
    );
  }

  if (screen === "main" && vessel) {
    return (
      <PhoneFrame>
        <div className="relative h-full flex flex-col" style={{ background: "#0A1628" }}>
          {/* Top bar */}
          <div className="flex items-center justify-between px-4 py-3"
            style={{ background: "#0D2545", borderBottom: "1px solid rgba(255,255,255,0.07)" }}>
            <div>
              <div style={{ color: "rgba(240,245,250,0.5)", fontSize: 11 }}>
                {tab === "dashboard" && homeCopy[language].overview}
                {tab === "trips" && "Trip Log"}
                {tab === "reports" && "Analytics"}
                {tab === "profile" && "Profile & Settings"}
              </div>
              <div style={{ color: "#fff", fontWeight: 900, fontSize: 18 }}>
                {tab === "dashboard" && <BrandLogo variant="compact" />}
                {tab === "trips" && "All Trips"}
                {tab === "reports" && "Reports"}
                {tab === "profile" && vessel.displayName}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => setShowPayroll(true)} aria-label="Open payroll" className="rounded-xl bg-teal-900/50 p-2 text-teal-300"><Wallet size={18} /></button>
              <button onClick={() => setShowMaintenance(true)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl"
                style={{ background: "rgba(255,107,53,0.12)", border: "1px solid rgba(255,107,53,0.25)" }}>
                <Wrench size={15} color="#FF6B35" />
                <span style={{ color: "#FF6B35", fontSize: 11, fontWeight: 700 }}>Maint.</span>
              </button>
              <button onClick={handleLogout}
                className="w-9 h-9 rounded-full flex items-center justify-center"
                style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.1)" }}
                title="Logout">
                <LogOut size={15} color="rgba(240,245,250,0.6)" />
              </button>
            </div>
          </div>

          {/* Main content */}
          <div className="border-b border-white/10 bg-[#0D1E35] px-4 py-2 text-[10px] text-slate-300" role={storageError ? "alert" : "status"}>
            {storageError || (isBackendEnabled ? "Synced with KANAKU ERP server · Local backup active." : "Saved on this browser.")}
          </div>
          <button onClick={() => setShowRecovery(true)} className="border-b border-white/10 bg-[#0D1E35] px-4 py-2 text-left text-xs font-bold text-teal-300">Missing old data? Open saved vessels</button>
          <div className="flex-1" style={{ overflow: "hidden", position: "relative" }}>
            <AnimatePresence mode="wait">
              {tab === "dashboard" && (
                <motion.div key="dashboard" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
                  style={{ position: "absolute", inset: 0, overflowY: "auto" }}>
                  <Dashboard vessel={vessel} trips={trips} onNewTrip={() => setShowNewTrip(true)} onMarkHarbourPaid={handleMarkHarbourPaid} />
                </motion.div>
              )}
              {tab === "trips" && (
                <motion.div key="trips" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
                  style={{ position: "absolute", inset: 0, overflowY: "auto" }}>
                  <TripList trips={trips} onDelete={handleDeleteTrip} />
                </motion.div>
              )}
              {tab === "reports" && (
                <motion.div key="reports" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
                  style={{ position: "absolute", inset: 0, overflowY: "auto" }}>
                  <Reports trips={trips} equipmentPurchases={equipmentPurchases} vessel={vessel} />
                </motion.div>
              )}
              {tab === "profile" && (
                <motion.div key="profile" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
                  style={{ position: "absolute", inset: 0, overflowY: "auto" }}>
                  <Profile vessel={vessel} onAddVessel={() => setScreen("onboarding")} language={language} onLanguageChange={changeLanguage} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {tab === "profile" && <Link to="/staff" className="border-t border-white/10 bg-[#0D1E35] px-4 py-3 text-center text-xs font-bold text-teal-300">Open KANAKU Admin · Sandbox</Link>}
          <BottomNav tab={tab} onChange={handleTabChange} onNewTrip={() => setShowNewTrip(true)} />
          {showRecovery && <div role="dialog" aria-modal="true" aria-label="Saved vessels" className="absolute inset-0 z-[60] flex flex-col overflow-y-auto bg-[#0A1628] p-5">
            <div className="mb-5 flex items-center justify-between"><h2 className="text-xl font-extrabold text-white">Saved vessels</h2><button onClick={() => setShowRecovery(false)} className="rounded-lg px-3 py-2 text-teal-300">Close</button></div>
            <p className="mb-4 text-sm leading-relaxed text-slate-300">Open a vessel to view its saved trips and equipment. Your other records are kept.</p>
            {recoveryError && <p role="alert" className="mb-3 text-sm text-amber-200">{recoveryError}</p>}
            <div className="flex flex-col gap-3">{recoverable.map(item => <button key={item.key} onClick={() => openSavedVessel(item.key)} className="rounded-xl border border-teal-300/25 bg-[#0D2545] p-4 text-left text-white">
              <span className="block font-extrabold">{item.workspace.vessel.displayName || item.workspace.vessel.name}</span>
              <span className="mt-1 block text-xs text-slate-300">{item.workspace.vessel.regNumber} · {item.workspace.trips.length} trips · {item.workspace.equipment.length} equipment entries</span>
              <span className="mt-2 block text-xs font-bold text-teal-300">Open saved records →</span>
            </button>)}</div>
            <p className="mt-5 text-xs leading-relaxed text-slate-400">Only records stored for this account in this browser and site address can appear here. Use the original browser and preview address if older records are missing. Demo credentials do not retrieve records from other devices.</p>
          </div>}
          {showPayroll && <div className="absolute inset-0 z-50"><Payroll vessel={vessel} trips={trips} onClose={() => setShowPayroll(false)} /></div>}

          <AnimatePresence>
            {showNewTrip && (
              <motion.div key="newtrip" initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
                transition={{ type: "spring", damping: 30, stiffness: 300 }} className="absolute inset-0 z-50">
                <NewTripModal vessel={vessel} existingTrips={trips}
                  onSave={handleSaveTrip} onClose={() => setShowNewTrip(false)} />
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {showMaintenance && (
              <motion.div key="maintenance" initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }}
                transition={{ type: "spring", damping: 30, stiffness: 280 }} className="absolute inset-0 z-50">
                <MaintenanceScreen onClose={() => setShowMaintenance(false)}
                  equipmentPurchases={equipmentPurchases}
                  onEquipmentChange={handleEquipmentChange} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </PhoneFrame>
    );
  }

  return null;
}

export default function App() { return <RouterProvider router={router} />; }
