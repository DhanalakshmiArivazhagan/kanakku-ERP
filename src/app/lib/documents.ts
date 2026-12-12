import { useEffect, useState } from "react";
import type { VesselDocument } from "../components/types";

export function documentDaysLeft(expiry: string, now = new Date()): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(expiry)) return null;
  const [year, month, day] = expiry.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return Math.round((Date.UTC(year, month - 1, day) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
}

const emptyDocuments = (): VesselDocument[] => [
  { id: "1", type: "licence", label: "Vessel Licence" },
  { id: "2", type: "insurance", label: "Insurance" },
  { id: "3", type: "permit", label: "Permit" },
].map(doc => ({ ...doc, docNumber: "", expiryDate: "", notify30: true, notify15: true, notify7: false, notifyDay: false } as VesselDocument));

export function useVesselDocuments(vesselId: string) {
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  useEffect(() => {
    const refresh = () => setRevision(value => value + 1);
    window.addEventListener("storage", refresh);
    window.addEventListener("kanaku-documents-changed", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("kanaku-documents-changed", refresh);
    };
  }, []);
  let docs = emptyDocuments();
  let key = "";
  let readError = "";
  try {
    const session = JSON.parse(localStorage.getItem("kanaku_session") ?? "null");
    key = `kanaku_documents_v1:${session?.user_id ?? "demo"}:${vesselId}`;
    const raw = localStorage.getItem(key);
    if (raw) {
      const stored = JSON.parse(raw);
      if (!Array.isArray(stored) || stored.some(doc => !doc || typeof doc.id !== "string" || typeof doc.expiryDate !== "string" || typeof doc.docNumber !== "string")) throw new Error();
      docs = stored;
    }
  } catch { readError = "Document records could not be read. Existing data has not been overwritten."; }
  const updateDocument = (id: string, changes: Partial<VesselDocument>) => {
    try {
      if (readError || !key) throw new Error(readError || "Document storage is unavailable.");
      localStorage.setItem(key, JSON.stringify(docs.map(doc => doc.id === id ? { ...doc, ...changes } : doc)));
      setError("");
      window.dispatchEvent(new Event("kanaku-documents-changed"));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save document changes."); }
  };
  void revision;
  return { docs, updateDocument, error: readError || error };
}
