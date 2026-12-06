"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { ar } from "@/lib/i18n/ar";
import { en } from "@/lib/i18n/en";

export type Language = "ar" | "en";
type Messages = typeof ar;
type LanguageContextValue = { lang: Language; setLang: (lang: Language) => void; messages: Messages };

const LanguageContext = createContext<LanguageContextValue>({ lang: "ar", setLang: () => {}, messages: ar });

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Language>("ar");

  useEffect(() => {
    const saved = localStorage.getItem("telehealth-language");
    if (saved === "ar" || saved === "en") setLang(saved);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    const translations = lang === "ar" ? ar : en;
    document.title = translations.pageTitle;
    document.querySelector('meta[name="description"]')?.setAttribute("content", translations.pageDescription);
    localStorage.setItem("telehealth-language", lang);
  }, [lang]);

  const messages = lang === "ar" ? ar : en;
  return <LanguageContext.Provider value={{ lang, setLang, messages }}>{children}</LanguageContext.Provider>;
}

export function useLanguage() { return useContext(LanguageContext); }
