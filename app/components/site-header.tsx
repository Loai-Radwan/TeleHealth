"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useLanguage } from "./language-provider";

type Role = "patient" | "provider" | "admin";

export default function SiteHeader() {
  const {lang,setLang,messages}=useLanguage();
  const [userId, setUserId] = useState<string | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [loading, setLoading] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [fontScale, setFontScale] = useState(0);
  const [settingsReady, setSettingsReady] = useState(false);
  const en = lang === "en";

  useEffect(() => {
    const savedTheme = localStorage.getItem("telehealth-theme");
    const savedFont = Number(localStorage.getItem("telehealth-font-scale") || 0);
    const dark = savedTheme === "dark";
    const size = Number.isFinite(savedFont) ? Math.min(2, Math.max(0, savedFont)) : 0;
    setDarkMode(dark); setFontScale(size); setSettingsReady(true);
    document.body.classList.toggle("dark", dark);
    document.documentElement.style.fontSize = size ? `${18 + size * 2}px` : "";
    document.documentElement.style.zoom = ["100%", "110%", "120%"][size];
  }, []);
  useEffect(() => {
    if (!settingsReady) return;
    document.body.classList.toggle("dark", darkMode);
    localStorage.setItem("telehealth-theme", darkMode ? "dark" : "light");
  }, [darkMode, settingsReady]);
  useEffect(() => {
    if (!settingsReady) return;
    document.documentElement.style.fontSize = fontScale ? `${18 + fontScale * 2}px` : "";
    document.documentElement.style.zoom = ["100%", "110%", "120%"][fontScale];
    localStorage.setItem("telehealth-font-scale", String(fontScale));
  }, [fontScale, settingsReady]);

  useEffect(() => {
    const db = createSupabaseBrowserClient();
    if (!db) { setLoading(false); return; }
    let alive = true;
    const load = async (id: string | null) => {
      if (!alive) return;
      setUserId(id);
      if (!id) { setRole(null); setLoading(false); return; }
      const result = await db.from("profiles").select("role").eq("id", id).maybeSingle();
      if (!alive) return;
      setRole((result.data?.role as Role | undefined) ?? "patient");
      setLoading(false);
    };
    void db.auth.getUser().then(({ data }) => load(data.user?.id ?? null));
    const { data: listener } = db.auth.onAuthStateChange((_event, session) => {
      void load(session?.user.id ?? null);
    });
    return () => { alive = false; listener.subscription.unsubscribe(); };
  }, []);

  async function signOut() {
    const db = createSupabaseBrowserClient();
    await db?.auth.signOut();
    setUserId(null); setRole(null); setMenuOpen(false);
    window.location.assign("/");
  }

  const home = messages.home;
  const doctors = messages.doctors;
  const clinics = messages.facilities;
  const guide = messages.guide;
  const join = messages.joinDoctor;
  const account = role === "admin" ? (messages.adminDashboard) : role === "provider" ? (messages.doctorDashboard) : (messages.myAccount);

  return <header className="header site-header">
    <Link className="brand" href="/"><span className="brand-mark">✳</span><span>TELE<span className="brand-light">HEALTH</span></span></Link>
    <button className="mobile-menu" aria-label={en ? "Menu" : "القائمة"} aria-expanded={menuOpen} onClick={() => setMenuOpen(v => !v)}>☰</button>
    <div className="site-appearance-controls"><button className="appearance-button" aria-label={messages.increaseText} onClick={() => setFontScale((fontScale + 1) % 3)}>{fontScale === 2 ? "A↺" : fontScale === 1 ? "A++" : "A+"}</button><button className="appearance-button" aria-label={messages.toggleTheme} aria-pressed={darkMode} onClick={() => setDarkMode(v => !v)}>◐</button><button className="appearance-button" onClick={() => setLang(lang === "ar" ? "en" : "ar")}>{messages.language}</button></div>
    <nav className={`nav ${menuOpen ? "open" : ""}`} aria-label={en ? "Main navigation" : "التنقل الرئيسي"}>
      <Link href="/" onClick={() => setMenuOpen(false)}>{home}</Link><Link href="/#doctors" onClick={() => setMenuOpen(false)}>{doctors}</Link><Link href="/#facilities" onClick={() => setMenuOpen(false)}>{clinics}</Link><Link href="/ai" onClick={() => setMenuOpen(false)}>{guide}</Link>
      {userId && role === "provider" && <Link href="/join" onClick={() => setMenuOpen(false)}>{en ? "Provider profile" : "ملف مقدم الرعاية"}</Link>}{userId && role === "admin" && <Link href="/admin" onClick={() => setMenuOpen(false)}>{messages.managePlatform}</Link>}
      {!userId && <Link className="header-cta" href="/join" onClick={() => setMenuOpen(false)}>{join}</Link>}{!loading && !userId && <Link className="header-cta" href="/auth" onClick={() => setMenuOpen(false)}>{messages.signIn}</Link>}{!loading && userId && <Link className="header-cta" href="/dashboard" onClick={() => setMenuOpen(false)}>{account}</Link>}{!loading && userId && <Link className="header-account-link" href="/account" onClick={() => setMenuOpen(false)}>{en ? "Profile" : "الملف الشخصي"}</Link>}{!loading && userId && <button className="header-cta" onClick={() => void signOut()}>{messages.signOut}</button>}
    </nav>
  </header>;
}













