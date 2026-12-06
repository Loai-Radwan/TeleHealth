"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "./language-provider";

export default function DoctorFinderWidget() {
  const { lang } = useLanguage();
  const en = lang === "en";
  const [open, setOpen] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [insideFrame, setInsideFrame] = useState(false);

  useEffect(() => { setInsideFrame(window.self !== window.top); }, []);
  if (insideFrame) return null;

  return <>
    <button className="doctor-finder-launcher" aria-label={en ? "Find a doctor with AI" : "ابحث عن طبيب بالذكاء الاصطناعي"} aria-expanded={open} onClick={() => { setOpen(value => !value); setMinimized(false); }}>
      <span aria-hidden="true">✳</span><span>{en ? "Find a doctor with AI" : "ابحث عن طبيب بالذكاء الاصطناعي"}</span>
    </button>
    {open && <section className={"doctor-finder-widget" + (minimized ? " minimized" : "")} aria-label={en ? "AI doctor finder chat" : "محادثة مساعد العثور على طبيب"} aria-hidden={minimized}>
      <header className="doctor-finder-widget-head"><div><b>{en ? "AI Doctor Finder" : "مساعد العثور على طبيب"}</b><span>{en ? "Find care from this platform" : "العثور على رعاية من المنصة"}</span></div><div className="doctor-finder-widget-controls"><button aria-label={minimized ? (en ? "Expand chat" : "تكبير المحادثة") : (en ? "Minimize chat" : "تصغير المحادثة")} onClick={() => setMinimized(value => !value)}>{minimized ? "□" : "−"}</button><button aria-label={en ? "Close chat" : "إغلاق المحادثة"} onClick={() => setOpen(false)}>×</button></div></header>
      <iframe className="doctor-finder-widget-frame" title={en ? "AI doctor finder" : "مساعد العثور على طبيب"} src="/ai?embed=1" />
    </section>}
  </>;
}

