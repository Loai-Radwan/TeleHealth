"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import SiteHeader from "@/app/components/site-header";
import { useLanguage } from "@/app/components/language-provider";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type Tab = "overview" | "my-appointments" | "applications" | "doctors" | "facilities";
type Doctor = { id: string; full_name: string; specialty: string; governorate: string; area: string; published: boolean; facility_id: string };
type Facility = { id: string; name: string; governorate: string; area: string; facility_type: string; published: boolean; location_verified: boolean };
type Application = { id: string; user_id: string | null; doctor_name: string; specialty: string; facility_name: string; governorate: string; area: string; contact_phone: string; license_reference: string; bio: string; experience_years: number; latitude: number; longitude: number; status: string; submitted_at: string };
type MyAppointment = { id: string; doctor_id: string; preferred_date: string; status: string; service_type: string };

export default function AdminWorkspace() {
  const { lang } = useLanguage();
  const en = lang === "en";
  const tx = (ar: string, english: string) => en ? english : ar;
  const [tab, setTab] = useState<Tab>("overview");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [myAppointments, setMyAppointments] = useState<MyAppointment[]>([]);

  const refresh = useCallback(async () => {
    const db = createSupabaseBrowserClient();
    if (!db) { setError(tx("إعداد Supabase غير متوفر.", "Supabase is not configured.")); setLoading(false); return; }
    const { data: { user }, error: authError } = await db.auth.getUser();
    if (authError || !user) { setError(tx("يرجى تسجيل الدخول مجدداً.", "Please sign in again.")); setLoading(false); return; }
    const today = new Date().toISOString().slice(0, 10);
    const [doctorResult, facilityResult, applicationResult, appointmentsResult] = await Promise.all([
      db.from("doctors").select("id,full_name,specialty,governorate,area,published,facility_id").order("created_at", { ascending: false }),
      db.from("facilities").select("id,name,governorate,area,facility_type,published,location_verified").order("created_at", { ascending: false }),
      db.from("doctor_applications").select("id,user_id,doctor_name,specialty,facility_name,governorate,area,contact_phone,license_reference,bio,experience_years,latitude,longitude,status,submitted_at").order("submitted_at", { ascending: false }),
      db.from("appointments").select("id,doctor_id,preferred_date,status,service_type").eq("patient_id", user.id).gte("preferred_date", today).in("status", ["pending", "confirmed"]).order("preferred_date", { ascending: true }),
    ]);
    const failures = [doctorResult.error, facilityResult.error, applicationResult.error, appointmentsResult.error].filter(Boolean);
    if (failures.length) { setError(failures.map((failure) => failure?.message).join(" · ")); setLoading(false); return; }
    setDoctors((doctorResult.data ?? []) as Doctor[]);
    setFacilities((facilityResult.data ?? []) as Facility[]);
    setApplications((applicationResult.data ?? []) as Application[]);
    setMyAppointments((appointmentsResult.data ?? []) as MyAppointment[]);
    setLoading(false);
    setError("");
  }, [en]);

  useEffect(() => {
    let active = true;
    const db = createSupabaseBrowserClient();
    async function guard() {
      if (!db) { setError(tx("إعداد Supabase غير متوفر.", "Supabase is not configured.")); setLoading(false); return; }
      const { data: { user } } = await db.auth.getUser();
      if (!active) return;
      if (!user) { window.location.replace("/auth"); return; }
      const profile = await db.from("profiles").select("role").eq("id", user.id).maybeSingle();
      if (!active) return;
      if (profile.data?.role !== "admin") { window.location.replace("/dashboard"); return; }
      void refresh();
    }
    void guard();
    const refreshWhenReturning = () => { if (document.visibilityState === "visible") void refresh(); };
    window.addEventListener("focus", refreshWhenReturning);
    window.addEventListener("pageshow", refreshWhenReturning);
    document.addEventListener("visibilitychange", refreshWhenReturning);
    const changes = db?.channel("admin-directory-updates")
      .on("postgres_changes", { event: "*", schema: "public", table: "doctor_applications" }, () => { void refresh(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "doctors" }, () => { void refresh(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "facilities" }, () => { void refresh(); })
      .subscribe();
    return () => {
      active = false;
      window.removeEventListener("focus", refreshWhenReturning);
      window.removeEventListener("pageshow", refreshWhenReturning);
      document.removeEventListener("visibilitychange", refreshWhenReturning);
      if (db && changes) void db.removeChannel(changes);
    };
  }, [refresh, en]);

  async function review(application: Application, approve: boolean) {
    const db = createSupabaseBrowserClient();
    if (!db) return;
    setBusy(application.id); setError(""); setNotice("");
    if (approve) {
      if (!application.user_id) { setError(tx("لا يرتبط الطلب بحساب مستخدم.", "This application is not linked to a user account.")); setBusy(""); return; }
      const found = await db.from("facilities").select("id").eq("name", application.facility_name).eq("governorate", application.governorate).eq("area", application.area).maybeSingle();
      if (found.error) { setError(found.error.message); setBusy(""); return; }
      let facilityId = found.data?.id;
      if (facilityId) {
        const updated = await db.from("facilities").update({ published: true, location_verified: true, latitude: application.latitude, longitude: application.longitude }).eq("id", facilityId);
        if (updated.error) { setError(updated.error.message); setBusy(""); return; }
      } else {
        const created = await db.from("facilities").insert({ name: application.facility_name, governorate: application.governorate, area: application.area, facility_type: en ? "Clinic" : "عيادة", latitude: application.latitude, longitude: application.longitude, location_verified: true, published: true }).select("id").single();
        if (created.error || !created.data) { setError(created.error?.message ?? tx("تعذر إنشاء المنشأة.", "Could not create the facility.")); setBusy(""); return; }
        facilityId = created.data.id;
      }
      const doctorData = { facility_id: facilityId, full_name: application.doctor_name, specialty: application.specialty, governorate: application.governorate, area: application.area, bio: application.bio, experience_years: application.experience_years, published: true };
      const existingDoctor = await db.from("doctors").select("id").eq("user_id", application.user_id).maybeSingle();
      if (existingDoctor.error) { setError(existingDoctor.error.message); setBusy(""); return; }
      const doctor = existingDoctor.data
        ? await db.from("doctors").update(doctorData).eq("id", existingDoctor.data.id).select("id").single()
        : await db.from("doctors").insert({ ...doctorData, user_id: application.user_id }).select("id").single();
      if (doctor.error || !doctor.data) { setError(doctor.error?.message ?? tx("تعذر نشر الطبيب.", "Could not publish the doctor.")); setBusy(""); return; }
      const service = await db.from("services").upsert({ doctor_id: doctor.data.id, service_type: "clinic", active: true }, { onConflict: "doctor_id,service_type" });
      if (service.error) { setError(service.error.message); setBusy(""); return; }
      const linkedProfile = await db.from("profiles").select("role").eq("id", application.user_id).maybeSingle();
      if (linkedProfile.error) { setError(linkedProfile.error.message); setBusy(""); return; }
      if (linkedProfile.data?.role !== "admin") {
        const promoted = await db.from("profiles").update({ role: "provider" }).eq("id", application.user_id).select("id").single();
        if (promoted.error || !promoted.data) { setError(promoted.error?.message ?? tx("تعذر تفعيل لوحة الطبيب. راجع ربط الحساب ثم أعد المحاولة.", "Could not activate the doctor dashboard. Check the account link and try again.")); setBusy(""); return; }
      }
    }
    const result = await db.from("doctor_applications").update({ status: approve ? "approved" : "declined", reviewed_at: new Date().toISOString() }).eq("id", application.id);
    setBusy("");
    if (result.error) setError(result.error.message);
    else { setNotice(approve ? tx("تمت الموافقة ونشر الطبيب والعيادة.", "Application approved; doctor and clinic published.") : tx("تم رفض الطلب.", "Application declined.")); await refresh(); }
  }

  async function publish(table: "doctors" | "facilities", id: string, value: boolean) {
    const db = createSupabaseBrowserClient();
    if (!db) return;
    setBusy(id);
    const result = await db.from(table).update({ published: value }).eq("id", id);
    setBusy("");
    if (result.error) setError(result.error.message);
    else { setNotice(value ? tx("تم النشر.", "Published.") : tx("تم إخفاء السجل من الدليل.", "Hidden from the directory.")); await refresh(); }
  }

  const pendingApps = applications.filter((item) => item.status === "pending").length;
  const doctorNames = new Map(doctors.map((doctor) => [doctor.id, doctor.full_name]));
  const labels: [Tab, string][] = [["overview", tx("نظرة عامة", "Overview")], ["my-appointments", tx("مواعيدي القادمة", "My upcoming appointments")], ["applications", tx("طلبات الأطباء", "Doctor applications")], ["doctors", tx("الأطباء", "Doctors")], ["facilities", tx("المنشآت", "Facilities")]];
  return <main className="care-page admin-page" dir={en ? "ltr" : "rtl"}>
    <SiteHeader />
    <section className="care-content admin-content-page">
      <div className="admin-title-row"><div><div className="kicker">TELE HEALTH · {tx("إدارة المنصة", "PLATFORM ADMIN")}</div><h1>{tx("إدارة المنصة", "Platform administration")}</h1><p>{tx("راجع طلبات تسجيل الأطباء وأدر دليل الرعاية.", "Review doctor registration requests and manage the care directory.")}</p></div><div className="admin-title-actions"><button className="admin-secure" disabled={loading} onClick={() => { setLoading(true); void refresh(); }}>{tx("تحديث البيانات", "Refresh data")} ↻</button><Link className="admin-secure" href="/admin/users">{tx("إدارة المستخدمين والصلاحيات", "Manage users and roles")} {en ? "→" : "←"}</Link></div></div>
      {error && <div className="admin-error" role="alert">{error}</div>}{notice && <div className="admin-success" role="status">{notice}</div>}
      <div className="admin-stat-grid">
        <button onClick={() => setTab("doctors")}><span>{tx("الأطباء المنشورون", "Published doctors")}</span><b>{doctors.filter((doctor) => doctor.published).length}</b><small>{tx("من أصل", "of")} {doctors.length}</small></button>
        <button onClick={() => setTab("facilities")}><span>{tx("المنشآت", "Facilities")}</span><b>{facilities.length}</b><small>{facilities.filter((facility) => facility.location_verified).length} {tx("موقعاً موثقاً", "verified locations")}</small></button>
        <button onClick={() => setTab("applications")}><span>{tx("طلبات الأطباء المعلقة", "Pending doctor applications")}</span><b>{pendingApps}</b><small>{tx("تحتاج إلى مراجعة", "Awaiting review")}</small></button>
        <button onClick={() => setTab("my-appointments")}><span>{tx("مواعيدي القادمة", "My upcoming appointments")}</span><b>{myAppointments.length}</b><small>{tx("مواعيد حسابك فقط", "Only appointments linked to your account")}</small></button>
      </div>
      <div className="admin-workspace">
        <div className="admin-tabs">{labels.map(([key, label]) => <button key={key} className={tab === key ? "active" : ""} onClick={() => setTab(key)}>{label}{key === "applications" && pendingApps ? " · " + pendingApps : ""}</button>)}</div>
        {loading ? <p className="admin-empty">{tx("جارٍ تحميل بيانات Supabase…", "Loading Supabase data…")}</p> : tab === "overview" ? <div className="admin-overview"><h2>{tx("مواعيدي القادمة", "My upcoming appointments")}</h2>{myAppointments.length ? <PersonalAppointments en={en} rows={myAppointments} names={doctorNames} /> : <p className="admin-empty">{tx("لا توجد مواعيد قادمة مرتبطة بحسابك.", "There are no upcoming appointments linked to your account.")}</p>}<h2>{tx("طلبات تحتاج إلى مراجعة", "Applications needing review")}</h2>{applications.filter((application) => application.status === "pending").length ? <div className="admin-quick-grid">{applications.filter((application) => application.status === "pending").slice(0, 5).map((application) => <button key={application.id} onClick={() => setTab("applications")}><b>{application.doctor_name}</b><span>{application.specialty} · {application.facility_name} · {application.governorate}</span></button>)}</div> : <p className="admin-empty">{tx("لا توجد طلبات تسجيل معلقة.", "There are no pending doctor applications.")}</p>}</div> : tab === "my-appointments" ? <div className="admin-table-section"><h2>{tx("مواعيدي القادمة", "My upcoming appointments")}</h2>{myAppointments.length ? <PersonalAppointments en={en} rows={myAppointments} names={doctorNames} /> : <p className="admin-empty">{tx("لا توجد مواعيد قادمة مرتبطة بحسابك.", "There are no upcoming appointments linked to your account.")}</p>}</div> : tab === "applications" ? <div className="admin-table-section"><h2>{tx("طلبات تسجيل الأطباء", "Doctor registration applications")}</h2>{applications.length ? <div className="table-wrap"><table><thead><tr>{[tx("الطبيب", "Doctor"), tx("التخصص", "Specialty"), tx("العيادة والموقع", "Clinic and location"), tx("الترخيص", "License"), tx("تاريخ التقديم", "Submitted"), tx("الحالة", "Status"), tx("الإجراء", "Actions")].map((title) => <th key={title}>{title}</th>)}</tr></thead><tbody>{applications.map((application) => <tr key={application.id}><td><b>{application.doctor_name}</b><small>{application.contact_phone}</small></td><td>{application.specialty}</td><td>{application.facility_name}<small>{application.governorate} · {application.area} · {Number(application.latitude).toFixed(4)}, {Number(application.longitude).toFixed(4)}</small></td><td>{application.license_reference}</td><td>{new Intl.DateTimeFormat(en ? "en" : "ar", { dateStyle: "medium" }).format(new Date(application.submitted_at))}</td><td><Status status={application.status} en={en} /></td><td>{application.status === "pending" ? <><button className="action" disabled={busy === application.id} onClick={() => void review(application, true)}>{tx("موافقة ونشر", "Approve and publish")}</button><button className="action danger" disabled={busy === application.id} onClick={() => void review(application, false)}>{tx("رفض", "Decline")}</button></> : "—"}</td></tr>)}</tbody></table></div> : <p className="admin-empty">{tx("لا توجد طلبات في Supabase.", "There are no applications in Supabase.")}</p>}</div> : tab === "doctors" ? <div className="admin-table-section"><h2>{tx("دليل الأطباء", "Doctor directory")}</h2><div className="table-wrap"><table><thead><tr>{[tx("الطبيب", "Doctor"), tx("التخصص", "Specialty"), tx("الموقع", "Location"), tx("النشر", "Visibility"), tx("الإجراء", "Action")].map((title) => <th key={title}>{title}</th>)}</tr></thead><tbody>{doctors.map((doctor) => <tr key={doctor.id}><td><b>{doctor.full_name}</b><small>{doctor.id}</small></td><td>{doctor.specialty}</td><td>{doctor.governorate} · {doctor.area}</td><td>{doctor.published ? tx("منشور", "Published") : tx("مخفي", "Hidden")}</td><td><button className="action" disabled={busy === doctor.id} onClick={() => void publish("doctors", doctor.id, !doctor.published)}>{doctor.published ? tx("إخفاء", "Hide") : tx("نشر", "Publish")}</button></td></tr>)}</tbody></table></div></div> : <div className="admin-table-section"><h2>{tx("المنشآت الصحية", "Healthcare facilities")}</h2><div className="table-wrap"><table><thead><tr>{[tx("المنشأة", "Facility"), tx("الموقع", "Location"), tx("توثيق الموقع", "Location verification"), tx("النشر", "Visibility"), tx("الإجراء", "Action")].map((title) => <th key={title}>{title}</th>)}</tr></thead><tbody>{facilities.map((facility) => <tr key={facility.id}><td><b>{facility.name}</b><small>{facility.facility_type}</small></td><td>{facility.governorate} · {facility.area}</td><td>{facility.location_verified ? tx("موثق", "Verified") : tx("غير موثق", "Unverified")}</td><td>{facility.published ? tx("منشور", "Published") : tx("مخفي", "Hidden")}</td><td><button className="action" disabled={busy === facility.id} onClick={() => void publish("facilities", facility.id, !facility.published)}>{facility.published ? tx("إخفاء", "Hide") : tx("نشر", "Publish")}</button></td></tr>)}</tbody></table></div></div>}
        <p className="safety admin-footnote">{tx("طلبات المواعيد تظهر للطبيب المختص فقط. إجراءات الإدارة هنا تخص طلبات التسجيل والدليل.", "Appointment requests go to the assigned doctor. Admin actions here cover applications and the directory.")}</p>
      </div>
    </section>
  </main>;
}

function Status({ status, en }: { status: string; en: boolean }) {
  const labels: Record<string, [string, string]> = { pending: ["معلق", "Pending"], approved: ["مقبول", "Approved"], declined: ["مرفوض", "Declined"] };
  return <span className={"status " + status}>{labels[status]?.[en ? 1 : 0] ?? status}</span>;
}

function PersonalAppointments({ rows, names, en }: { rows: MyAppointment[]; names: Map<string, string>; en: boolean }) {
  const tx = (ar: string, english: string) => en ? english : ar;
  return <div className="personal-appointment-list">{rows.map((appointment) => {
    const date = new Date(appointment.preferred_date + "T12:00:00");
    const formatted = Number.isNaN(date.getTime()) ? appointment.preferred_date : new Intl.DateTimeFormat(en ? "en" : "ar", { dateStyle: "full" }).format(date);
    const status = appointment.status === "confirmed" ? tx("مؤكد", "Confirmed") : tx("بانتظار التأكيد", "Awaiting confirmation");
    return <article className="personal-appointment-card" key={appointment.id}><div><b>{names.get(appointment.doctor_id) ?? tx("طبيب", "Doctor")}</b><span>{formatted}</span></div><span>{appointment.service_type === "clinic" ? tx("حضوري", "In person") : tx("عن بُعد", "Telehealth")}</span><span className={"status " + appointment.status}>{status}</span></article>;
  })}</div>;
}
