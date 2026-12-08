"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useLanguage } from "./language-provider";

type Role = "patient" | "provider" | "admin";

export default function SiteHeader() {
  const {lang,setLang,messages}=useLanguage();
  const [userId, setUserId] = useState<string | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [loading, setLoading] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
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
    if (!profileMenuOpen) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!profileMenuRef.current?.contains(event.target as Node)) setProfileMenuOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setProfileMenuOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [profileMenuOpen]);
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
  const dashboardLabel = role === "admin" ? (en ? "Personal dashboard" : "لوحة الاستخدام الشخصي") : role === "provider" ? (messages.doctorDashboard) : (en ? "Dashboard" : "لوحة التحكم");

  return <header className="header site-header">
    {!loading && userId && <div className="header-profile-menu" ref={profileMenuRef}>
      <button className="header-profile-toggle" type="button" aria-label={en ? "Open account menu" : "فتح قائمة الحساب"} aria-haspopup="menu" aria-expanded={profileMenuOpen} onClick={() => setProfileMenuOpen((open) => !open)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="8" r="4"/></svg>
      </button>
      {profileMenuOpen && <div className="header-profile-dropdown" role="menu">
        <Link role="menuitem" href="/account" onClick={() => setProfileMenuOpen(false)}>{en ? "My account" : "حسابي"}</Link>
        <Link role="menuitem" href="/dashboard" onClick={() => setProfileMenuOpen(false)}>{dashboardLabel}</Link>
        {role === "admin" && <Link role="menuitem" href="/admin" onClick={() => setProfileMenuOpen(false)}>{en ? "Admin dashboard" : "لوحة الإدارة"}</Link>}
        <button role="menuitem" type="button" onClick={() => void signOut()}>{messages.signOut}</button>
      </div>}
    </div>}
    <Link className="brand" href="/"><span className="brand-mark">✳</span><span>TELE<span className="brand-light">HEALTH</span></span></Link>
    <button className="mobile-menu" aria-label={en ? "Menu" : "القائمة"} aria-expanded={menuOpen} onClick={() => setMenuOpen(v => !v)}>☰</button>
    <div className="site-appearance-controls"><button className="appearance-button" aria-label={messages.increaseText} onClick={() => setFontScale((fontScale + 1) % 3)}>{fontScale === 2 ? "A↺" : fontScale === 1 ? "A++" : "A+"}</button><button className="appearance-button" aria-label={messages.toggleTheme} aria-pressed={darkMode} onClick={() => setDarkMode(v => !v)}>◐</button><button className="appearance-button" onClick={() => setLang(lang === "ar" ? "en" : "ar")}>{messages.language}</button></div>
    <nav className={`nav ${menuOpen ? "open" : ""}`} aria-label={en ? "Main navigation" : "التنقل الرئيسي"}>
      <Link href="/" onClick={() => setMenuOpen(false)}>{home}</Link><Link href="/#doctors" onClick={() => setMenuOpen(false)}>{doctors}</Link><Link href="/#facilities" onClick={() => setMenuOpen(false)}>{clinics}</Link><Link href="/ai" onClick={() => setMenuOpen(false)}>{guide}</Link>
      {!userId && <Link className="header-cta" href="/join" onClick={() => setMenuOpen(false)}>{join}</Link>}{!loading && !userId && <Link className="header-cta" href="/auth" onClick={() => setMenuOpen(false)}>{messages.signIn}</Link>}
    </nav>
  </header>;
}













