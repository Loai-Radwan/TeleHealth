"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import SiteHeader from "@/app/components/site-header";
import { useLanguage } from "@/app/components/language-provider";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type AccountProfile = { full_name: string; phone: string | null };

export default function AccountPage() {
  const { lang } = useLanguage();
  const en = lang === "en";
  const [email, setEmail] = useState("");
  const [profile, setProfile] = useState<AccountProfile>({ full_name: "", phone: "" });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [deleteText, setDeleteText] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      const db = createSupabaseBrowserClient();
      if (!db) { setError(en ? "Supabase is not configured." : "إعداد Supabase غير متوفر."); setLoading(false); return; }
      const { data: { user }, error: authError } = await db.auth.getUser();
      if (!active) return;
      if (authError || !user) { window.location.replace("/auth"); return; }
      setEmail(user.email ?? "");
      const { data, error: profileError } = await db.from("profiles").select("full_name,phone").eq("id", user.id).maybeSingle();
      if (!active) return;
      if (profileError) setError(en ? `Could not load your profile: ${profileError.message}` : `تعذّر تحميل ملفك الشخصي: ${profileError.message}`);
      else if (data) setProfile({ full_name: data.full_name ?? "", phone: data.phone ?? "" });
      setLoading(false);
    }
    void load();
    return () => { active = false; };
  }, [en]);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy("profile"); setMessage(""); setError("");
    const db = createSupabaseBrowserClient();
    const { data: { user } } = await db?.auth.getUser() ?? { data: { user: null } };
    if (!db || !user) { setError(en ? "Please sign in again." : "يرجى تسجيل الدخول مجدداً."); setBusy(""); return; }
    const { error: updateError } = await db.from("profiles").update({ full_name: profile.full_name.trim(), phone: profile.phone?.trim() || null }).eq("id", user.id);
    setBusy("");
    if (updateError) setError(updateError.message);
    else setMessage(en ? "Your profile was updated." : "تم تحديث ملفك الشخصي.");
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy("password"); setMessage(""); setError("");
    const formElement = event.currentTarget;
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    if (password !== String(form.get("confirm") ?? "")) { setBusy(""); setError(en ? "The passwords do not match." : "كلمتا المرور غير متطابقتين."); return; }
    const db = createSupabaseBrowserClient();
    if (!db) { setBusy(""); setError(en ? "Supabase is not configured." : "إعداد Supabase غير متوفر."); return; }
    const { error: updateError } = await db.auth.updateUser({ password });
    setBusy("");
    if (updateError) setError(updateError.message);
    else { formElement.reset(); setMessage(en ? "Your password was changed." : "تم تغيير كلمة المرور."); }
  }

  async function sendResetLink() {
    const db = createSupabaseBrowserClient(); setBusy("reset"); setMessage(""); setError("");
    if (!db || !email) { setBusy(""); setError(en ? "We could not find your email address." : "تعذّر العثور على بريدك الإلكتروني."); return; }
    const { error: resetError } = await db.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/account` });
    setBusy("");
    if (resetError) setError(resetError.message);
    else setMessage(en ? "Password reset instructions were sent to your email." : "أُرسلت تعليمات إعادة تعيين كلمة المرور إلى بريدك الإلكتروني.");
  }

  async function deleteAccount() {
    if (deleteText !== (en ? "DELETE" : "حذف")) return;
    const db = createSupabaseBrowserClient();
    if (!db) return;
    setBusy("delete"); setMessage(""); setError("");
    const { data: { session } } = await db.auth.getSession();
    if (!session?.access_token) { setBusy(""); setError(en ? "Please sign in again." : "يرجى تسجيل الدخول مجدداً."); return; }
    try {
      const response = await fetch("/api/account/delete", { method: "POST", headers: { Authorization: `Bearer ${session.access_token}` } });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || (en ? "Account deletion failed." : "تعذّر حذف الحساب."));
      await db.auth.signOut();
      window.location.assign("/");
    } catch (caught) {
      setBusy(""); setError(caught instanceof Error ? caught.message : (en ? "Account deletion failed." : "تعذّر حذف الحساب."));
    }
  }

  return <main className="care-page" dir={en ? "ltr" : "rtl"}>
    <SiteHeader />
    <section className="care-content account-content">
      <div className="kicker">{en ? "ACCOUNT SETTINGS" : "إعدادات الحساب"}</div>
      <h1>{en ? "Your profile" : "ملفك الشخصي"}</h1>
      <p className="account-intro">{en ? "Manage your personal details and account security." : "أدر بياناتك الشخصية وأمان حسابك."}</p>
      <div className="account-links"><Link className="text-link" href="/dashboard">← {en ? "Back to dashboard" : "العودة إلى لوحة الحساب"}</Link><span>{email}</span></div>
      {loading ? <p>{en ? "Loading your profile…" : "جارٍ تحميل ملفك الشخصي…"}</p> : <>
        {message && <p className="account-notice" role="status">{message}</p>}{error && <p className="account-error" role="alert">{error}</p>}
        <section className="account-card"><div className="kicker">{en ? "PERSONAL DETAILS" : "البيانات الشخصية"}</div><h2>{en ? "Update your profile" : "تحديث ملفك الشخصي"}</h2>
          <form className="form account-form" onSubmit={saveProfile}>
            <label>{en ? "Full name" : "الاسم الكامل"}<input autoComplete="name" required value={profile.full_name} onChange={e => setProfile({ ...profile, full_name: e.target.value })} /></label>
            <label>{en ? "Phone number" : "رقم الهاتف"}<input autoComplete="tel" type="tel" value={profile.phone ?? ""} onChange={e => setProfile({ ...profile, phone: e.target.value })} /></label>
            <button className="primary" disabled={busy !== ""}>{busy === "profile" ? (en ? "Saving…" : "جارٍ الحفظ…") : (en ? "Save profile" : "حفظ الملف الشخصي")}</button>
          </form>
        </section>
        <section className="account-card"><div className="kicker">{en ? "SECURITY" : "الأمان"}</div><h2>{en ? "Change your password" : "تغيير كلمة المرور"}</h2>
          <form className="form account-form" onSubmit={changePassword}>
            <label>{en ? "New password" : "كلمة المرور الجديدة"}<input name="password" type="password" autoComplete="new-password" minLength={8} required /></label>
            <label>{en ? "Confirm new password" : "تأكيد كلمة المرور الجديدة"}<input name="confirm" type="password" autoComplete="new-password" minLength={8} required /></label>
            <button className="primary" disabled={busy !== ""}>{busy === "password" ? (en ? "Updating…" : "جارٍ التحديث…") : (en ? "Update password" : "تحديث كلمة المرور")}</button>
          </form>
          <button className="account-secondary" disabled={busy !== ""} onClick={() => void sendResetLink()}>{busy === "reset" ? (en ? "Sending…" : "جارٍ الإرسال…") : (en ? "Email me a password reset link" : "أرسل رابط إعادة تعيين كلمة المرور إلى بريدي")}</button>
        </section>
        <section className="account-card account-danger-zone"><div className="kicker">{en ? "DANGER ZONE" : "منطقة الإجراءات الحساسة"}</div><h2>{en ? "Delete your account" : "حذف حسابك"}</h2>
          <p>{en ? "This permanently removes your account and associated profile data. This action cannot be undone." : "سيؤدي هذا إلى حذف حسابك وبيانات ملفك الشخصي نهائياً. لا يمكن التراجع عن هذا الإجراء."}</p>
          <label className="delete-confirm-label">{en ? 'Type DELETE to confirm' : 'اكتب كلمة حذف للتأكيد'}<input value={deleteText} onChange={e => setDeleteText(e.target.value)} autoComplete="off" /></label>
          <button className="action danger" disabled={busy !== "" || deleteText !== (en ? "DELETE" : "حذف")} onClick={() => void deleteAccount()}>{busy === "delete" ? (en ? "Deleting…" : "جارٍ الحذف…") : (en ? "Permanently delete account" : "حذف الحساب نهائياً")}</button>
        </section>
      </>}
    </section>
  </main>;
}
