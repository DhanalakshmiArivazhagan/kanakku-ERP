export type Language = "en" | "ta" | "ml";

export const homeCopy = {
  en: { name: "KANAKU", overview: "Overview", tagline: "Your Sea Business Ledger" },
  ta: { name: "கணக்கு", overview: "ஒட்டுமொத்த நிலை", tagline: "உங்கள் கடல் வணிகத்தின் கணக்கு" },
  ml: { name: "കണക്ക്", overview: "അവലോകനം", tagline: "നിങ്ങളുടെ കടൽ വ്യാപാരത്തിന്റെ കണക്ക്" },
} satisfies Record<Language, { name: string; overview: string; tagline: string }>;

export function hasSavedLanguage(): boolean {
  try {
    const value = localStorage.getItem("kanaku_language");
    return value === "en" || value === "ta" || value === "ml";
  } catch { return false; }
}

export function readLanguage(): Language {
  try {
    const value = localStorage.getItem("kanaku_language");
    return value === "ta" || value === "ml" ? value : "en";
  } catch { return "en"; }
}

export function saveLanguage(language: Language) {
  try { localStorage.setItem("kanaku_language", language); } catch {
    // The current session can still change language when storage is blocked.
  }
}
