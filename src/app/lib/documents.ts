import { useEffect, useState } from "react";
import type { VesselDocument } from "../components/types";
import { getSession, loadDocuments, saveDocument } from "./db";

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
  const [remoteDocs, setRemoteDocs] = useState<VesselDocument[] | null>(null);
  const hasBackendAuth = Boolean(getSession()?.access_token && /^\d+$/.test(vesselId));

  useEffect(() => {
    const refresh = () => setRevision(value => value + 1);
    window.addEventListener("storage", refresh);
    window.addEventListener("kanaku-documents-changed", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("kanaku-documents-changed", refresh);
    };
  }, []);

  useEffect(() => {
    if (!hasBackendAuth) {
      setRemoteDocs(null);
      return;
    }
    let cancelled = false;
    loadDocuments(vesselId).then(rows => {
      if (cancelled) return;
      const base = emptyDocuments();
      if (rows.length > 0) {
        const mapped = base.map(b => {
          const match = rows.find(r => r.docType === b.type);
          if (!match) return b;
          return {
            ...b,
            id: String(match.id),
            docNumber: match.docNumber ?? "",
            expiryDate: match.expiryDate ?? "",
            notify30: match.notify30,
            notify15: match.notify15,
            notify7: match.notify7,
            notifyDay: match.notifyDay,
          };
        });
        setRemoteDocs(mapped);
      } else {
        setRemoteDocs(base);
      }
    });
    return () => { cancelled = true; };
  }, [hasBackendAuth, vesselId, revision]);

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

  const activeDocs = remoteDocs ?? docs;

  const updateDocument = (id: string, changes: Partial<VesselDocument>) => {
    try {
      if (readError || !key) throw new Error(readError || "Document storage is unavailable.");
      const updatedList = activeDocs.map(doc => doc.id === id ? { ...doc, ...changes } : doc);
      localStorage.setItem(key, JSON.stringify(updatedList));
      if (remoteDocs) setRemoteDocs(updatedList);
      setError("");
      window.dispatchEvent(new Event("kanaku-documents-changed"));
      if (hasBackendAuth) {
        const target = updatedList.find(d => d.id === id);
        if (target) {
          void saveDocument(vesselId, {
            docType: target.type,
            label: target.label,
            docNumber: target.docNumber,
            expiryDate: target.expiryDate || null,
            notify30: target.notify30,
            notify15: target.notify15,
            notify7: target.notify7,
            notifyDay: target.notifyDay,
          }).then(res => {
            if (res.error) setError(res.error);
          });
        }
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save document changes."); }
  };
  void revision;
  return { docs: activeDocs, updateDocument, error: readError || error };
}
