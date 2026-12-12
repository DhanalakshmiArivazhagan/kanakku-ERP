export type VesselCategory = "BOAT" | "VALLAM";

export interface Vessel {
  id: string;
  name: string;
  displayName: string;
  category: VesselCategory;
  regNumber: string;
  photo?: string;
}

export interface RationItem {
  id: string;
  label: string;
  amount: number;
}

export interface Trip {
  id: string;
  vesselId: string;
  tripNumber: number;
  startDate: string;
  endDate: string;
  days: number;
  workers: number;
  crewMembers?: { id: string; name: string; role: string }[];
  // Fuel - BOAT
  dieselLitres?: number;
  dieselPricePerLitre?: number;
  // Fuel - VALLAM
  kerosineCans?: number;
  kerosinePricePerCan?: number;
  petrolLitres?: number;
  petrolPricePerLitre?: number;
  // Ice (BOAT only)
  iceBlocks?: number;
  icePricePerBlock?: number;
  // Ration
  rationTitle: string;
  rationItems: RationItem[];
  manpowerAgentName?: string;
  manpowerAgentFee?: number;
  // Harbour
  fishSoldAmount: number;
  harbourCommissionPct: number;
  harbourCommissionType?: "fixed" | "percentage";
  harbourPaid: boolean;
  travelExpenditure: number;
  miscExpenses: number;
  // Salary — BOAT uses % basis; VALLAM uses share basis
  ownerPct: number;      // BOAT only (0 for VALLAM)
  workerPct: number;     // BOAT only (0 for VALLAM)
  owners: number;        // number of owners
  // VALLAM share-based fields (undefined for BOAT)
  vallam_engineShares?: number;   // shares allocated to engine (default 1)
  vallam_vallamShares?: number;   // shares allocated to vallam boat (default 1)
  vallam_ownerExtraShares?: number; // extra owner bonus shares beyond 1 worker share (default 1)
  vallam_perShare?: number;       // net ÷ total shares
  // Calculated
  fuelCost: number;
  iceCost: number;
  rationTotal: number;
  commissionAmount: number;
  netAfterDeductions: number;
  ownerShare: number;
  workersShare: number;
  perWorkerShare: number;
  perOwnerShare: number; // ownerShare ÷ owners
}

export interface VesselDocument {
  id: string;
  type: "licence" | "insurance" | "permit" | "other";
  label: string;
  docNumber: string;
  expiryDate: string;
  notify30: boolean;
  notify15: boolean;
  notify7: boolean;
  notifyDay: boolean;
}

export interface EquipmentPurchase {
  id: string;
  name: string;
  cost: number;
  date: string;
  frequency: "once" | "monthly" | "yearly";
  category: string;
}

export type AppScreen = "splash" | "language" | "login" | "setup" | "onboarding" | "main";
export type MainTab = "dashboard" | "trips" | "reports" | "profile";
