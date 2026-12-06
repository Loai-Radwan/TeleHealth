"use client";
import SiteHeader from "@/app/components/site-header";
import {useLanguage} from "@/app/components/language-provider";
import { useEffect, useMemo, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type UserRow = { id: string; full_name: string; phone: string | null; role: "patient" | "provider" | "admin"; created_at: string };
export default function AdminUsers() {
  const {lang}=useLanguage(); const en=lang==="en"; const tx=(ar:string,english:string)=>en?english:ar;
  const [rows, setRows] = useState<UserRow[]>([]);
  const [self, setSelf] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");

  useEffect(() => {
    let active = true;
    async function load() {
      const db = createSupabaseBrowserClient();
      if (!db) { setError(tx("إعداد Supabase غير متوفر في هذه النسخة.", "Supabase is not configured in this project copy.")); setLoading(false); return; }
      const { data: { user } } = await db.auth.getUser();
      if (!user) { window.location.replace("/auth"); return; }
      setSelf(user.id);
      const profile = await db.from("profiles").select("role").eq("id", user.id).single();
      if (profile.error || profile.data?.role !== "admin") { window.location.replace("/dashboard"); return; }
      const result = await db.from("profiles").select("id,full_name,phone,role,created_at").order("created_at", { ascending: false });
      if (!active) return;
      if (result.error) setError(result.error.message); else setRows((result.data ?? []) as UserRow[]);
      setLoading(false);
    }
    void load();
    return () => { active = false; };
  }, []);

  const visible = useMemo(() => rows.filter(user =>
    (roleFilter === "all" || user.role === roleFilter) &&
    `${user.full_name} ${user.phone ?? ""} ${user.id}`.toLowerCase().includes(query.toLowerCase().trim())
  ), [rows, roleFilter, query]);
  const counts = { total: rows.length, admins: rows.filter(u => u.role === "admin").length, providers: rows.filter(u => u.role === "provider").length, patients: rows.filter(u => u.role === "patient").length };

  async function changeRole(user: UserRow, role: UserRow["role"]) {
    if (user.id === self && role !== "admin") { setError(tx("لا يمكنك إزالة صلاحية الإدارة من حسابك الحالي.", "You cannot remove the administrator role from your current account.")); return; }
    if (!window.confirm(tx(`تغيير دور ${user.full_name} إلى ${role}؟`, `Change ${user.full_name}'s role to ${role}?`))) return;
    const db = createSupabaseBrowserClient(); if (!db) return;
    setBusy(user.id); setError("");
    const result = await db.from("profiles").update({ role }).eq("id", user.id);
    setBusy("");
    if (result.error) setError(result.error.message);
    else setRows(current => current.map(item => item.id === user.id ? { ...item, role } : item));
  }

  return <main className="care-page admin-page" dir={en?"ltr":"rtl"}><SiteHeader/><section className="care-content admin-content-page">
    <div className="admin-title-row"><div><div className="kicker">{tx("TELE HEALTH · إدارة المنصة","TELE HEALTH · PLATFORM ADMIN")}</div><h1>{tx("المستخدمون والصلاحيات","Users and permissions")}</h1><p>{tx("إدارة أدوار المرضى ومقدمي الرعاية ومديري المنصة.","Manage patient, provider, and administrator roles.")}</p></div><span className="admin-secure">{tx("🔒 دخول مدير موثّق","🔒 Verified admin access")}</span></div>
    {error && <div className="admin-error" role="alert">{error}</div>}
    <div className="admin-stat-grid"><article><span>{tx("إجمالي الحسابات","Total accounts")}</span><b>{counts.total}</b><small>{tx("كل المستخدمين المسجلين","All registered users")}</small></article><article><span>{tx("المرضى","Patients")}</span><b>{counts.patients}</b><small>{tx("حساب مريض","Patient accounts")}</small></article><article><span>{tx("مقدمو الرعاية","Care providers")}</span><b>{counts.providers}</b><small>{tx("أطباء ومقدمو خدمة","Doctors and providers")}</small></article><article><span>{tx("المديرون","Admins")}</span><b>{counts.admins}</b><small>{tx("صلاحيات إدارة المنصة","Platform administrators")}</small></article></div>
    <div className="admin-users-panel"><div className="admin-users-heading"><div><h2>{tx("دليل المستخدمين","User directory")}</h2><p>{tx("غيّر الدور من القائمة. لا يمكن إزالة دورك الإداري من هذه الصفحة.","Change a role from the menu. You cannot remove your own admin role here.")}</p></div><span>{visible.length} {tx("نتيجة","results")}</span></div>
      <div className="admin-users-filters"><label>{tx("بحث","Search")}<input value={query} onChange={e => setQuery(e.target.value)} placeholder={tx("الاسم أو الهاتف أو معرّف الحساب","Name, phone, or account ID")}/></label><label>{tx("تصفية حسب الدور","Filter by role")}<select value={roleFilter} onChange={e => setRoleFilter(e.target.value)}><option value="all">{tx("كل الأدوار","All roles")}</option><option value="patient">{tx("مريض","Patient")}</option><option value="provider">{tx("مقدم رعاية","Provider")}</option><option value="admin">{tx("مدير","Admin")}</option></select></label></div>
      {loading ? <p className="admin-empty">{tx("جارٍ تحميل المستخدمين…","Loading users…")}</p> : visible.length ? <div className="table-wrap admin-table"><table><thead><tr><th>{tx("المستخدم","User")}</th><th>{tx("الهاتف","Phone")}</th><th>{tx("الدور الحالي","Current role")}</th><th>{tx("تغيير الدور","Change role")}</th></tr></thead><tbody>{visible.map(user=><tr key={user.id}><td><b>{user.full_name}</b><small>{user.id}</small></td><td>{user.phone ?? "—"}</td><td><span className={`role-pill role-${user.role}`}>{user.role === "admin" ? tx("مدير","Admin") : user.role === "provider" ? tx("مقدم رعاية","Provider") : tx("مريض","Patient")}</span></td><td><select aria-label={tx(`الدور الجديد لـ ${user.full_name}`, `New role for ${user.full_name}`)} value={user.role} disabled={busy===user.id||user.id===self} onChange={e=>void changeRole(user,e.target.value as UserRow["role"])}><option value="patient">{tx("مريض","Patient")}</option><option value="provider">{tx("مقدم رعاية","Provider")}</option><option value="admin">{tx("مدير","Admin")}</option></select></td></tr>)}</tbody></table></div> : <p className="admin-empty">{tx("لا توجد حسابات تطابق البحث. جرّب كلمات أخرى أو غيّر التصفية.","No accounts match. Try another search or role filter.")}</p>}
    </div><p className="safety admin-footnote">{tx("تغيير دور المستخدم لا ينشئ ملف طبيب تلقائياً؛ على مقدم الرعاية إرسال طلب تسجيل ومراجعته.","Changing a role does not create a doctor profile. Providers must submit a registration for review.")}</p>
  </section></main>;
}


