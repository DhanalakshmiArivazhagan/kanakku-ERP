import { Home, Navigation, BarChart2, User, Plus } from "lucide-react";
import type { MainTab } from "./types";

interface Props {
  tab: MainTab;
  onChange: (tab: MainTab) => void;
  onNewTrip: () => void;
}

const CORAL = "#FF6B35";
const TEAL = "#00B4A6";

export function BottomNav({ tab, onChange, onNewTrip }: Props) {
  const items = [
    { id: "dashboard" as MainTab, icon: Home, label: "Home" },
    { id: "trips" as MainTab, icon: Navigation, label: "Trips" },
  ];
  const right = [
    { id: "reports" as MainTab, icon: BarChart2, label: "Reports" },
    { id: "profile" as MainTab, icon: User, label: "Profile" },
  ];

  return (
    <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-sm"
      style={{ background: "#0D1E35", borderTop: "1px solid rgba(255,255,255,0.08)", paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
      <div className="flex items-center justify-around px-2 py-2">
        {items.map(item => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button key={item.id} onClick={() => onChange(item.id)}
              className="flex flex-col items-center gap-1 py-1 px-4"
              style={{ minWidth: 56 }}>
              <Icon size={22} color={active ? CORAL : "rgba(240,245,250,0.35)"} strokeWidth={active ? 2.5 : 1.8} />
              <span style={{ fontSize: 10, fontWeight: active ? 800 : 500, color: active ? CORAL : "rgba(240,245,250,0.35)" }}>
                {item.label}
              </span>
            </button>
          );
        })}

        {/* Center FAB */}
        <button onClick={onNewTrip}
          className="flex items-center justify-center w-14 h-14 rounded-full shadow-lg"
          style={{ background: `linear-gradient(135deg, ${CORAL} 0%, #ff8c5a 100%)`, marginTop: -20, boxShadow: `0 4px 20px rgba(255,107,53,0.5)` }}>
          <Plus size={26} color="#fff" strokeWidth={2.5} />
        </button>

        {right.map(item => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button key={item.id} onClick={() => onChange(item.id)}
              className="flex flex-col items-center gap-1 py-1 px-4"
              style={{ minWidth: 56 }}>
              <Icon size={22} color={active ? CORAL : "rgba(240,245,250,0.35)"} strokeWidth={active ? 2.5 : 1.8} />
              <span style={{ fontSize: 10, fontWeight: active ? 800 : 500, color: active ? CORAL : "rgba(240,245,250,0.35)" }}>
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
