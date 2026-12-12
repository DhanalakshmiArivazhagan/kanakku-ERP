import type { Vessel, Trip, EquipmentPurchase, MainTab } from "../components/types";

export type SavedWorkspace = { vessel: Vessel; trips: Trip[]; equipment: EquipmentPurchase[]; tab: MainTab };
export type WorkspaceCandidate = { key: string; workspace: SavedWorkspace };
const activeKey = "kanaku_active_workspace_v1";
const prefix = "kanaku_workspace_v1:";

function readKey(key: string | null): SavedWorkspace | null {
  if (!key) return null;
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? "null");
    if (!value?.vessel?.id || !Array.isArray(value.trips) || !Array.isArray(value.equipment)) return null;
    return { ...value, tab: ["dashboard", "trips", "reports", "profile"].includes(value.tab) ? value.tab : "dashboard" };
  } catch { return null; }
}

export function readWorkspace(): SavedWorkspace | null {
  try { return readKey(localStorage.getItem(activeKey)); } catch { return null; }
}

export function writeWorkspace(workspace: SavedWorkspace, userId: string): void {
  const key = `${prefix}${userId}:${workspace.vessel.id}`;
  localStorage.setItem(key, JSON.stringify(workspace));
  localStorage.setItem(`kanaku_user_workspace_v1:${userId}`, key);
  localStorage.setItem(activeKey, key);
}

// Only include this account and explicitly claimable anonymous demo records.
// Never depend on localStorage iteration order or stop at a damaged pointer.
export function listUserWorkspaces(userId: string, claimAnonymous = false): WorkspaceCandidate[] {
  const candidates: WorkspaceCandidate[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key || !(key.startsWith(`${prefix}${userId}:`) || (claimAnonymous && key.startsWith(`${prefix}demo:`)))) continue;
    const workspace = readKey(key);
    if (workspace) candidates.push({ key, workspace });
  }
  return candidates.sort((a, b) => {
    const score = (item: WorkspaceCandidate) => item.workspace.trips.length + item.workspace.equipment.length;
    return score(b) - score(a) || a.key.localeCompare(b.key);
  });
}

export function activateUserWorkspace(userId: string, key: string, claimAnonymous = false): SavedWorkspace {
  const candidate = listUserWorkspaces(userId, claimAnonymous).find(item => item.key === key);
  if (!candidate) throw new Error("This saved vessel could not be read. The original records have been preserved.");
  const value = candidate.workspace;
  if (key.startsWith(`${prefix}demo:`)) {
    const target = `${prefix}${userId}:${value.vessel.id}`;
    // Preserve a conflicting account copy instead of silently replacing it.
    const existing = localStorage.getItem(target);
    if (existing && existing !== JSON.stringify(value)) {
      localStorage.setItem(`${prefix}${userId}:recovery-${crypto.randomUUID()}`, existing);
    }
    for (const version of ["v1", "v2"]) {
      const oldPayroll = localStorage.getItem(`kanaku_payroll_${version}:local:${value.vessel.id}`);
      const newKey = `kanaku_payroll_${version}:${userId}:${value.vessel.id}`;
      if (oldPayroll && !localStorage.getItem(newKey)) localStorage.setItem(newKey, oldPayroll);
    }
    writeWorkspace(value, userId);
  } else {
    localStorage.setItem(`kanaku_user_workspace_v1:${userId}`, key);
    localStorage.setItem(activeKey, key);
  }
  return value;
}

export function restoreUserWorkspace(userId: string, claimAnonymous = false): SavedWorkspace | null {
  const candidates = listUserWorkspaces(userId, claimAnonymous);
  const pointer = localStorage.getItem(`kanaku_user_workspace_v1:${userId}`);
  const selected = candidates.find(item => item.key === pointer);
  // Retain an intentional selection, but recover populated records when a new
  // empty setup has hidden an older vessel. No records are merged or removed.
  const candidate = selected && (selected.workspace.trips.length || selected.workspace.equipment.length)
    ? selected : candidates[0];
  return candidate ? activateUserWorkspace(userId, candidate.key, claimAnonymous) : null;
}

export function deactivateWorkspace(): void {
  localStorage.removeItem(activeKey);
}
